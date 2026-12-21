use crate::demo::{demo_actions, demo_frames, DEMO_PASSPHRASE};
use crate::location::arrival_from;
use crate::snapshot::{from_frame, ActionInfo, ContractInfo, Snapshot};
use crate::AppState;
use sc_telemetry_client::{stream, ConnectionStatus, GameTask, Passphrase};
use sc_telemetry_mock::MockServer;
use sc_telemetry_proto::v1::TriggerGameActionStatus;
use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex as StdMutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

pub struct Session {
    pub task: GameTask,
    pub demo: bool,
}

struct PendingSpeech {
    zh: String,
    en: String,
    tone: crate::voice_fx::SpeakTone,
    settings: crate::settings::Settings,
    token: u64,
    priority: u8,
    state_id: Option<String>,
    state_value: Option<String>,
    queued_at: Instant,
}

static SPEECH_QUEUE: StdMutex<VecDeque<PendingSpeech>> = StdMutex::new(VecDeque::new());
static SPEECH_WORKER: AtomicBool = AtomicBool::new(false);

fn queue_speech(
    app: &AppHandle,
    settings: &crate::settings::Settings,
    zh: String,
    en: String,
    tone: crate::voice_fx::SpeakTone,
    priority: u8,
    state: Option<(String, String)>,
) {
    let prefetch_settings = settings.clone();
    let prefetch_zh = zh.clone();
    let prefetch_en = en.clone();
    tauri::async_runtime::spawn_blocking(move || {
        crate::prefetch_bilingual(&prefetch_settings, &prefetch_zh, &prefetch_en, tone);
    });
    let mut queue = SPEECH_QUEUE.lock().unwrap_or_else(|err| err.into_inner());
    if let Some((id, _)) = &state {
        queue.retain(|item| item.state_id.as_deref() != Some(id.as_str()));
        let state_count = queue.iter().filter(|item| item.state_id.is_some()).count();
        if state_count >= 2 {
            if let Some(index) = queue.iter().position(|item| item.state_id.is_some()) {
                queue.remove(index);
            }
        }
    }
    queue.push_back(PendingSpeech {
        zh,
        en,
        tone,
        settings: settings.clone(),
        token: crate::voice::token(),
        priority,
        state_id: state.as_ref().map(|item| item.0.clone()),
        state_value: state.map(|item| item.1),
        queued_at: Instant::now(),
    });
    drop(queue);
    if SPEECH_WORKER
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_ok()
    {
        let handle = app.clone();
        tauri::async_runtime::spawn_blocking(move || speech_worker(handle));
    }
}

fn speech_worker(app: AppHandle) {
    loop {
        let next = {
            let mut queue = SPEECH_QUEUE.lock().unwrap_or_else(|err| err.into_inner());
            if queue.is_empty() {
                SPEECH_WORKER.store(false, Ordering::SeqCst);
                drop(queue);
                let still_waiting = !SPEECH_QUEUE
                    .lock()
                    .unwrap_or_else(|err| err.into_inner())
                    .is_empty();
                if still_waiting
                    && SPEECH_WORKER
                        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                        .is_ok()
                {
                    continue;
                }
                return;
            }
            let index = queue
                .iter()
                .enumerate()
                .min_by_key(|(_, item)| (item.priority, item.queued_at))
                .map(|(index, _)| index)
                .unwrap_or(0);
            queue.remove(index)
        };
        let Some(item) = next else {
            continue;
        };
        if crate::voice::token() != item.token {
            continue;
        }
        if let (Some(id), Some(value)) = (&item.state_id, &item.state_value) {
            if item.queued_at.elapsed() > Duration::from_secs(4) {
                continue;
            }
            let snapshot = tauri::async_runtime::block_on(async {
                app.state::<AppState>().snapshot.lock().await.clone()
            });
            let current = snapshot
                .by_id
                .get(id)
                .map(|reading| reading.text.clone())
                .unwrap_or_default();
            if current != *value {
                continue;
            }
        }
        let _ = crate::speak_bilingual_token(&item.settings, &item.zh, &item.en, item.tone, item.token);
    }
}

pub async fn connect_game(app: AppHandle, endpoint: String, passphrase: String) -> Result<(), String> {
    stop_session(&app).await;
    start_session(app.clone(), endpoint, passphrase, false).await?;
    restore_hud_layout_samples(&app);
    Ok(())
}

pub async fn start_demo(app: AppHandle) -> Result<(), String> {
    stop_session(&app).await;
    let mock = MockServer::builder()
        .frames(demo_frames(1200))
        .interval(Duration::from_millis(50))
        .passphrase(DEMO_PASSPHRASE)
        .actions(demo_actions())
        .start()
        .await;
    let addr = mock.addr().to_string();
    {
        let state = app.state::<AppState>();
        *state.mock.lock().await = Some(mock);
        state.demo.store(true, std::sync::atomic::Ordering::SeqCst);
    }
    start_session(app.clone(), addr, DEMO_PASSPHRASE.into(), true).await?;
    restore_hud_layout_samples(&app);
    Ok(())
}

pub async fn disconnect(app: AppHandle) -> Result<(), String> {
    stop_session(&app).await;
    crate::voice::halt();
    let state = app.state::<AppState>();
    state.arrivals.lock().reset();
    state.watch.lock().reset();
    state.thresholds.lock().reset();
    state.diets.lock().reset();
    state.fuel.lock().reset();
    state.boards.lock().reset();
    let _ = crate::apply_threat_window(&app, false).await;
    let _ = crate::apply_diet_window(&app, false).await;
    *state.snapshot.lock().await = Snapshot {
        status: "disconnected".into(),
        ..Snapshot::default()
    };
    let _ = app.emit("telemetry", state.snapshot.lock().await.clone());
    restore_hud_layout_samples(&app);
    Ok(())
}

fn restore_hud_layout_samples(app: &AppHandle) {
    if crate::hud_editing(app) {
        crate::emit_hud_layout_samples(app);
    }
}

async fn start_session(
    app: AppHandle,
    endpoint: String,
    passphrase: String,
    demo: bool,
) -> Result<(), String> {
    {
        let state = app.state::<AppState>();
        state.arrivals.lock().reset();
        state.watch.lock().reset();
        state.boards.lock().reset();
        state.flight.lock().reset();
        state.thresholds.lock().reset();
        state.diets.lock().reset();
        state.fuel.lock().reset();
    }
    let parsed = Passphrase::parse(&passphrase).map_err(|e| e.to_string())?;
    let (senders, receivers) = stream::channels();
    let task = stream::spawn(
        stream::Dial {
            addr: endpoint,
            passphrase: parsed,
            after_rejection: false,
            fast_until: None,
        },
        senders,
    );

    {
        let state = app.state::<AppState>();
        *state.session.lock().await = Some(Session { task, demo });
        state.demo.store(demo, std::sync::atomic::Ordering::SeqCst);
    }

    let pump_app = app.clone();
    tauri::async_runtime::spawn(async move {
        pump(pump_app, receivers).await;
    });
    Ok(())
}

async fn release_failed_session(app: &AppHandle) {
    let state = app.state::<AppState>();
    let _ = state.session.lock().await.take();
    *state.link.lock().await = None;
}

async fn stop_session(app: &AppHandle) {
    let state = app.state::<AppState>();
    if let Some(session) = state.session.lock().await.take() {
        session.task.abort();
    }
    *state.link.lock().await = None;
    if let Some(mock) = state.mock.lock().await.take() {
        mock.shutdown().await;
    }
    state.demo.store(false, std::sync::atomic::Ordering::SeqCst);
}

async fn pump(app: AppHandle, receivers: stream::Receivers) {
    let mut ticker = tokio::time::interval(Duration::from_millis(100));
    loop {
        ticker.tick().await;
        let state = app.state::<AppState>();
        if state.session.lock().await.is_none() {
            break;
        }
        let speech_token = crate::voice::token();

        let link = receivers.channel.borrow().clone();
        *state.link.lock().await = link;

        let status = receivers.status.borrow().clone();
        let previous_error = state.snapshot.lock().await.last_error.clone();
        let (status_text, last_error) = match status {
            ConnectionStatus::Disconnected { last_error } => ("disconnected".to_string(), last_error),
            ConnectionStatus::Connecting => ("connecting".to_string(), previous_error),
            ConnectionStatus::Connected => ("connected".to_string(), None),
            ConnectionStatus::Unauthenticated => (
                "unauthenticated".to_string(),
                Some("err.passphrase".into()),
            ),
            ConnectionStatus::Stale => ("stale".to_string(), None),
        };

        let demo = state.demo.load(std::sync::atomic::Ordering::SeqCst);
        let actions = receivers
            .actions
            .borrow()
            .as_ref()
            .map(|list| {
                list.iter()
                    .map(|a| ActionInfo {
                        action_name: a.action_name.clone(),
                        category: a.category.clone(),
                        holdable: a.holdable,
                    })
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();

        let contract = receivers.contract.borrow().current().and_then(|c| {
            c.details.as_ref().map(|d| ContractInfo {
                title: d.title.clone(),
                giver_name: d.giver_name.clone(),
                objective: d
                    .current_objective
                    .as_ref()
                    .map(|o| o.text.clone())
                    .unwrap_or_else(|| "—".into()),
                completed: d.objectives_completed,
                total: d.objectives_total,
            })
        });

        let dead = matches!(
            receivers.life.borrow().last,
            Some(sc_telemetry_client::LifeEvent::Died)
        );

        let mut snapshot = if let Some(frame) = receivers.frames.borrow().as_ref() {
            from_frame(frame, &status_text, last_error, demo, dead, contract, actions)
        } else {
            Snapshot {
                status: status_text,
                last_error,
                demo,
                actions,
                contract,
                dead,
                ..Snapshot::default()
            }
        };
        state.fuel.lock().apply(&mut snapshot);

        *state.snapshot.lock().await = snapshot.clone();
        let _ = app.emit("telemetry", snapshot.clone());

        let settings = state.settings.lock().await.clone();
        let arrival_voice_on = settings.voice_enabled
            && crate::location::arrival_kinds()
                .iter()
                .any(|kind| settings.callout_on(&format!("arrival.{kind}")));
        if settings.arrival_alert_enabled || arrival_voice_on {
            let alert = arrival_from(&snapshot.location_hops).filter(|item| {
                (settings.arrival_alert_enabled && settings.arrival_kind_enabled(&item.kind))
                    || (settings.voice_enabled && settings.callout_on(&format!("arrival.{}", item.kind)))
            });
            let arrived = state
                .arrivals
                .lock()
                .observe(&snapshot.location_hops, alert);
            if let Some(alert) = arrived {
                let show_popup = settings.arrival_alert_enabled && settings.arrival_kind_enabled(&alert.kind);
                let speak = settings.voice_enabled && settings.callout_on(&format!("arrival.{}", alert.kind));
                if speak && state.session.lock().await.is_some() {
                    queue_speech(
                        &app,
                        &settings,
                        alert.voice_zh.clone(),
                        alert.voice_en.clone(),
                        crate::voice_fx::SpeakTone::Calm,
                        1,
                        None,
                    );
                }
                if show_popup && !crate::hud_editing(&app) {
                    let popup_app = app.clone();
                    let popup_alert = alert.clone();
                    tauri::async_runtime::spawn(async move {
                        let _ = crate::show_arrival(&popup_app, popup_alert, false).await;
                    });
                }
            }
        }

        let boarded = state.boards.lock().observe(&snapshot);
        if let Some(alert) = boarded {
            if settings.board_alert_enabled && !crate::hud_editing(&app) {
                let _ = crate::show_board(&app, alert).await;
            } else if settings.voice_enabled
                && settings.callout_on("board")
                && state.session.lock().await.is_some()
            {
                let speak_settings = settings.clone();
                let speech_token = crate::voice::token();
                tauri::async_runtime::spawn(async move {
                    let _ = crate::speak_bilingual_token(
                        &speak_settings,
                        &alert.voice_zh,
                        &alert.voice_en,
                        crate::voice_fx::SpeakTone::Confirm,
                        speech_token,
                    );
                });
            }
        }

        let (_threat_edges, state_lines, active_threats, door_alerts, threat_voice) = {
            let mut watch = state.watch.lock();
            let threat_edges = watch.observe_threats(&snapshot);
            let state_lines = watch.observe_states(&snapshot, |id| {
                settings.callout_on(&format!("state.{id}"))
            });
            let door_alerts = watch.observe_doors(&snapshot);
            let threat_voice = watch.take_threat_voice(&snapshot);
            let active_threats = watch.visible_threats(&snapshot);
            (threat_edges, state_lines, active_threats, door_alerts, threat_voice)
        };
        let editing_hud = crate::hud_editing(&app);
        if !editing_hud && settings.door_alert_enabled && !door_alerts.is_empty() {
            let _ = crate::show_door(&app, door_alerts).await;
        }

        if editing_hud {
            // Layout samples stay on screen until the player saves HUD positions.
        } else if settings.threat_alert_enabled {
            let _ = app.emit("threat-state", active_threats.clone());
            let _ = crate::apply_threat_window(&app, !active_threats.is_empty()).await;
        } else {
            let _ = crate::apply_threat_window(&app, false).await;
        }

        let threat_voice: Vec<_> = threat_voice
            .into_iter()
            .filter(|alert| settings.callout_on(&threat_callout_id(alert)))
            .collect();
        if settings.voice_enabled
            && !threat_voice.is_empty()
            && state.session.lock().await.is_some()
            && crate::voice::token() == speech_token
        {
            let speak_settings = settings.clone();
            for alert in threat_voice {
                queue_speech(
                    &app,
                    &speak_settings,
                    alert.voice_zh,
                    alert.voice_en,
                    crate::voice_fx::SpeakTone::Urgent,
                    0,
                    None,
                );
            }
        }

        state.flight.lock().observe(&snapshot);
        let threshold_alerts = state.thresholds.lock().observe(&snapshot, &settings);
        if settings.threshold_alert_enabled && !threshold_alerts.is_empty() {
            let _ = app.emit("threshold", threshold_alerts.clone());
        }
        if settings.voice_enabled
            && !threshold_alerts.is_empty()
            && state.session.lock().await.is_some()
            && crate::voice::token() == speech_token
        {
            let speak_settings = settings.clone();
            let spoken: Vec<_> = threshold_alerts
                .iter()
                .filter(|alert| settings.callout_on(&format!("threshold.{}", alert.id)))
                .cloned()
                .collect();
            if !spoken.is_empty() {
                tauri::async_runtime::spawn_blocking(move || {
                    for alert in spoken {
                        let _ = crate::speak_bilingual_token(
                            &speak_settings,
                            &alert.zh,
                            &alert.en,
                            crate::voice_fx::SpeakTone::Urgent,
                            speech_token,
                        );
                    }
                });
            }
        }

        let (diet_alerts, diet_voice) = state.diets.lock().observe(&snapshot, &settings);
        if crate::hud_editing(&app) {
            // Keep the diet layout sample while HUD positions are being adjusted.
        } else if settings.diet_alert_enabled {
            let _ = app.emit("diet-state", diet_alerts.clone());
            let _ = crate::apply_diet_window(&app, !diet_alerts.is_empty()).await;
        } else {
            let _ = crate::apply_diet_window(&app, false).await;
        }
        let diet_voice: Vec<_> = diet_voice
            .into_iter()
            .filter(|alert| settings.callout_on(&format!("diet.{}", alert.id)))
            .collect();
        if settings.voice_enabled
            && !diet_voice.is_empty()
            && state.session.lock().await.is_some()
            && crate::voice::token() == speech_token
        {
            let speak_settings = settings.clone();
            tauri::async_runtime::spawn_blocking(move || {
                for alert in diet_voice {
                    let tone = if alert.level == "notice" {
                        crate::voice_fx::SpeakTone::Confirm
                    } else {
                        crate::voice_fx::SpeakTone::Urgent
                    };
                    let _ = crate::speak_bilingual_token(
                        &speak_settings,
                        &alert.voice_zh,
                        &alert.voice_en,
                        tone,
                        speech_token,
                    );
                }
            });
        }

        if settings.voice_enabled
            && !state_lines.is_empty()
            && state.session.lock().await.is_some()
            && crate::voice::token() == speech_token
        {
            for line in state_lines {
                queue_speech(
                    &app,
                    &settings,
                    line.zh,
                    line.en,
                    crate::voice_fx::SpeakTone::Confirm,
                    2,
                    Some((line.id, line.value)),
                );
            }
        }

        if matches!(*receivers.status.borrow(), ConnectionStatus::Unauthenticated) {
            release_failed_session(&app).await;
            break;
        }
        let _ = receivers.frames.has_changed();
    }
}

pub async fn trigger_action(
    app: &AppHandle,
    action_name: String,
    hold_ms: Option<u32>,
) -> Result<String, String> {
    let state = app.state::<AppState>();
    if state.session.lock().await.is_none() {
        return Err("err.notConnected".into());
    }
    let link = state.link.lock().await.clone();
    let Some(link) = link else {
        return Err("err.linkPending".into());
    };

    let allowed = state
        .snapshot
        .lock()
        .await
        .actions
        .iter()
        .any(|a| a.action_name == action_name);
    if !allowed {
        return Err("err.actionUnavailable".into());
    }

    let status = sc_telemetry_client::trigger_game_action(&link, &action_name, hold_ms)
        .await
        .map_err(|e| e.to_string())?;
    Ok(status_label(status).into())
}

fn threat_callout_id(alert: &crate::watch::ThreatAlert) -> String {
    if alert.id == "ann_radr" && alert.level != "major" {
        "threat.ann_radr.minor".into()
    } else {
        format!("threat.{}", alert.id)
    }
}

fn status_label(status: TriggerGameActionStatus) -> &'static str {
    match status {
        TriggerGameActionStatus::Ok => "action.ok",
        TriggerGameActionStatus::UnknownAction => "action.unknown",
        TriggerGameActionStatus::MapInactive => "action.inactive",
        TriggerGameActionStatus::RateLimited => "action.rate",
        TriggerGameActionStatus::Failed => "action.failed",
        TriggerGameActionStatus::HoldNotAllowed => "action.holdDenied",
        TriggerGameActionStatus::Filtered => "action.filtered",
        TriggerGameActionStatus::Unspecified => "action.unspecified",
    }
}
