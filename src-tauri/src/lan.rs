use crate::telemetry;
use axum::{
    extract::State,
    http::{HeaderMap, StatusCode},
    response::{Html, IntoResponse},
    routing::{get, post},
    Json, Router,
};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::{
    net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket},
};
use tauri::{AppHandle, Manager};
use tokio::sync::oneshot;
use tower_http::cors::{Any, CorsLayer};

const TABLET_HTML: &str = include_str!("../lan-ui/tablet.html");

static TOKENS: Mutex<Vec<String>> = Mutex::new(Vec::new());
static SERVER: Mutex<Option<oneshot::Sender<()>>> = Mutex::new(None);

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
}

async fn start_server(app: AppHandle, port: u16) -> Result<(), String> {
    let state = LanState { app };
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);
    let router = Router::new()
        .route("/", get(tablet_page))
        .route("/tablet", get(tablet_page))
        .route("/api/health", get(health))
        .route("/api/pair", post(pair))
        .route("/api/snapshot", get(snapshot))
        .route("/api/action", post(action))
        .layer(cors)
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
    let listener = listener.ok_or_else(|| format!("局域网端口 {port} 无法监听: {last_err}"))?;
    let (tx, rx) = oneshot::channel();
    *SERVER.lock() = Some(tx);
    tokio::spawn(async move {
        let _ = axum::serve(listener, router)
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

async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({ "ok": true, "name": "SCT" }))
}

async fn pair(State(state): State<LanState>, Json(body): Json<PairRequest>) -> impl IntoResponse {
    let pin = {
        let app_state = state.app.state::<crate::AppState>();
        let settings = app_state.settings.lock().await;
        settings.lan_pin.clone()
    };
    if body.pin.trim() != pin {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "error": "配对码不正确" })),
        )
            .into_response();
    }
    let token = uuid::Uuid::new_v4().to_string();
    TOKENS.lock().push(token.clone());
    Json(PairResponse { token }).into_response()
}

async fn snapshot(State(state): State<LanState>, headers: HeaderMap) -> impl IntoResponse {
    if !authorized(&headers) {
        return unauthorized();
    }
    let app_state = state.app.state::<crate::AppState>();
    let snapshot = app_state.snapshot.lock().await.clone();
    Json(snapshot).into_response()
}

async fn action(
    State(state): State<LanState>,
    headers: HeaderMap,
    Json(body): Json<ActionRequest>,
) -> impl IntoResponse {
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
        Json(serde_json::json!({ "error": "请先用配对码连接" })),
    )
        .into_response()
}
