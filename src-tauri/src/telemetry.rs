use crate::demo::{demo_actions, demo_frames, DEMO_PASSPHRASE};
use crate::location::arrival_from;
use crate::snapshot::{from_frame, ActionInfo, ContractInfo, Snapshot};
use crate::AppState;
use sc_telemetry_client::{stream, ConnectionStatus, GameTask, Passphrase};
use sc_telemetry_mock::MockServer;
use sc_telemetry_proto::v1::TriggerGameActionStatus;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

pub struct Session {
    pub task: GameTask,
    pub demo: bool,
}

pub async fn connect_game(app: AppHandle, endpoint: String, passphrase: String) -> Result<(), String> {
    stop_session(&app).await;
    start_session(app, endpoint, passphrase, false).await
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
    start_session(app, addr, DEMO_PASSPHRASE.into(), true).await
}

pub async fn disconnect(app: AppHandle) -> Result<(), String> {
    stop_session(&app).await;
    let state = app.state::<AppState>();
    state.arrivals.lock().reset();
    state.watch.lock().reset();
    let _ = crate::apply_threat_window(&app, false).await;
    *state.snapshot.lock().await = Snapshot {
        status: "disconnected".into(),
        ..Snapshot::default()
    };
    let _ = app.emit("telemetry", state.snapshot.lock().await.clone());
    Ok(())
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

        let link = receivers.channel.borrow().clone();
        *state.link.lock().await = link;

        let status = receivers.status.borrow().clone();
        let (status_text, last_error) = match status {
            ConnectionStatus::Disconnected { last_error } => ("disconnected".to_string(), last_error),
            ConnectionStatus::Connecting => ("connecting".to_string(), None),
            ConnectionStatus::Connected => ("connected".to_string(), None),
            ConnectionStatus::Unauthenticated => (
                "unauthenticated".to_string(),
                Some("口令错误。请从游戏 Options > Comms, FOIP, VR & Head Tracking 重新复制。".into()),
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

        let snapshot = if let Some(frame) = receivers.frames.borrow().as_ref() {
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

        *state.snapshot.lock().await = snapshot.clone();
        let _ = app.emit("telemetry", snapshot.clone());

        let settings = state.settings.lock().await.clone();
        if settings.arrival_alert_enabled {
            let alert = arrival_from(&snapshot.location_hops);
            let location_id = snapshot.location_id.clone();
            let arrived = state
                .arrivals
                .lock()
                .observe(Some(location_id.as_str()), alert);
            if let Some(alert) = arrived {
                let _ = crate::show_arrival(&app, alert).await;
            }
        }

        let (threat_edges, state_lines, active_threats) = {
            let mut watch = state.watch.lock();
            let threat_edges = watch.observe_threats(&snapshot);
            let state_lines = watch.observe_states(&snapshot);
            (threat_edges, state_lines, crate::watch::active_threats(&snapshot))
        };

        if settings.threat_alert_enabled {
            let _ = app.emit("threat-state", active_threats.clone());
            let _ = crate::apply_threat_window(&app, !active_threats.is_empty()).await;
            if settings.threat_voice_enabled && !threat_edges.is_empty() {
                let speak_settings = settings.clone();
                tauri::async_runtime::spawn_blocking(move || {
                    for alert in threat_edges {
                        let _ = crate::speak_bilingual_tone(
                            &speak_settings,
                            &alert.voice_zh,
                            &alert.voice_en,
                            crate::voice_fx::SpeakTone::Urgent,
                        );
                    }
                });
            }
        } else {
            let _ = crate::apply_threat_window(&app, false).await;
        }

        if settings.state_voice_enabled && !state_lines.is_empty() {
            let speak_settings = settings.clone();
            tauri::async_runtime::spawn_blocking(move || {
                for (zh, en) in state_lines {
                    let _ = crate::speak_bilingual(&speak_settings, &zh, &en);
                }
            });
        }

        if matches!(*receivers.status.borrow(), ConnectionStatus::Unauthenticated) {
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
        return Err("尚未连接到游戏。".into());
    }
    let link = state.link.lock().await.clone();
    let Some(link) = link else {
        return Err("游戏连接尚未就绪。".into());
    };

    let allowed = state
        .snapshot
        .lock()
        .await
        .actions
        .iter()
        .any(|a| a.action_name == action_name);
    if !allowed {
        return Err("该动作当前不可用。".into());
    }

    let status = sc_telemetry_client::trigger_game_action(&link, &action_name, hold_ms)
        .await
        .map_err(|e| e.to_string())?;
    Ok(status_label(status).into())
}

fn status_label(status: TriggerGameActionStatus) -> &'static str {
    match status {
        TriggerGameActionStatus::Ok => "已触发",
        TriggerGameActionStatus::UnknownAction => "未知动作",
        TriggerGameActionStatus::MapInactive => "当前情境不可用",
        TriggerGameActionStatus::RateLimited => "触发过快",
        TriggerGameActionStatus::Failed => "触发失败",
        TriggerGameActionStatus::HoldNotAllowed => "该动作不能按住",
        TriggerGameActionStatus::Filtered => "游戏暂时阻止了该动作",
        TriggerGameActionStatus::Unspecified => "未知结果",
    }
}
