use crate::telemetry;
use axum::{
    extract::{ConnectInfo, State},
    http::{header, HeaderMap, StatusCode},
    response::{Html, IntoResponse},
    routing::{get, post},
    Json, Router,
};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket},
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager};
use tokio::sync::oneshot;

const TABLET_HTML: &str = include_str!("../lan-ui/tablet.html");
const MAX_TOKENS: usize = 8;
const MAX_PIN_FAILS: u8 = 5;
const PIN_LOCK: Duration = Duration::from_secs(30);

static TOKENS: Mutex<Vec<String>> = Mutex::new(Vec::new());
static SERVER: Mutex<Option<oneshot::Sender<()>>> = Mutex::new(None);
static PIN_GATES: Mutex<Option<HashMap<IpAddr, PinGate>>> = Mutex::new(None);

#[derive(Clone, Copy)]
struct PinGate {
    fails: u8,
    locked_until: Option<Instant>,
}

#[derive(Clone)]
struct LanState {
    app: AppHandle,
}

#[derive(Deserialize)]
struct PairRequest {
    pin: String,
}

#[derive(Serialize)]
struct PairResponse {
    token: String,
}

#[derive(Deserialize)]
struct ActionRequest {
    action_name: String,
    hold_ms: Option<u32>,
}

pub fn generate_pin() -> String {
    let raw = uuid::Uuid::new_v4().as_u128() % 1_000_000;
    format!("{raw:06}")
}

pub fn lan_urls(port: u16) -> Vec<String> {
    let mut urls = vec![format!("http://127.0.0.1:{port}")];
    for ip in local_ipv4s() {
        let url = format!("http://{ip}:{port}");
        if !urls.contains(&url) {
            urls.push(url);
        }
    }
    urls
}

fn local_ipv4s() -> Vec<Ipv4Addr> {
    let mut ips = Vec::new();
    if let Ok(socket) = UdpSocket::bind("0.0.0.0:0") {
        if socket.connect("8.8.8.8:80").is_ok() {
            if let Ok(addr) = socket.local_addr() {
                if let IpAddr::V4(ip) = addr.ip() {
                    if !ip.is_loopback() {
                        ips.push(ip);
                    }
                }
            }
        }
    }
    ips
}

pub async fn sync_server(app: AppHandle) {
    let (enabled, port) = {
        let state = app.state::<crate::AppState>();
        let settings = state.settings.lock().await;
        (settings.lan_enabled, settings.lan_port)
    };
    stop_server();
    if enabled {
        if let Err(err) = start_server(app, port).await {
            eprintln!("LAN server failed: {err}");
        }
    }
}

fn stop_server() {
    if let Some(stop) = SERVER.lock().take() {
        let _ = stop.send(());
    }
    TOKENS.lock().clear();
    *PIN_GATES.lock() = None;
}

async fn start_server(app: AppHandle, port: u16) -> Result<(), String> {
    let state = LanState { app };
    let router = Router::new()
        .route("/", get(tablet_page))
        .route("/tablet", get(tablet_page))
        .route("/api/health", get(health))
        .route("/api/version", get(version))
        .route("/api/pair", post(pair))
        .route("/api/snapshot", get(snapshot))
        .route("/api/action", post(action))
        .with_state(state);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    let mut listener = None;
    let mut last_err = String::new();
    for _ in 0..8 {
        match tokio::net::TcpListener::bind(addr).await {
            Ok(bound) => {
                listener = Some(bound);
                break;
            }
            Err(err) => {
                last_err = err.to_string();
                tokio::time::sleep(std::time::Duration::from_millis(250)).await;
            }
        }
    }
    let listener = listener.ok_or_else(|| format!("err.lanBind|{port}|{last_err}"))?;
    let (tx, rx) = oneshot::channel();
    *SERVER.lock() = Some(tx);
    tokio::spawn(async move {
        let _ = axum::serve(listener, router.into_make_service_with_connect_info::<SocketAddr>())
            .with_graceful_shutdown(async move {
                let _ = rx.await;
            })
            .await;
    });
    Ok(())
}

async fn tablet_page() -> Html<&'static str> {
    Html(TABLET_HTML)
}

async fn health(State(state): State<LanState>, headers: HeaderMap) -> impl IntoResponse {
    if !origin_allowed(&headers) {
        return foreign_origin();
    }
    let theme = {
        let app_state = state.app.state::<crate::AppState>();
        let settings = app_state.settings.lock().await;
        settings.ui_theme.clone()
    };
    Json(serde_json::json!({ "ok": true, "name": "SCT", "ui_theme": theme })).into_response()
}

async fn version(headers: HeaderMap) -> impl IntoResponse {
    if !origin_allowed(&headers) {
        return foreign_origin();
    }
    Json(serde_json::json!({ "name": "SCT", "version": env!("CARGO_PKG_VERSION") })).into_response()
}

fn pin_gates() -> parking_lot::MutexGuard<'static, Option<HashMap<IpAddr, PinGate>>> {
    PIN_GATES.lock()
}

fn pin_locked(ip: IpAddr) -> bool {
    let mut gates = pin_gates();
    let map = gates.get_or_insert_with(HashMap::new);
    let Some(gate) = map.get_mut(&ip) else {
        return false;
    };
    match gate.locked_until {
        Some(deadline) if Instant::now() < deadline => true,
        Some(_) => {
            gate.locked_until = None;
            gate.fails = 0;
            false
        }
        None => false,
    }
}

fn note_pin_failure(ip: IpAddr) {
    let mut gates = pin_gates();
    let map = gates.get_or_insert_with(HashMap::new);
    let gate = map.entry(ip).or_insert(PinGate {
        fails: 0,
        locked_until: None,
    });
    gate.fails = gate.fails.saturating_add(1);
    if gate.fails >= MAX_PIN_FAILS {
        gate.locked_until = Some(Instant::now() + PIN_LOCK);
        gate.fails = 0;
    }
}

fn clear_pin_failures(ip: IpAddr) {
    let mut gates = pin_gates();
    if let Some(map) = gates.as_mut() {
        map.remove(&ip);
    }
}

fn origin_allowed(headers: &HeaderMap) -> bool {
    let Some(origin) = headers.get(header::ORIGIN).and_then(|value| value.to_str().ok()) else {
        return true;
    };
    let Some(host) = headers.get(header::HOST).and_then(|value| value.to_str().ok()) else {
        return false;
    };
    origin == format!("http://{host}") || origin == format!("https://{host}")
}

fn foreign_origin() -> axum::response::Response {
    (
        StatusCode::FORBIDDEN,
        Json(serde_json::json!({ "error": "err.lanAuth" })),
    )
        .into_response()
}

async fn pair(
    State(state): State<LanState>,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    Json(body): Json<PairRequest>,
) -> impl IntoResponse {
    if !origin_allowed(&headers) {
        return foreign_origin();
    }
    let ip = addr.ip();
    if pin_locked(ip) {
        return (
            StatusCode::TOO_MANY_REQUESTS,
            Json(serde_json::json!({ "error": "err.lanLocked" })),
        )
            .into_response();
    }
    let pin = {
        let app_state = state.app.state::<crate::AppState>();
        let settings = app_state.settings.lock().await;
        settings.lan_pin.clone()
    };
    if body.pin.trim() != pin {
        note_pin_failure(ip);
        let error = if pin_locked(ip) { "err.lanLocked" } else { "err.lanPin" };
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "error": error })),
        )
            .into_response();
    }
    clear_pin_failures(ip);
    let token = uuid::Uuid::new_v4().to_string();
    let mut tokens = TOKENS.lock();
    tokens.push(token.clone());
    if tokens.len() > MAX_TOKENS {
        let extra = tokens.len() - MAX_TOKENS;
        tokens.drain(0..extra);
    }
    Json(PairResponse { token }).into_response()
}

async fn snapshot(State(state): State<LanState>, headers: HeaderMap) -> impl IntoResponse {
    if !origin_allowed(&headers) {
        return foreign_origin();
    }
    if !authorized(&headers) {
        return unauthorized();
    }
    let app_state = state.app.state::<crate::AppState>();
    let snapshot = app_state.snapshot.lock().await.clone();
    let theme = app_state.settings.lock().await.ui_theme.clone();
    let mut value = serde_json::to_value(snapshot).unwrap_or_else(|_| serde_json::json!({}));
    if let Some(object) = value.as_object_mut() {
        object.insert("ui_theme".into(), serde_json::Value::String(theme));
    }
    Json(value).into_response()
}

async fn action(
    State(state): State<LanState>,
    headers: HeaderMap,
    Json(body): Json<ActionRequest>,
) -> impl IntoResponse {
    if !origin_allowed(&headers) {
        return foreign_origin();
    }
    if !authorized(&headers) {
        return unauthorized();
    }
    match telemetry::trigger_action(&state.app, body.action_name, body.hold_ms).await {
        Ok(result) => Json(serde_json::json!({ "result": result })).into_response(),
        Err(err) => (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "error": err })),
        )
            .into_response(),
    }
}

fn authorized(headers: &HeaderMap) -> bool {
    let Some(value) = headers.get("authorization").and_then(|item| item.to_str().ok()) else {
        return false;
    };
    let token = value.trim().trim_start_matches("Bearer ").trim();
    TOKENS.lock().iter().any(|item| item == token)
}

fn unauthorized() -> axum::response::Response {
    (
        StatusCode::UNAUTHORIZED,
        Json(serde_json::json!({ "error": "err.lanAuth" })),
    )
        .into_response()
}
