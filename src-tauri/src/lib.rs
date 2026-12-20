mod ai;
mod ai_catalog;
mod demo;
mod location;
mod settings;
mod snapshot;
mod neural_tts;
mod telemetry;
mod voice;
mod voice_fx;
mod watch;
mod lan;

use crate::ai::{ChatMessage, ChatResult, PendingAction};
use crate::location::{ArrivalAlert, ArrivalTracker};
use crate::settings::{apply_patch, load, resolve_voice_defaults, save, Settings, SettingsPatch, SettingsView};
use crate::voice::VoiceInfo;
use crate::snapshot::Snapshot;
use crate::telemetry::Session;
use crate::watch::{ThreatAlert, WatchState};
use parking_lot::Mutex as SyncMutex;
use sc_telemetry_client::Link;
use sc_telemetry_mock::MockServer;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, PhysicalPosition, Position, Size,
    WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tokio::sync::Mutex;

static OVERLAY_READY: AtomicBool = AtomicBool::new(false);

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
    apply_patch(&mut settings, patch);
    resolve_voice_defaults(&mut settings);
    if !settings.overlay_locked {
        if let Some(window) = app.get_webview_window("overlay") {
            if let Ok((x, y, width, height)) = read_overlay_geometry(&window) {
                settings.overlay_x = x;
                settings.overlay_y = y;
                settings.overlay_width = width;
                settings.overlay_height = height;
            }
        }
    }
    save(&settings)?;
    let view = settings.redacted();
    drop(settings);
    lan::sync_server(app.clone()).await;
    apply_overlay(&app).await?;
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
        return Err("请先填写游戏遥测口令。".into());
    }
    let endpoint = settings.endpoint.clone();
    let passphrase = settings.passphrase.clone();
    drop(settings);
    telemetry::connect_game(app, endpoint, passphrase).await
}

#[tauri::command]
async fn start_demo(app: AppHandle) -> Result<(), String> {
    telemetry::start_demo(app).await
}

#[tauri::command]
async fn disconnect_game(app: AppHandle) -> Result<(), String> {
    telemetry::disconnect(app).await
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
        return Err("当前没有待确认的动作。".into());
    };
    telemetry::trigger_action(&app, pending.action_name, pending.hold_ms).await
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
    let settings = state.settings.lock().await.clone();
    let snapshot = state.snapshot.lock().await.clone();
    let history = state.chat.lock().clone();
    let result = ai::chat(&settings, &snapshot, history, text.clone()).await?;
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
        return Err("无法创建覆盖层窗口。".into());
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

fn persist_overlay_geometry(app: &AppHandle) {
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
    let mut settings = state.settings.blocking_lock();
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

fn restore_overlay_geometry(app: &AppHandle) {
    let state = app.state::<AppState>();
    let settings = state.settings.blocking_lock();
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
    for label in ["overlay", "arrival", "threat"] {
        if let Some(window) = app.get_webview_window(label) {
            let _ = window.destroy();
        }
    }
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

#[tauri::command]
async fn unlock_overlay(app: AppHandle) -> Result<SettingsView, String> {
    {
        let state = app.state::<AppState>();
        let mut settings = state.settings.lock().await;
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
    if let Some(window) = app.get_webview_window("overlay") {
        let (x, y, width, height) = read_overlay_geometry(&window)?;
        let state = app.state::<AppState>();
        let mut settings = state.settings.lock().await;
        settings.overlay_x = x;
        settings.overlay_y = y;
        settings.overlay_width = width;
        settings.overlay_height = height;
        settings.overlay_locked = true;
        settings.overlay_click_through = true;
        save(&settings)?;
    } else {
        let state = app.state::<AppState>();
        let mut settings = state.settings.lock().await;
        settings.overlay_locked = true;
        settings.overlay_click_through = true;
        save(&settings)?;
    }
    apply_overlay(&app).await?;
    Ok(app.state::<AppState>().settings.lock().await.redacted())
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

fn create_threat(app: &AppHandle) -> Result<(), String> {
    let window = WebviewWindowBuilder::new(app, "threat", WebviewUrl::App("threat.html".into()))
        .title("SCT Threat")
        .inner_size(760.0, 220.0)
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

pub async fn show_arrival(app: &AppHandle, mut alert: ArrivalAlert) -> Result<(), String> {
    let state = app.state::<AppState>();
    let settings = state.settings.lock().await.clone();
    if !settings.arrival_voice_enabled {
        alert.voice.clear();
    }
    if app.get_webview_window("arrival").is_none() {
        create_arrival(app)?;
    }
    let Some(window) = app.get_webview_window("arrival") else {
        return Err("无法创建到地提醒窗口。".into());
    };
    place_window(
        &window,
        settings.arrival_panel_width as f64,
        settings.arrival_panel_height as f64,
        false,
    )?;
    window
        .set_ignore_cursor_events(true)
        .map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    let _ = app.emit("arrival", alert.clone());
    if settings.arrival_voice_enabled {
        let speak_settings = settings.clone();
        let speak_alert = alert.clone();
        tauri::async_runtime::spawn(async move {
            let _ = speak_bilingual_tone(
                &speak_settings,
                &speak_alert.voice_zh,
                &speak_alert.voice_en,
                voice_fx::SpeakTone::Calm,
            );
        });
    }
    let hide_app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(5600)).await;
        if let Some(window) = hide_app.get_webview_window("arrival") {
            let _ = window.hide();
        }
    });
    Ok(())
}

pub async fn apply_threat_window(app: &AppHandle, visible: bool) -> Result<(), String> {
    let state = app.state::<AppState>();
    let enabled = state.settings.lock().await.threat_alert_enabled;
    if app.get_webview_window("threat").is_none() {
        create_threat(app)?;
    }
    let Some(window) = app.get_webview_window("threat") else {
        return Err("无法创建威胁提醒窗口。".into());
    };
    window
        .set_ignore_cursor_events(true)
        .map_err(|e| e.to_string())?;
    let shown = window.is_visible().unwrap_or(false);
    if enabled && visible {
        if !shown {
            place_window(&window, 760.0, 220.0, true)?;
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
    let mode = settings.arrival_voice_mode.as_str();
    if mode != "en" && !zh.trim().is_empty() {
        voice::speak(zh, &settings.arrival_voice_zh, &settings.voice_tune("zh"), tone)?;
    }
    if mode != "zh" && !en.trim().is_empty() {
        voice::speak(en, &settings.arrival_voice_en, &settings.voice_tune("en"), tone)?;
    }
    Ok(())
}

#[tauri::command]
async fn list_voices() -> Vec<VoiceInfo> {
    voice::list_voices().await
}

#[tauri::command]
async fn speak_text(state: tauri::State<'_, AppState>, text: String) -> Result<(), String> {
    let settings = state.settings.lock().await.clone();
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
        })
        .setup(|app| {
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            create_overlay(app.handle())?;
            restore_overlay_geometry(app.handle());
            create_arrival(app.handle())?;
            create_threat(app.handle())?;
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
            if window.label() == "overlay" {
                if matches!(
                    event,
                    tauri::WindowEvent::Moved(_) | tauri::WindowEvent::Resized(_)
                ) {
                    persist_overlay_geometry(window.app_handle());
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
                persist_overlay_geometry(window.app_handle());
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
            list_ai_providers,
            list_ai_models,
            list_voices,
            preview_voice,
            speak_text
        ])
        .run(tauri::generate_context!())
        .expect("error while running SCT");
}
