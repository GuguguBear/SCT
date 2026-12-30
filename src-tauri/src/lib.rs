mod ai;
mod ai_catalog;
mod demo;
mod location;
mod secret;
mod settings;
mod snapshot;
mod neural_tts;
mod telemetry;
mod voice;
mod voice_fx;
mod watch;
mod lan;
mod flight;
mod threshold;
mod diet;
mod board;
mod hotkey_hook;

use crate::ai::{ChatMessage, ChatResult, PendingAction};
use crate::location::{ArrivalAlert, ArrivalTracker};
use crate::settings::{apply_patch, load, resolve_voice_defaults, save, Settings, SettingsPatch, SettingsView};
use crate::voice::VoiceInfo;
use crate::snapshot::Snapshot;
use crate::telemetry::Session;
use crate::watch::{DoorAlert, ThreatAlert, WatchState};
use parking_lot::Mutex as SyncMutex;
use sc_telemetry_client::Link;
use sc_telemetry_mock::MockServer;
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, PhysicalPosition, Position, Size,
    WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tokio::sync::Mutex;

static OVERLAY_READY: AtomicBool = AtomicBool::new(false);
static ARRIVAL_SHOW: AtomicU64 = AtomicU64::new(0);
static BOARD_SHOW: AtomicU64 = AtomicU64::new(0);
static HUD_SNAP_BUSY: AtomicBool = AtomicBool::new(false);
static HUD_PREVIEW_GEN: AtomicU64 = AtomicU64::new(0);
static HUD_MOVE_GEN: SyncMutex<BTreeMap<String, u64>> = SyncMutex::new(BTreeMap::new());

pub struct AppState {
    pub settings: Mutex<Settings>,
    pub session: Mutex<Option<Session>>,
    pub snapshot: Mutex<Snapshot>,
    pub pending: Mutex<Option<PendingAction>>,
    pub mock: Mutex<Option<MockServer>>,
    pub demo: AtomicBool,
    pub link: Mutex<Option<Link>>,
    pub chat: SyncMutex<Vec<ChatMessage>>,
    pub arrivals: SyncMutex<ArrivalTracker>,
    pub watch: SyncMutex<WatchState>,
    pub flight: SyncMutex<crate::flight::FlightLog>,
    pub thresholds: SyncMutex<crate::threshold::ThresholdWatch>,
    pub fuel: SyncMutex<crate::threshold::FuelHold>,
    pub diets: SyncMutex<crate::diet::DietWatch>,
    pub boards: SyncMutex<crate::board::BoardWatch>,
    pub want_link: AtomicBool,
    pub hud_layout: AtomicBool,
    pub chat_busy: AtomicBool,
}

#[tauri::command]
async fn get_settings(state: tauri::State<'_, AppState>) -> Result<SettingsView, String> {
    Ok(state.settings.lock().await.redacted())
}

#[tauri::command]
async fn save_settings(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    patch: SettingsPatch,
) -> Result<SettingsView, String> {
    let mut settings = state.settings.lock().await;
    let geometry_edited = patch.overlay_x.is_some()
        || patch.overlay_y.is_some()
        || patch.overlay_width.is_some()
        || patch.overlay_height.is_some();
    let preview_before = hud_preview_key(&settings);
    apply_patch(&mut settings, patch);
    resolve_voice_defaults(&mut settings);
    // Dragging updates the window first. The settings form can still hold the
    // old coordinates, so ordinary saves must keep the live window position.
    if !geometry_edited {
        capture_overlay_geometry(&app, &mut settings);
    }
    save(&settings)?;
    let preview_dirty = hud_preview_key(&settings) != preview_before;
    let view = settings.redacted();
    drop(settings);
    lan::sync_server(app.clone()).await;
    apply_overlay(&app).await?;
    sync_favorites_hotkey(&app).await;
    emit_hud_style(&app).await;
    let _ = app.emit("settings-changed", view.clone());
    sync_favorites_window(&app).await;
    if preview_dirty && hud_editing(&app) {
        refresh_hud_layout_preview(&app).await;
    }
    let snapshot = app.state::<AppState>().snapshot.lock().await.clone();
    let visible = view.threat_alert_enabled && !watch::active_threats(&snapshot).is_empty();
    apply_threat_window(&app, visible).await?;
    Ok(view)
}

#[tauri::command]
async fn connect_game(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    passphrase: Option<String>,
) -> Result<(), String> {
    let mut settings = state.settings.lock().await;
    if let Some(pass) = passphrase {
        if !pass.trim().is_empty() {
            settings.passphrase = pass;
            save(&settings)?;
        }
    }
    if settings.passphrase.trim().is_empty() {
        return Err("err.needPassphrase".into());
    }
    let endpoint = settings.endpoint.clone();
    let passphrase = settings.passphrase.clone();
    drop(settings);
    app.state::<AppState>().want_link.store(true, Ordering::SeqCst);
    telemetry::connect_game(app, endpoint, passphrase).await
}

#[tauri::command]
async fn start_demo(app: AppHandle) -> Result<(), String> {
    telemetry::start_demo(app).await
}

#[tauri::command]
async fn disconnect_game(app: AppHandle) -> Result<(), String> {
    app.state::<AppState>().want_link.store(false, Ordering::SeqCst);
    telemetry::disconnect(app).await
}

#[tauri::command]
async fn get_flight_log(state: tauri::State<'_, AppState>) -> Result<crate::flight::FlightSummary, String> {
    Ok(state.flight.lock().summary())
}

#[tauri::command]
async fn clear_flight_log(state: tauri::State<'_, AppState>) -> Result<(), String> {
    state.flight.lock().reset();
    Ok(())
}

#[tauri::command]
async fn export_flight_log(state: tauri::State<'_, AppState>) -> Result<String, String> {
    let lang = state.settings.lock().await.ui_language.clone();
    let text = state.flight.lock().export_text(&lang);
    let dir = dirs::document_dir()
        .or_else(dirs::data_dir)
        .unwrap_or_else(|| std::path::PathBuf::from("."))
        .join("SCT");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join("flight-summary.txt");
    std::fs::write(&path, text).map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

async fn reconnect_loop(app: AppHandle) {
    let mut misses = 0u8;
    loop {
        tokio::time::sleep(std::time::Duration::from_secs(3)).await;
        let state = app.state::<AppState>();
        if !state.want_link.load(Ordering::SeqCst) {
            misses = 0;
            continue;
        }
        let settings = state.settings.lock().await.clone();
        if !settings.auto_reconnect || settings.passphrase.trim().is_empty() || state.demo.load(Ordering::SeqCst) {
            continue;
        }
        let session_alive = state.session.lock().await.is_some();
        if session_alive {
            misses = 0;
            continue;
        }
        misses = misses.saturating_add(1);
        if misses < 2 {
            continue;
        }
        misses = 0;
        let _ = telemetry::connect_game(app.clone(), settings.endpoint.clone(), settings.passphrase.clone()).await;
    }
}

#[tauri::command]
async fn get_snapshot(state: tauri::State<'_, AppState>) -> Result<Snapshot, String> {
    Ok(state.snapshot.lock().await.clone())
}

#[tauri::command]
async fn trigger_action(
    app: AppHandle,
    action_name: String,
    hold_ms: Option<u32>,
) -> Result<String, String> {
    telemetry::trigger_action(&app, action_name, hold_ms).await
}

#[tauri::command]
async fn confirm_pending_action(app: AppHandle, state: tauri::State<'_, AppState>) -> Result<String, String> {
    let pending = state.pending.lock().await.take();
    let Some(pending) = pending else {
        return Err("err.noPending".into());
    };
    telemetry::trigger_action(&app, pending.action_name, pending.hold_ms).await
}

#[tauri::command]
fn copy_clipboard(text: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::io::Write;
        use std::os::windows::process::CommandExt;
        use std::process::{Command, Stdio};
        let mut child = Command::new("powershell")
            .args([
                "-NoProfile",
                "-Command",
                "Set-Clipboard -Value ([Console]::In.ReadToEnd())",
            ])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|err| err.to_string())?;
        child
            .stdin
            .as_mut()
            .ok_or_else(|| "copy failed".to_string())?
            .write_all(text.as_bytes())
            .map_err(|err| err.to_string())?;
        let status = child.wait().map_err(|err| err.to_string())?;
        if status.success() {
            Ok(())
        } else {
            Err("copy failed".into())
        }
    }
    #[cfg(not(windows))]
    {
        let _ = text;
        Err("copy failed".into())
    }
}

#[tauri::command]
async fn cancel_pending_action(state: tauri::State<'_, AppState>) -> Result<(), String> {
    *state.pending.lock().await = None;
    Ok(())
}

#[tauri::command]
fn list_ai_providers() -> Vec<ai_catalog::AiProvider> {
    ai_catalog::providers()
}

#[tauri::command]
async fn list_ai_models(
    state: tauri::State<'_, AppState>,
    provider: String,
    base_url: String,
    api_key: Option<String>,
) -> Result<ai_catalog::AiModelList, String> {
    let saved = state.settings.lock().await.cloud_api_key.clone();
    let key = api_key
        .filter(|value| !value.trim().is_empty())
        .or_else(|| if saved.trim().is_empty() { None } else { Some(saved) });
    Ok(ai_catalog::list_models(&provider, &base_url, key.as_deref()).await)
}

#[tauri::command]
async fn ai_chat(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    text: String,
) -> Result<ChatResult, String> {
    if state
        .chat_busy
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("err.aiBusy".into());
    }
    let settings = state.settings.lock().await.clone();
    let snapshot = state.snapshot.lock().await.clone();
    let history = state.chat.lock().clone();
    let result = match ai::chat(&settings, &snapshot, history, text.clone()).await {
        Ok(result) => result,
        Err(err) => {
            state.chat_busy.store(false, Ordering::SeqCst);
            return Err(err);
        }
    };
    state.chat_busy.store(false, Ordering::SeqCst);
    {
        let mut chat = state.chat.lock();
        chat.push(ChatMessage {
            role: "user".into(),
            content: text,
        });
        chat.push(ChatMessage {
            role: "assistant".into(),
            content: result.reply.clone(),
        });
        if chat.len() > 24 {
            let drain = chat.len() - 24;
            chat.drain(0..drain);
        }
    }
    if let Some(pending) = result.pending_action.clone() {
        *state.pending.lock().await = Some(pending.clone());
        let _ = app.emit("pending-action", pending);
    }
    Ok(result)
}

#[tauri::command]
async fn clear_chat(state: tauri::State<'_, AppState>) -> Result<(), String> {
    state.chat.lock().clear();
    Ok(())
}

#[tauri::command]
async fn set_overlay_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    {
        let state = app.state::<AppState>();
        let mut settings = state.settings.lock().await;
        settings.overlay_enabled = visible;
        save(&settings)?;
    }
    apply_overlay(&app).await
}

async fn apply_overlay(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let settings = state.settings.lock().await.clone();
    if app.get_webview_window("overlay").is_none() {
        create_overlay(app)?;
    }
    let Some(window) = app.get_webview_window("overlay") else {
        return Err("err.window".into());
    };
    window
        .set_size(Size::Logical(LogicalSize::new(
            settings.overlay_width as f64,
            settings.overlay_height as f64,
        )))
        .map_err(|e| e.to_string())?;
    window
        .set_position(Position::Logical(LogicalPosition::new(
            settings.overlay_x as f64,
            settings.overlay_y as f64,
        )))
        .map_err(|e| e.to_string())?;
    window
        .set_resizable(!settings.overlay_locked)
        .map_err(|e| e.to_string())?;
    window
        .set_ignore_cursor_events(settings.overlay_locked)
        .map_err(|e| e.to_string())?;
    let _ = app.emit(
        "overlay-config",
        OverlayConfig {
            locked: settings.overlay_locked,
        },
    );
    if settings.overlay_enabled {
        window.show().map_err(|e| e.to_string())?;
    } else {
        window.hide().map_err(|e| e.to_string())?;
    }
    OVERLAY_READY.store(true, Ordering::SeqCst);
    Ok(())
}

async fn persist_overlay_geometry(app: &AppHandle) {
    if !OVERLAY_READY.load(Ordering::SeqCst) {
        return;
    }
    let Some(window) = app.get_webview_window("overlay") else {
        return;
    };
    let Ok((x, y, width, height)) = read_overlay_geometry(&window) else {
        return;
    };
    let state = app.state::<AppState>();
    let mut settings = state.settings.lock().await;
    if settings.overlay_x == x
        && settings.overlay_y == y
        && settings.overlay_width == width
        && settings.overlay_height == height
    {
        return;
    }
    settings.overlay_x = x;
    settings.overlay_y = y;
    settings.overlay_width = width;
    settings.overlay_height = height;
    let _ = save(&settings);
}

async fn restore_overlay_geometry(app: &AppHandle) {
    let state = app.state::<AppState>();
    let settings = state.settings.lock().await;
    let Some(window) = app.get_webview_window("overlay") else {
        return;
    };
    let _ = window.set_size(Size::Logical(LogicalSize::new(
        settings.overlay_width as f64,
        settings.overlay_height as f64,
    )));
    let _ = window.set_position(Position::Logical(LogicalPosition::new(
        settings.overlay_x as f64,
        settings.overlay_y as f64,
    )));
}

#[derive(Clone, serde::Serialize)]
struct OverlayConfig {
    locked: bool,
}

fn close_aux_windows(app: &AppHandle) {
    for label in ["overlay", "arrival", "threat", "board", "door", "diet", "wheel"] {
        if let Some(window) = app.get_webview_window(label) {
            let _ = window.destroy();
        }
    }
}

fn create_wheel(app: &AppHandle) -> Result<(), String> {
    if app.get_webview_window("wheel").is_some() {
        return Ok(());
    }
    WebviewWindowBuilder::new(app, "wheel", WebviewUrl::App("wheel.html".into()))
        .title("SCT Favorites")
        .inner_size(560.0, 560.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(false)
        .focused(true)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

async fn hide_favorites_menu_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("wheel") {
        let _ = window.hide();
    }
}

fn favorites_window_size(style: &str, window: &WebviewWindow) -> (f64, f64) {
    if style == "popup" {
        if let Some(monitor) = window.current_monitor().ok().flatten() {
            let scale = monitor.scale_factor();
            let size = monitor.size();
            let logical_w = size.width as f64 / scale;
            let logical_h = size.height as f64 / scale;
            return (
                (logical_w * 0.88).clamp(760.0, 1480.0),
                (logical_h * 0.80).clamp(520.0, 960.0),
            );
        }
        (1080.0, 740.0)
    } else {
        (560.0, 560.0)
    }
}

async fn sync_favorites_window(app: &AppHandle) {
    let Some(window) = app.get_webview_window("wheel") else {
        return;
    };
    if !window.is_visible().unwrap_or(false) {
        let _ = window.emit("favorites-refresh", ());
        return;
    }
    let settings = app.state::<AppState>().settings.lock().await.clone();
    let (width, height) = favorites_window_size(&settings.favorites_menu_style, &window);
    let _ = window.set_size(Size::Logical(LogicalSize::new(width, height)));
    let _ = window.emit("favorites-refresh", ());
}

pub(crate) async fn toggle_favorites_menu(app: &AppHandle) -> Result<(), String> {
    if !hotkey_hook::should_fire() {
        return Ok(());
    }
    create_wheel(app)?;
    let Some(window) = app.get_webview_window("wheel") else {
        return Err("err.window".into());
    };
    if window.is_visible().unwrap_or(false) {
        let _ = window.hide();
        return Ok(());
    }
    let settings = app.state::<AppState>().settings.lock().await.clone();
    let monitor = window.current_monitor().ok().flatten();
    let (width, height) = favorites_window_size(&settings.favorites_menu_style, &window);
    let _ = window.set_size(Size::Logical(LogicalSize::new(width, height)));
    if let Some(monitor) = monitor.as_ref() {
        let scale = monitor.scale_factor();
        let size = monitor.size();
        let x = (size.width as f64 / scale - width) / 2.0;
        let y = (size.height as f64 / scale - height) / 2.0;
        let _ = window.set_position(tauri::Position::Logical(LogicalPosition::new(x.max(12.0), y.max(12.0))));
    }
    window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    let _ = window.set_focus();
    let _ = window.emit("favorites-refresh", ());
    Ok(())
}

fn shortcut_from_setting(value: &str) -> String {
    value.replace(' ', "")
}

async fn sync_favorites_hotkey(app: &AppHandle) {
    #[cfg(desktop)]
    {
        use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
        let hotkey = app.state::<AppState>().settings.lock().await.favorites_hotkey.clone();
        let _ = app.global_shortcut().unregister_all();
        let shortcut = shortcut_from_setting(&hotkey);
        hotkey_hook::set_combo(&hotkey);
        let handle = app.clone();
        let _ = app.global_shortcut().on_shortcut(shortcut.as_str(), move |_app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                let app = handle.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = toggle_favorites_menu(&app).await;
                });
            }
        });
    }
}

#[tauri::command]
async fn hide_favorites_menu(app: AppHandle) -> Result<(), String> {
    hide_favorites_menu_window(&app).await;
    Ok(())
}

async fn show_favorites_preview(app: &AppHandle) -> Result<(), String> {
    create_wheel(app)?;
    let Some(window) = app.get_webview_window("wheel") else {
        return Err("err.window".into());
    };
    let settings = app.state::<AppState>().settings.lock().await.clone();
    let monitor = window.current_monitor().ok().flatten();
    let (width, height) = favorites_window_size(&settings.favorites_menu_style, &window);
    let _ = window.set_size(Size::Logical(LogicalSize::new(width, height)));
    if let Some(monitor) = monitor.as_ref() {
        let scale = monitor.scale_factor();
        let size = monitor.size();
        let x = (size.width as f64 / scale - width) / 2.0;
        let y = (size.height as f64 / scale - height) / 2.0;
        let _ = window.set_position(tauri::Position::Logical(LogicalPosition::new(x.max(12.0), y.max(12.0))));
    }
    window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    let _ = window.emit("favorites-refresh", ());
    Ok(())
}

#[tauri::command]
async fn preview_hud(app: AppHandle, kind: String) -> Result<(), String> {
    let gen = HUD_PREVIEW_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    match kind.as_str() {
        "overlay" => {
            if app.get_webview_window("overlay").is_none() {
                create_overlay(&app)?;
            }
            apply_overlay(&app).await?;
            let Some(window) = app.get_webview_window("overlay") else {
                return Err("err.window".into());
            };
            window.show().map_err(|e| e.to_string())?;
            let _ = app.emit("hud-preview", "overlay");
            let hide_app = app.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_millis(6500)).await;
                if HUD_PREVIEW_GEN.load(Ordering::SeqCst) != gen || hud_editing(&hide_app) {
                    return;
                }
                let enabled = hide_app.state::<AppState>().settings.lock().await.overlay_enabled;
                if !enabled {
                    if let Some(window) = hide_app.get_webview_window("overlay") {
                        let _ = window.hide();
                    }
                }
            });
        }
        "favorites" => {
            show_favorites_preview(&app).await?;
            let hide_app = app.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_millis(8000)).await;
                if HUD_PREVIEW_GEN.load(Ordering::SeqCst) != gen {
                    return;
                }
                hide_favorites_menu_window(&hide_app).await;
            });
        }
        "arrival" => {
            show_arrival(
                &app,
                ArrivalAlert {
                    kind: "station".into(),
                    kind_zh: "空间站".into(),
                    kind_en: "STATION".into(),
                    name_zh: "奥丽莎港".into(),
                    name_en: "Port Olisar".into(),
                    location_id: "preview".into(),
                    path: "Stanton".into(),
                    voice: String::new(),
                    voice_zh: String::new(),
                    voice_en: String::new(),
                },
                false,
            )
            .await?;
        }
        "board" => {
            show_board(
                &app,
                crate::board::BoardAlert {
                    ship: "RSI Aurora Mk I MR".into(),
                    role: "Pilot".into(),
                    mode: "Flight".into(),
                    path: "Stanton".into(),
                    voice_zh: String::new(),
                    voice_en: String::new(),
                },
            )
            .await?;
        }
        "door" => {
            show_door(
                &app,
                vec![DoorAlert {
                    kind: "open".into(),
                    state: "opened".into(),
                    title_zh: "舱门".into(),
                    title_en: "DOORS".into(),
                    detail_zh: "舱门已打开".into(),
                    detail_en: "Doors opened".into(),
                }],
            )
            .await?;
        }
        "threat" => {
            if app.get_webview_window("threat").is_none() {
                create_threat(&app)?;
            }
            let Some(window) = app.get_webview_window("threat") else {
                return Err("err.window".into());
            };
            place_window(&window, 780.0, 420.0, true)?;
            let _ = apply_saved_hud_pos(&app, &window).await;
            window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
            window.show().map_err(|e| e.to_string())?;
            let _ = app.emit(
                "threat-state",
                vec![ThreatAlert {
                    id: "ann_radr".into(),
                    level: "major".into(),
                    title_zh: "被锁定".into(),
                    title_en: "LOCKED ON".into(),
                    detail: "本舰已被火控锁定".into(),
                    voice_zh: String::new(),
                    voice_en: String::new(),
                }],
            );
            let hide_app = app.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_millis(6500)).await;
                if HUD_PREVIEW_GEN.load(Ordering::SeqCst) != gen || hud_editing(&hide_app) {
                    return;
                }
                let snapshot = hide_app.state::<AppState>().snapshot.lock().await.clone();
                let enabled = hide_app.state::<AppState>().settings.lock().await.threat_alert_enabled;
                let visible = enabled && !watch::active_threats(&snapshot).is_empty();
                let _ = apply_threat_window(&hide_app, visible).await;
            });
        }
        "diet" => {
            if app.get_webview_window("diet").is_none() {
                create_diet(&app)?;
            }
            let Some(window) = app.get_webview_window("diet") else {
                return Err("err.window".into());
            };
            place_window_left(&window, 420.0, 220.0)?;
            let _ = apply_saved_hud_pos(&app, &window).await;
            window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
            window.show().map_err(|e| e.to_string())?;
            let _ = app.emit(
                "diet-state",
                vec![crate::diet::DietAlert {
                    id: "thirst".into(),
                    level: "warn".into(),
                    ratio: 0.22,
                    zh: "口渴警告，当前 22%".into(),
                    en: "Thirst warning, now 22%".into(),
                    voice_zh: String::new(),
                    voice_en: String::new(),
                }],
            );
            let hide_app = app.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_millis(6500)).await;
                if HUD_PREVIEW_GEN.load(Ordering::SeqCst) != gen || hud_editing(&hide_app) {
                    return;
                }
                let settings = hide_app.state::<AppState>().settings.lock().await.clone();
                let snapshot = hide_app.state::<AppState>().snapshot.lock().await.clone();
                let (alerts, _) = hide_app.state::<AppState>().diets.lock().observe(&snapshot, &settings);
                let _ = apply_diet_window(&hide_app, !alerts.is_empty()).await;
                let _ = hide_app.emit("diet-state", alerts);
            });
        }
        "threshold" => {
            let _ = app.emit(
                "threshold",
                vec![crate::threshold::ThresholdAlert {
                    id: "h2_fuel".into(),
                    zh: "氢燃料偏低，当前 18%".into(),
                    en: "Hydrogen fuel is low, now 18%".into(),
                }],
            );
            let hide_app = app.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_millis(6500)).await;
                if HUD_PREVIEW_GEN.load(Ordering::SeqCst) != gen {
                    return;
                }
                let _ = hide_app.emit("threshold", Vec::<crate::threshold::ThresholdAlert>::new());
            });
        }
        _ => return Err("err.window".into()),
    }
    Ok(())
}

fn create_overlay(app: &AppHandle) -> Result<(), String> {
    WebviewWindowBuilder::new(app, "overlay", WebviewUrl::App("overlay.html".into()))
        .title("SCT Overlay")
        .inner_size(460.0, 280.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(false)
        .position(24.0, 24.0)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn read_overlay_geometry(window: &WebviewWindow) -> Result<(i32, i32, u32, u32), String> {
    let scale = window.scale_factor().map_err(|e| e.to_string())?;
    let pos = window.outer_position().map_err(|e| e.to_string())?;
    let size = window.outer_size().map_err(|e| e.to_string())?;
    Ok((
        (pos.x as f64 / scale).round() as i32,
        (pos.y as f64 / scale).round() as i32,
        ((size.width as f64 / scale).round() as u32).clamp(280, 900),
        ((size.height as f64 / scale).round() as u32).clamp(160, 640),
    ))
}

fn capture_overlay_geometry(app: &AppHandle, settings: &mut Settings) {
    let Some(window) = app.get_webview_window("overlay") else {
        return;
    };
    if let Ok((x, y, width, height)) = read_overlay_geometry(&window) {
        settings.overlay_x = x;
        settings.overlay_y = y;
        settings.overlay_width = width;
        settings.overlay_height = height;
    }
}

#[tauri::command]
async fn unlock_overlay(app: AppHandle) -> Result<SettingsView, String> {
    {
        let state = app.state::<AppState>();
        let mut settings = state.settings.lock().await;
        capture_overlay_geometry(&app, &mut settings);
        settings.overlay_enabled = true;
        settings.overlay_locked = false;
        settings.overlay_click_through = false;
        save(&settings)?;
    }
    apply_overlay(&app).await?;
    Ok(app.state::<AppState>().settings.lock().await.redacted())
}

#[tauri::command]
async fn lock_overlay(app: AppHandle) -> Result<SettingsView, String> {
    {
        let state = app.state::<AppState>();
        let mut settings = state.settings.lock().await;
        capture_overlay_geometry(&app, &mut settings);
        settings.overlay_locked = true;
        settings.overlay_click_through = true;
        save(&settings)?;
    }
    apply_overlay(&app).await?;
    Ok(app.state::<AppState>().settings.lock().await.redacted())
}

const HUD_LABELS: [&str; 6] = ["overlay", "threat", "diet", "door", "board", "arrival"];

#[derive(Clone, serde::Serialize)]
struct HudStyle {
    editing: bool,
    opacity: f32,
}

async fn emit_hud_style(app: &AppHandle) {
    let state = app.state::<AppState>();
    let opacity = state.settings.lock().await.hud_opacity;
    let editing = state.hud_layout.load(Ordering::SeqCst);
    let _ = app.emit("hud-style", HudStyle { editing, opacity });
}

pub(crate) fn hud_editing(app: &AppHandle) -> bool {
    app.state::<AppState>().hud_layout.load(Ordering::SeqCst)
}

fn window_logical_pos(window: &WebviewWindow) -> Result<(i32, i32), String> {
    let scale = window.scale_factor().map_err(|e| e.to_string())?;
    let pos = window.outer_position().map_err(|e| e.to_string())?;
    Ok((
        (pos.x as f64 / scale).round() as i32,
        (pos.y as f64 / scale).round() as i32,
    ))
}

async fn apply_saved_hud_pos(app: &AppHandle, window: &WebviewWindow) -> Result<bool, String> {
    let state = app.state::<AppState>();
    let settings = state.settings.lock().await;
    let Some(pos) = settings.hud_positions.get(window.label()) else {
        return Ok(false);
    };
    window
        .set_position(Position::Logical(LogicalPosition::new(pos.x as f64, pos.y as f64)))
        .map_err(|e| e.to_string())?;
    Ok(true)
}

const HUD_SNAP_GAP: i32 = 18;

fn hud_monitor_bounds(window: &WebviewWindow) -> Option<(i32, i32, i32, i32)> {
    let monitor = window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten())?;
    let scale = monitor.scale_factor();
    let mx = (monitor.position().x as f64 / scale).round() as i32;
    let my = (monitor.position().y as f64 / scale).round() as i32;
    let mw = ((monitor.size().width as f64 / scale).round() as i32).max(1);
    let mh = ((monitor.size().height as f64 / scale).round() as i32).max(1);
    Some((mx, my, mw, mh))
}

fn hud_window_box(window: &WebviewWindow, label: &'static str) -> Option<HudBox> {
    let scale = window.scale_factor().ok()?;
    let pos = window.outer_position().ok()?;
    let size = window.outer_size().ok()?;
    Some(HudBox {
        label,
        x: (pos.x as f64 / scale).round() as i32,
        y: (pos.y as f64 / scale).round() as i32,
        w: ((size.width as f64 / scale).round() as i32).max(1),
        h: ((size.height as f64 / scale).round() as i32).max(1),
    })
}

fn move_hud_window(window: &WebviewWindow, x: i32, y: i32) {
    HUD_SNAP_BUSY.store(true, Ordering::SeqCst);
    let _ = window.set_position(Position::Logical(LogicalPosition::new(x as f64, y as f64)));
    HUD_SNAP_BUSY.store(false, Ordering::SeqCst);
}

fn clamp_hud_window_to_monitor(app: &AppHandle, label: &str) {
    let Some(window) = app.get_webview_window(label) else {
        return;
    };
    let Some(mut item) = HUD_LABELS
        .iter()
        .copied()
        .find(|name| *name == label)
        .and_then(|name| hud_window_box(&window, name))
    else {
        return;
    };
    let Some((mx, my, mw, mh)) = hud_monitor_bounds(&window) else {
        return;
    };
    if clamp_hud_box(&mut item, mx, my, mw, mh) {
        move_hud_window(&window, item.x, item.y);
    }
}

fn nearer_snap(current: i32, candidate: i32, best: &mut Option<(i32, i32)>) {
    let dist = (candidate - current).abs();
    if dist == 0 || dist > HUD_SNAP_GAP {
        return;
    }
    if best.map(|(_, best_dist)| dist < best_dist).unwrap_or(true) {
        *best = Some((candidate, dist));
    }
}

async fn snap_hud_window(app: &AppHandle, label: &str) {
    let Some(window) = app.get_webview_window(label) else {
        return;
    };
    let Some(mut item) = HUD_LABELS
        .iter()
        .copied()
        .find(|name| *name == label)
        .and_then(|name| hud_window_box(&window, name))
    else {
        return;
    };
    let Some((mx, my, mw, mh)) = hud_monitor_bounds(&window) else {
        return;
    };
    clamp_hud_box(&mut item, mx, my, mw, mh);
    let state = app.state::<AppState>();
    let settings = state.settings.lock().await;
    let snap_on = settings.hud_snap_enabled;
    let mode = crate::settings::normalize_hud_snap_mode(&settings.hud_snap_mode);
    drop(settings);
    if snap_on {
        let mut best_x = None;
        let mut best_y = None;
        if mode == "edge" || mode == "both" {
            nearer_snap(item.x, mx, &mut best_x);
            nearer_snap(item.x, mx + mw - item.w, &mut best_x);
            nearer_snap(item.y, my, &mut best_y);
            nearer_snap(item.y, my + mh - item.h, &mut best_y);
        }
        if mode == "mutual" || mode == "both" {
            for other_label in HUD_LABELS {
                if other_label == label {
                    continue;
                }
                let Some(other_window) = app.get_webview_window(other_label) else {
                    continue;
                };
                if !other_window.is_visible().unwrap_or(false) {
                    continue;
                }
                let Some(other) = hud_window_box(&other_window, other_label) else {
                    continue;
                };
                nearer_snap(item.x, other.x, &mut best_x);
                nearer_snap(item.x, other.x + other.w - item.w, &mut best_x);
                nearer_snap(item.x, other.x + other.w, &mut best_x);
                nearer_snap(item.x, other.x - item.w, &mut best_x);
                nearer_snap(item.y, other.y, &mut best_y);
                nearer_snap(item.y, other.y + other.h - item.h, &mut best_y);
                nearer_snap(item.y, other.y + other.h, &mut best_y);
                nearer_snap(item.y, other.y - item.h, &mut best_y);
            }
        }
        if let Some((x, _)) = best_x {
            item.x = x;
        }
        if let Some((y, _)) = best_y {
            item.y = y;
        }
        clamp_hud_box(&mut item, mx, my, mw, mh);
    }
    let Ok((x, y)) = window_logical_pos(&window) else {
        return;
    };
    if x != item.x || y != item.y {
        move_hud_window(&window, item.x, item.y);
    }
}

fn schedule_hud_snap(app: AppHandle, label: String) {
    let gen = {
        let mut map = HUD_MOVE_GEN.lock();
        let next = map.get(&label).copied().unwrap_or(0) + 1;
        map.insert(label.clone(), next);
        next
    };
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(160)).await;
        let latest = HUD_MOVE_GEN.lock().get(&label).copied().unwrap_or(0);
        if latest != gen {
            return;
        }
        snap_hud_window(&app, &label).await;
        persist_hud_pos(&app, &label).await;
    });
}

async fn persist_hud_pos(app: &AppHandle, label: &str) {
    let Some(window) = app.get_webview_window(label) else {
        return;
    };
    let Ok((x, y)) = window_logical_pos(&window) else {
        return;
    };
    let state = app.state::<AppState>();
    let mut settings = state.settings.lock().await;
    settings.hud_positions.insert(label.to_string(), crate::settings::HudPos { x, y });
    if label == "overlay" {
        settings.overlay_x = x;
        settings.overlay_y = y;
    }
    let _ = save(&settings);
}

#[tauri::command]
async fn hud_layout_state(app: AppHandle) -> Result<HudStyle, String> {
    let state = app.state::<AppState>();
    let editing = state.hud_layout.load(Ordering::SeqCst);
    let opacity = state.settings.lock().await.hud_opacity;
    Ok(HudStyle { editing, opacity })
}

#[tauri::command]
async fn start_hud_layout(app: AppHandle) -> Result<(), String> {
    app.state::<AppState>().hud_layout.store(true, Ordering::SeqCst);
    for label in HUD_LABELS {
        if app.get_webview_window(label).is_none() {
            match label {
                "overlay" => create_overlay(&app)?,
                "threat" => create_threat(&app)?,
                "diet" => create_diet(&app)?,
                "door" => create_door(&app)?,
                "board" => create_board(&app)?,
                "arrival" => create_arrival(&app)?,
                _ => {}
            }
        }
        let Some(window) = app.get_webview_window(label) else {
            continue;
        };
        if label == "arrival" {
            let settings = app.state::<AppState>().settings.lock().await.clone();
            place_arrival_window(&window, &settings)?;
            let _ = apply_saved_hud_pos(&app, &window).await;
        } else if label == "board" {
            let settings = app.state::<AppState>().settings.lock().await.clone();
            place_board_window(&window, &settings)?;
            let _ = apply_saved_hud_pos(&app, &window).await;
        } else if !apply_saved_hud_pos(&app, &window).await? {
            match label {
                "threat" => place_window(&window, 780.0, 420.0, true)?,
                "diet" => place_window_left(&window, 420.0, 220.0)?,
                "door" => place_window_lower(&window, 760.0, 200.0)?,
                _ => {}
            }
        }
        window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
        window.set_always_on_top(true).map_err(|e| e.to_string())?;
        window.show().map_err(|e| e.to_string())?;
    }
    emit_hud_layout_samples(&app);
    emit_hud_style(&app).await;
    tokio::time::sleep(std::time::Duration::from_millis(450)).await;
    if hud_editing(&app) {
        emit_hud_layout_samples(&app);
        emit_hud_style(&app).await;
    }
    Ok(())
}

#[tauri::command]
async fn reset_hud_layout(app: AppHandle) -> Result<(), String> {
    if !hud_editing(&app) {
        start_hud_layout(app.clone()).await?;
    }
    pack_hud_layout_windows(&app);
    for label in HUD_LABELS {
        persist_hud_pos(&app, label).await;
    }
    emit_hud_style(&app).await;
    Ok(())
}

fn hud_preview_key(settings: &Settings) -> String {
    format!(
        "{}|{}|{}|{}|{}|{}|{}|{}",
        settings.overlay_style,
        settings.arrival_alert_style,
        settings.threat_alert_style,
        settings.board_alert_style,
        settings.arrival_panel_width,
        settings.arrival_panel_height,
        settings.ui_language,
        settings.ui_theme
    )
}

fn alert_window_size(style: &str, settings: &Settings) -> (f64, f64) {
    let banner = style == "banner";
    let nav = style == "nav";
    let height = if banner {
        (settings.arrival_panel_height as f64).clamp(120.0, 168.0)
    } else if nav {
        (settings.arrival_panel_height as f64).clamp(160.0, 220.0)
    } else {
        settings.arrival_panel_height as f64
    };
    let width = if nav {
        520.0
    } else {
        settings.arrival_panel_width as f64
    };
    (width, height)
}

fn resize_window_keep_pos(window: &WebviewWindow, width: f64, height: f64) -> Result<(), String> {
    window
        .set_size(Size::Logical(LogicalSize::new(width, height)))
        .map_err(|e| e.to_string())
}

async fn refresh_hud_layout_preview(app: &AppHandle) {
    let settings = app.state::<AppState>().settings.lock().await.clone();
    if let Some(window) = app.get_webview_window("board") {
        let (width, height) = alert_window_size(&settings.board_alert_style, &settings);
        let _ = resize_window_keep_pos(&window, width, height);
        let _ = window.show();
    }
    if let Some(window) = app.get_webview_window("arrival") {
        let (width, height) = alert_window_size(&settings.arrival_alert_style, &settings);
        let _ = resize_window_keep_pos(&window, width, height);
        let _ = window.show();
    }
    emit_hud_layout_samples(app);
    emit_hud_style(app).await;
}

pub(crate) fn emit_hud_layout_samples(app: &AppHandle) {
    let _ = app.emit(
        "threat-state",
        vec![ThreatAlert {
            id: "ann_radr".into(),
            level: "major".into(),
            title_zh: "被锁定".into(),
            title_en: "LOCKED ON".into(),
            detail: "本舰已被火控锁定".into(),
            voice_zh: String::new(),
            voice_en: String::new(),
        }],
    );
    let _ = app.emit(
        "diet-state",
        vec![
            crate::diet::DietAlert {
                id: "hunger".into(),
                level: "notice".into(),
                ratio: 0.46,
                zh: "饥饿提示，当前 46%".into(),
                en: "Hunger notice, now 46%".into(),
                voice_zh: String::new(),
                voice_en: String::new(),
            },
            crate::diet::DietAlert {
                id: "thirst".into(),
                level: "notice".into(),
                ratio: 0.48,
                zh: "口渴提示，当前 48%".into(),
                en: "Thirst notice, now 48%".into(),
                voice_zh: String::new(),
                voice_en: String::new(),
            },
        ],
    );
    let _ = app.emit(
        "door-alert",
        vec![DoorAlert {
            kind: "open".into(),
            state: "opened".into(),
            title_zh: "舱门".into(),
            title_en: "DOORS".into(),
            detail_zh: "舱门已打开".into(),
            detail_en: "Doors opened".into(),
        }],
    );
    let _ = app.emit(
        "board",
        crate::board::BoardAlert {
            ship: "RSI Aurora Mk I MR".into(),
            role: "Pilot".into(),
            mode: "Flight".into(),
            path: "Stanton".into(),
            voice_zh: String::new(),
            voice_en: String::new(),
        },
    );
    let _ = app.emit(
        "arrival",
        ArrivalAlert {
            kind: "station".into(),
            kind_zh: "空间站".into(),
            kind_en: "STATION".into(),
            name_zh: "奥丽莎港".into(),
            name_en: "Port Olisar".into(),
            location_id: "layout".into(),
            path: "Stanton".into(),
            voice: String::new(),
            voice_zh: String::new(),
            voice_en: String::new(),
        },
    );
}

#[derive(Clone)]
struct HudBox {
    label: &'static str,
    x: i32,
    y: i32,
    w: i32,
    h: i32,
}

fn clamp_hud_box(item: &mut HudBox, mx: i32, my: i32, mw: i32, mh: i32) -> bool {
    let max_x = mx + (mw - item.w).max(0);
    let max_y = my + (mh - item.h).max(0);
    let next_x = item.x.clamp(mx, max_x);
    let next_y = item.y.clamp(my, max_y);
    let moved = next_x != item.x || next_y != item.y;
    item.x = next_x;
    item.y = next_y;
    moved
}

fn pack_hud_boxes(boxes: &mut [HudBox], x0: i32, y0: i32, width: i32, height: i32) {
    let mut x = x0;
    let mut y = y0;
    let mut row_h = 0;
    for item in boxes.iter_mut() {
        if x > x0 && x + item.w > x0 + width {
            x = x0;
            y += row_h + 12;
            row_h = 0;
        }
        if y + item.h > y0 + height {
            y = y0;
        }
        item.x = x;
        item.y = y;
        x += item.w + 12;
        row_h = row_h.max(item.h);
    }
}

fn pack_hud_layout_windows(app: &AppHandle) {
    let Ok(Some(monitor)) = app.primary_monitor() else {
        return;
    };
    let scale = monitor.scale_factor();
    let mx = (monitor.position().x as f64 / scale).round() as i32 + 12;
    let my = (monitor.position().y as f64 / scale).round() as i32 + 12;
    let mw = ((monitor.size().width as f64 / scale).round() as i32 - 24).max(320);
    let mh = ((monitor.size().height as f64 / scale).round() as i32 - 72).max(320);

    let mut boxes = Vec::new();
    for label in HUD_LABELS {
        let Some(window) = app.get_webview_window(label) else {
            continue;
        };
        let Ok(win_scale) = window.scale_factor() else {
            continue;
        };
        let Ok(pos) = window.outer_position() else {
            continue;
        };
        let Ok(size) = window.outer_size() else {
            continue;
        };
        boxes.push(HudBox {
            label,
            x: (pos.x as f64 / win_scale).round() as i32,
            y: (pos.y as f64 / win_scale).round() as i32,
            w: ((size.width as f64 / win_scale).round() as i32).max(1),
            h: ((size.height as f64 / win_scale).round() as i32).max(1),
        });
    }

    for item in &mut boxes {
        clamp_hud_box(item, mx, my, mw, mh);
    }
    pack_hud_boxes(&mut boxes, mx, my, mw, mh);
    for item in boxes {
        let Some(window) = app.get_webview_window(item.label) else {
            continue;
        };
        let _ = window.set_position(Position::Logical(LogicalPosition::new(item.x as f64, item.y as f64)));
        let _ = window.set_always_on_top(true);
        let _ = window.show();
    }
}

#[tauri::command]
async fn finish_hud_layout(app: AppHandle) -> Result<(), String> {
    for label in HUD_LABELS {
        persist_hud_pos(&app, label).await;
    }
    app.state::<AppState>().hud_layout.store(false, Ordering::SeqCst);
    emit_hud_style(&app).await;
    apply_overlay(&app).await?;
    let snapshot = app.state::<AppState>().snapshot.lock().await.clone();
    let settings = app.state::<AppState>().settings.lock().await.clone();
    let threat_visible = settings.threat_alert_enabled && !watch::active_threats(&snapshot).is_empty();
    apply_threat_window(&app, threat_visible).await?;
    apply_diet_window(&app, false).await?;
    for label in ["door", "board", "arrival"] {
        if let Some(window) = app.get_webview_window(label) {
            let _ = window.hide();
        }
    }
    Ok(())
}

fn create_arrival(app: &AppHandle) -> Result<(), String> {
    let window = WebviewWindowBuilder::new(app, "arrival", WebviewUrl::App("arrival.html".into()))
        .title("SCT Arrival")
        .inner_size(920.0, 280.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(false)
        .focused(false)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .build()
        .map_err(|e| e.to_string())?;
    window
        .set_ignore_cursor_events(true)
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn create_board(app: &AppHandle) -> Result<(), String> {
    let window = WebviewWindowBuilder::new(app, "board", WebviewUrl::App("board.html".into()))
        .title("SCT Board")
        .inner_size(920.0, 280.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(false)
        .focused(false)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .build()
        .map_err(|e| e.to_string())?;
    window
        .set_ignore_cursor_events(true)
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn create_door(app: &AppHandle) -> Result<(), String> {
    let window = WebviewWindowBuilder::new(app, "door", WebviewUrl::App("door.html".into()))
        .title("SCT Door")
        .inner_size(760.0, 200.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(false)
        .focused(false)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .build()
        .map_err(|e| e.to_string())?;
    window
        .set_ignore_cursor_events(true)
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn create_diet(app: &AppHandle) -> Result<(), String> {
    let window = WebviewWindowBuilder::new(app, "diet", WebviewUrl::App("diet.html".into()))
        .title("SCT Diet")
        .inner_size(420.0, 220.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(false)
        .focused(false)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .build()
        .map_err(|e| e.to_string())?;
    window
        .set_ignore_cursor_events(true)
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn create_threat(app: &AppHandle) -> Result<(), String> {
    let window = WebviewWindowBuilder::new(app, "threat", WebviewUrl::App("threat.html".into()))
        .title("SCT Threat")
        .inner_size(780.0, 420.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(false)
        .focused(false)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .build()
        .map_err(|e| e.to_string())?;
    window
        .set_ignore_cursor_events(true)
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn place_arrival_window(window: &WebviewWindow, settings: &Settings) -> Result<(), String> {
    let banner = settings.arrival_alert_style == "banner";
    let nav = settings.arrival_alert_style == "nav";
    let (width, height) = alert_window_size(&settings.arrival_alert_style, settings);
    if nav {
        place_window_left(window, width, height)
    } else {
        place_window(window, width, height, banner)
    }
}

fn place_board_window(window: &WebviewWindow, settings: &Settings) -> Result<(), String> {
    let banner = settings.board_alert_style == "banner";
    let nav = settings.board_alert_style == "nav";
    let (width, height) = alert_window_size(&settings.board_alert_style, settings);
    if nav {
        place_window_left(window, width, height)
    } else {
        place_window(window, width, height, banner)
    }
}

fn place_window(window: &WebviewWindow, width: f64, height: f64, top: bool) -> Result<(), String> {
    let _ = window.set_fullscreen(false);
    window
        .set_size(Size::Logical(LogicalSize::new(width, height)))
        .map_err(|e| e.to_string())?;
    let monitor = window
        .primary_monitor()
        .map_err(|e| e.to_string())?
        .or(window.current_monitor().map_err(|e| e.to_string())?);
    if let Some(monitor) = monitor {
        let scale = monitor.scale_factor();
        let pos = monitor.position();
        let size = monitor.size();
        let phys_w = (width * scale).round() as i32;
        let phys_h = (height * scale).round() as i32;
        let x = pos.x + (size.width as i32 - phys_w) / 2;
        let y = if top {
            pos.y + ((48.0 * scale).round() as i32)
        } else {
            pos.y + (size.height as i32 - phys_h) / 2
        };
        window
            .set_position(PhysicalPosition::new(x, y))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn place_window_left(window: &WebviewWindow, width: f64, height: f64) -> Result<(), String> {
    let _ = window.set_fullscreen(false);
    window
        .set_size(Size::Logical(LogicalSize::new(width, height)))
        .map_err(|e| e.to_string())?;
    let monitor = window
        .primary_monitor()
        .map_err(|e| e.to_string())?
        .or(window.current_monitor().map_err(|e| e.to_string())?);
    if let Some(monitor) = monitor {
        let scale = monitor.scale_factor();
        let pos = monitor.position();
        let size = monitor.size();
        let phys_h = (height * scale).round() as i32;
        let x = pos.x + ((28.0 * scale).round() as i32);
        let y = pos.y + (size.height as i32 - phys_h) / 2;
        window
            .set_position(PhysicalPosition::new(x, y.max(pos.y)))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn place_window_lower(window: &WebviewWindow, width: f64, height: f64) -> Result<(), String> {
    let _ = window.set_fullscreen(false);
    window
        .set_size(Size::Logical(LogicalSize::new(width, height)))
        .map_err(|e| e.to_string())?;
    let monitor = window
        .primary_monitor()
        .map_err(|e| e.to_string())?
        .or(window.current_monitor().map_err(|e| e.to_string())?);
    if let Some(monitor) = monitor {
        let scale = monitor.scale_factor();
        let pos = monitor.position();
        let size = monitor.size();
        let phys_w = (width * scale).round() as i32;
        let phys_h = (height * scale).round() as i32;
        let x = pos.x + (size.width as i32 - phys_w) / 2;
        let y = pos.y + size.height as i32 - phys_h - ((72.0 * scale).round() as i32);
        window
            .set_position(PhysicalPosition::new(x, y.max(pos.y)))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub async fn show_arrival(app: &AppHandle, mut alert: ArrivalAlert, speak: bool) -> Result<(), String> {
    let state = app.state::<AppState>();
    let settings = state.settings.lock().await.clone();
    if !speak {
        alert.voice.clear();
    }
    if app.get_webview_window("arrival").is_none() {
        create_arrival(app)?;
    }
    let Some(window) = app.get_webview_window("arrival") else {
        return Err("err.window".into());
    };
    place_arrival_window(&window, &settings)?;
    let _ = apply_saved_hud_pos(&app, &window).await;
    window
        .set_ignore_cursor_events(!hud_editing(&app))
        .map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    let _ = app.emit("arrival", alert.clone());
    if speak && settings.voice_enabled {
        let speak_settings = settings.clone();
        let speak_alert = alert.clone();
        let speech_token = voice::token();
        tauri::async_runtime::spawn(async move {
            let _ = speak_bilingual_token(
                &speak_settings,
                &speak_alert.voice_zh,
                &speak_alert.voice_en,
                voice_fx::SpeakTone::Calm,
                speech_token,
            );
        });
    }
    let hide_app = app.clone();
    let show_id = ARRIVAL_SHOW.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(5600)).await;
        if hud_editing(&hide_app) || ARRIVAL_SHOW.load(Ordering::SeqCst) != show_id {
            return;
        }
        if let Some(window) = hide_app.get_webview_window("arrival") {
            let _ = window.hide();
        }
    });
    Ok(())
}

pub async fn show_board(app: &AppHandle, alert: crate::board::BoardAlert) -> Result<(), String> {
    let state = app.state::<AppState>();
    let settings = state.settings.lock().await.clone();
    if app.get_webview_window("board").is_none() {
        create_board(app)?;
    }
    let Some(window) = app.get_webview_window("board") else {
        return Err("err.window".into());
    };
    place_board_window(&window, &settings)?;
    let _ = apply_saved_hud_pos(&app, &window).await;
    window
        .set_ignore_cursor_events(!hud_editing(&app))
        .map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    let _ = app.emit("board", alert.clone());
    if settings.voice_enabled && settings.callout_on("board") {
        let speak_settings = settings.clone();
        let speech_token = voice::token();
        tauri::async_runtime::spawn(async move {
            let _ = speak_bilingual_token(
                &speak_settings,
                &alert.voice_zh,
                &alert.voice_en,
                voice_fx::SpeakTone::Confirm,
                speech_token,
            );
        });
    }
    let hide_app = app.clone();
    let show_id = BOARD_SHOW.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(5600)).await;
        if hud_editing(&hide_app) || BOARD_SHOW.load(Ordering::SeqCst) != show_id {
            return;
        }
        if let Some(window) = hide_app.get_webview_window("board") {
            let _ = window.hide();
        }
    });
    Ok(())
}

pub async fn show_door(app: &AppHandle, alerts: Vec<DoorAlert>) -> Result<(), String> {
    if app.get_webview_window("door").is_none() {
        create_door(app)?;
    }
    let Some(window) = app.get_webview_window("door") else {
        return Err("err.window".into());
    };
    place_window_lower(&window, 760.0, 200.0)?;
    let _ = apply_saved_hud_pos(app, &window).await;
    window
        .set_ignore_cursor_events(!hud_editing(app))
        .map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    let _ = app.emit("door-alert", alerts);
    let hide_app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(3600)).await;
        if hud_editing(&hide_app) {
            return;
        }
        if let Some(window) = hide_app.get_webview_window("door") {
            let _ = window.hide();
        }
    });
    Ok(())
}

pub async fn apply_diet_window(app: &AppHandle, visible: bool) -> Result<(), String> {
    let state = app.state::<AppState>();
    let enabled = state.settings.lock().await.diet_alert_enabled;
    if app.get_webview_window("diet").is_none() {
        create_diet(app)?;
    }
    let Some(window) = app.get_webview_window("diet") else {
        return Err("err.window".into());
    };
    window
        .set_ignore_cursor_events(!hud_editing(app))
        .map_err(|e| e.to_string())?;
    let shown = window.is_visible().unwrap_or(false);
    if hud_editing(app) {
        if !shown {
            window.show().map_err(|e| e.to_string())?;
        }
    } else if enabled && visible {
        if !shown {
            place_window_left(&window, 420.0, 220.0)?;
            let _ = apply_saved_hud_pos(app, &window).await;
            window.show().map_err(|e| e.to_string())?;
        }
    } else if shown {
        window.hide().map_err(|e| e.to_string())?;
        let _ = app.emit("diet-state", Vec::<crate::diet::DietAlert>::new());
    }
    Ok(())
}

pub async fn apply_threat_window(app: &AppHandle, visible: bool) -> Result<(), String> {
    let state = app.state::<AppState>();
    let enabled = state.settings.lock().await.threat_alert_enabled;
    if app.get_webview_window("threat").is_none() {
        create_threat(app)?;
    }
    let Some(window) = app.get_webview_window("threat") else {
        return Err("err.window".into());
    };
    window
        .set_ignore_cursor_events(!hud_editing(app))
        .map_err(|e| e.to_string())?;
    let shown = window.is_visible().unwrap_or(false);
    if hud_editing(app) {
        if !shown {
            window.show().map_err(|e| e.to_string())?;
        }
    } else if enabled && visible {
        if !shown {
            place_window(&window, 780.0, 420.0, true)?;
            let _ = apply_saved_hud_pos(app, &window).await;
            window.show().map_err(|e| e.to_string())?;
        }
    } else if shown {
        window.hide().map_err(|e| e.to_string())?;
        let _ = app.emit("threat-state", Vec::<ThreatAlert>::new());
    }
    Ok(())
}

pub fn speak_bilingual(settings: &Settings, zh: &str, en: &str) -> Result<(), String> {
    speak_bilingual_tone(settings, zh, en, voice_fx::SpeakTone::Confirm)
}

pub fn speak_bilingual_tone(
    settings: &Settings,
    zh: &str,
    en: &str,
    tone: voice_fx::SpeakTone,
) -> Result<(), String> {
    speak_bilingual_token(settings, zh, en, tone, voice::token())
}

pub fn speak_bilingual_token(
    settings: &Settings,
    zh: &str,
    en: &str,
    tone: voice_fx::SpeakTone,
    token: u64,
) -> Result<(), String> {
    if !settings.voice_enabled {
        return Ok(());
    }
    let mode = settings.spoken_mode();
    if mode != "en" && !zh.trim().is_empty() {
        voice::speak_token(zh, &settings.arrival_voice_zh, &settings.voice_tune("zh"), tone, token)?;
    }
    if mode != "zh" && !en.trim().is_empty() {
        voice::speak_token(en, &settings.arrival_voice_en, &settings.voice_tune("en"), tone, token)?;
    }
    Ok(())
}

pub fn prefetch_bilingual(settings: &Settings, zh: &str, en: &str, tone: voice_fx::SpeakTone) {
    if !settings.voice_enabled {
        return;
    }
    let mode = settings.spoken_mode();
    if mode != "en" && !zh.trim().is_empty() {
        voice::prefetch(zh, &settings.arrival_voice_zh, &settings.voice_tune("zh"), tone);
    }
    if mode != "zh" && !en.trim().is_empty() {
        voice::prefetch(en, &settings.arrival_voice_en, &settings.voice_tune("en"), tone);
    }
}

#[tauri::command]
async fn list_voices() -> Vec<VoiceInfo> {
    voice::list_voices().await
}

#[tauri::command]
async fn speak_text(state: tauri::State<'_, AppState>, text: String) -> Result<(), String> {
    let settings = state.settings.lock().await.clone();
    let text = text.replace("**", "").replace("__", "").replace('`', "");
    let lang = if text.chars().any(|ch| ('\u{4e00}'..='\u{9fff}').contains(&ch)) {
        "zh"
    } else {
        "en"
    };
    let voice_id = if lang == "en" {
        settings.arrival_voice_en.clone()
    } else {
        settings.arrival_voice_zh.clone()
    };
    tauri::async_runtime::spawn_blocking(move || {
        voice::speak(
            &text,
            &voice_id,
            &settings.voice_tune(lang),
            voice_fx::SpeakTone::Chat,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn preview_voice(
    state: tauri::State<'_, AppState>,
    lang: String,
) -> Result<(), String> {
    let settings = state.settings.lock().await.clone();
    let (text, voice_id) = if lang == "en" {
        ("Arrived at Port Olisar.", settings.arrival_voice_en.clone())
    } else {
        ("已抵达奥丽莎港。", settings.arrival_voice_zh.clone())
    };
    tauri::async_runtime::spawn_blocking(move || {
        voice::speak(
            text,
            &voice_id,
            &settings.voice_tune(if lang == "en" { "en" } else { "zh" }),
            voice_fx::SpeakTone::Calm,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut settings = load();
    resolve_voice_defaults(&mut settings);
    let _ = save(&settings);
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .manage(AppState {
            settings: Mutex::new(settings),
            session: Mutex::new(None),
            snapshot: Mutex::new(Snapshot::default()),
            pending: Mutex::new(None),
            mock: Mutex::new(None),
            demo: AtomicBool::new(false),
            link: Mutex::new(None),
            chat: SyncMutex::new(Vec::new()),
            arrivals: SyncMutex::new(ArrivalTracker::default()),
            watch: SyncMutex::new(WatchState::default()),
            flight: SyncMutex::new(crate::flight::FlightLog::default()),
            thresholds: SyncMutex::new(crate::threshold::ThresholdWatch::default()),
            fuel: SyncMutex::new(crate::threshold::FuelHold::default()),
            diets: SyncMutex::new(crate::diet::DietWatch::default()),
            boards: SyncMutex::new(crate::board::BoardWatch::default()),
            want_link: AtomicBool::new(false),
            hud_layout: AtomicBool::new(false),
            chat_busy: AtomicBool::new(false),
        })
        .setup(|app| {
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_global_shortcut::Builder::new().build())?;
            create_overlay(app.handle())?;
            create_wheel(app.handle())?;
            hotkey_hook::install(app.handle().clone());
            let hotkey_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                sync_favorites_hotkey(&hotkey_handle).await;
            });
            let overlay_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                restore_overlay_geometry(&overlay_handle).await;
            });
            create_arrival(app.handle())?;
            create_threat(app.handle())?;
            create_board(app.handle())?;
            create_door(app.handle())?;
            create_diet(app.handle())?;
            let reconnect = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                reconnect_loop(reconnect).await;
            });
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let _ = apply_overlay(&handle).await;
            });
            let lan_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                lan::sync_server(lan_handle).await;
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if HUD_LABELS.contains(&window.label()) {
                if matches!(event, tauri::WindowEvent::Moved(_)) {
                    let handle = window.app_handle().clone();
                    let label = window.label().to_string();
                    if !HUD_SNAP_BUSY.load(Ordering::SeqCst) {
                        clamp_hud_window_to_monitor(&handle, &label);
                        schedule_hud_snap(handle.clone(), label.clone());
                    }
                    tauri::async_runtime::spawn(async move {
                        persist_hud_pos(&handle, &label).await;
                    });
                }
                if window.label() == "overlay"
                    && matches!(
                        event,
                        tauri::WindowEvent::Moved(_) | tauri::WindowEvent::Resized(_)
                    )
                {
                    let handle = window.app_handle().clone();
                    tauri::async_runtime::spawn(async move {
                        persist_overlay_geometry(&handle).await;
                    });
                }
                return;
            }
            if window.label() != "main" {
                return;
            }
            if matches!(
                event,
                tauri::WindowEvent::CloseRequested { .. } | tauri::WindowEvent::Destroyed
            ) {
                let handle = window.app_handle().clone();
                tauri::async_runtime::spawn(async move {
                    persist_overlay_geometry(&handle).await;
                });
                close_aux_windows(window.app_handle());
                if matches!(event, tauri::WindowEvent::Destroyed) {
                    window.app_handle().exit(0);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            connect_game,
            start_demo,
            disconnect_game,
            get_snapshot,
            trigger_action,
            confirm_pending_action,
            cancel_pending_action,
            ai_chat,
            clear_chat,
            set_overlay_visible,
            unlock_overlay,
            lock_overlay,
            hide_favorites_menu,
            preview_hud,
            start_hud_layout,
            reset_hud_layout,
            finish_hud_layout,
            hud_layout_state,
            list_ai_providers,
            list_ai_models,
            list_voices,
            preview_voice,
            speak_text,
            get_flight_log,
            export_flight_log,
            clear_flight_log,
            copy_clipboard
        ])
        .run(tauri::generate_context!())
        .expect("error while running SCT");
}
