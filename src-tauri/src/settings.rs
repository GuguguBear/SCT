use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub endpoint: String,
    pub passphrase: String,
    pub ai_mode: AiMode,
    pub local_base_url: String,
    pub local_model: String,
    pub cloud_provider: String,
    pub cloud_base_url: String,
    pub cloud_api_key: String,
    pub cloud_model: String,
    pub share_telemetry_with_cloud: bool,
    pub voice_enabled: bool,
    pub speak_replies: bool,
    pub overlay_enabled: bool,
    pub overlay_click_through: bool,
    pub overlay_locked: bool,
    pub overlay_x: i32,
    pub overlay_y: i32,
    pub overlay_width: u32,
    pub overlay_height: u32,
    pub arrival_alert_enabled: bool,
    pub arrival_voice_enabled: bool,
    pub arrival_voice_mode: String,
    pub arrival_voice_zh: String,
    pub arrival_voice_en: String,
    pub arrival_voice_rate: f32,
    pub arrival_voice_volume: f32,
    pub voice_profile: String,
    pub voice_fx: f32,
    #[serde(default)]
    pub voice_pitch: f32,
    #[serde(default = "default_style")]
    pub voice_style: String,
    #[serde(default)]
    pub voice_blend_zh: String,
    #[serde(default)]
    pub voice_blend_en: String,
    #[serde(default)]
    pub voice_blend: f32,
    #[serde(default = "default_one")]
    pub voice_chorus: f32,
    #[serde(default = "default_one")]
    pub voice_metal: f32,
    #[serde(default = "default_one")]
    pub voice_cabin: f32,
    #[serde(default = "default_bright")]
    pub voice_bright: f32,
    pub arrival_panel_width: u32,
    pub arrival_panel_height: u32,
    pub threat_alert_enabled: bool,
    pub threat_voice_enabled: bool,
    pub state_voice_enabled: bool,
    #[serde(default = "default_true")]
    pub auto_update_enabled: bool,
    #[serde(default = "default_true")]
    pub lan_enabled: bool,
    #[serde(default = "default_lan_port")]
    pub lan_port: u16,
    #[serde(default)]
    pub lan_pin: String,
    #[serde(default = "default_ui_language")]
    pub ui_language: String,
}

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum AiMode {
    #[default]
    Local,
    Cloud,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            endpoint: "127.0.0.1:2942".into(),
            passphrase: String::new(),
            ai_mode: AiMode::Local,
            local_base_url: "http://127.0.0.1:11434/v1".into(),
            local_model: "llama3.2".into(),
            cloud_provider: "openai".into(),
            cloud_base_url: "https://api.openai.com/v1".into(),
            cloud_api_key: String::new(),
            cloud_model: "gpt-4o-mini".into(),
            share_telemetry_with_cloud: false,
            voice_enabled: true,
            speak_replies: true,
            overlay_enabled: false,
            overlay_click_through: true,
            overlay_locked: true,
            overlay_x: 24,
            overlay_y: 24,
            overlay_width: 460,
            overlay_height: 280,
            arrival_alert_enabled: true,
            arrival_voice_enabled: true,
            arrival_voice_mode: "both".into(),
            arrival_voice_zh: String::new(),
            arrival_voice_en: String::new(),
            arrival_voice_rate: 1.0,
            arrival_voice_volume: 1.0,
            voice_profile: "ai".into(),
            voice_fx: 0.62,
            voice_pitch: 0.0,
            voice_style: "auto".into(),
            voice_blend_zh: String::new(),
            voice_blend_en: String::new(),
            voice_blend: 0.0,
            voice_chorus: 1.0,
            voice_metal: 1.0,
            voice_cabin: 1.0,
            voice_bright: 0.55,
            arrival_panel_width: 920,
            arrival_panel_height: 280,
            threat_alert_enabled: true,
            threat_voice_enabled: true,
            state_voice_enabled: true,
            auto_update_enabled: true,
            lan_enabled: true,
            lan_port: 29420,
            lan_pin: String::new(),
            ui_language: "zh-CN".into(),
        }
    }
}

impl Settings {
    pub fn voice_tune(&self, lang: &str) -> crate::voice::VoiceTune {
        crate::voice::VoiceTune {
            rate: self.arrival_voice_rate,
            volume: self.arrival_voice_volume,
            pitch: self.voice_pitch,
            style: self.voice_style.clone(),
            profile: self.voice_profile.clone(),
            fx: crate::voice_fx::FxTune {
                amount: self.voice_fx,
                chorus: self.voice_chorus,
                metal: self.voice_metal,
                cabin: self.voice_cabin,
                bright: self.voice_bright,
            },
            blend_voice: if lang == "en" {
                self.voice_blend_en.clone()
            } else {
                self.voice_blend_zh.clone()
            },
            blend: self.voice_blend,
        }
    }

    pub fn redacted(&self) -> SettingsView {
        SettingsView {
            endpoint: self.endpoint.clone(),
            passphrase_set: !self.passphrase.is_empty(),
            ai_mode: self.ai_mode,
            local_base_url: self.local_base_url.clone(),
            local_model: self.local_model.clone(),
            cloud_provider: if self.cloud_provider.is_empty() {
                crate::ai_catalog::detect_provider(&self.cloud_base_url)
            } else {
                self.cloud_provider.clone()
            },
            cloud_base_url: self.cloud_base_url.clone(),
            cloud_api_key_set: !self.cloud_api_key.is_empty(),
            cloud_model: self.cloud_model.clone(),
            share_telemetry_with_cloud: self.share_telemetry_with_cloud,
            voice_enabled: self.voice_enabled,
            speak_replies: self.speak_replies,
            overlay_enabled: self.overlay_enabled,
            overlay_click_through: self.overlay_locked,
            overlay_locked: self.overlay_locked,
            overlay_x: self.overlay_x,
            overlay_y: self.overlay_y,
            overlay_width: self.overlay_width,
            overlay_height: self.overlay_height,
            arrival_alert_enabled: self.arrival_alert_enabled,
            arrival_voice_enabled: self.arrival_voice_enabled,
            arrival_voice_mode: self.arrival_voice_mode.clone(),
            arrival_voice_zh: self.arrival_voice_zh.clone(),
            arrival_voice_en: self.arrival_voice_en.clone(),
            arrival_voice_rate: self.arrival_voice_rate,
            arrival_voice_volume: self.arrival_voice_volume,
            voice_profile: self.voice_profile.clone(),
            voice_fx: self.voice_fx,
            voice_pitch: self.voice_pitch,
            voice_style: self.voice_style.clone(),
            voice_blend_zh: self.voice_blend_zh.clone(),
            voice_blend_en: self.voice_blend_en.clone(),
            voice_blend: self.voice_blend,
            voice_chorus: self.voice_chorus,
            voice_metal: self.voice_metal,
            voice_cabin: self.voice_cabin,
            voice_bright: self.voice_bright,
            arrival_panel_width: self.arrival_panel_width,
            arrival_panel_height: self.arrival_panel_height,
            threat_alert_enabled: self.threat_alert_enabled,
            threat_voice_enabled: self.threat_voice_enabled,
            state_voice_enabled: self.state_voice_enabled,
            auto_update_enabled: self.auto_update_enabled,
            lan_enabled: self.lan_enabled,
            lan_port: self.lan_port,
            lan_pin: self.lan_pin.clone(),
            lan_urls: crate::lan::lan_urls(self.lan_port),
            ui_language: normalize_language(&self.ui_language),
        }
    }
}

#[derive(Clone, Debug, Serialize)]
pub struct SettingsView {
    pub endpoint: String,
    pub passphrase_set: bool,
    pub ai_mode: AiMode,
    pub local_base_url: String,
    pub local_model: String,
    pub cloud_provider: String,
    pub cloud_base_url: String,
    pub cloud_api_key_set: bool,
    pub cloud_model: String,
    pub share_telemetry_with_cloud: bool,
    pub voice_enabled: bool,
    pub speak_replies: bool,
    pub overlay_enabled: bool,
    pub overlay_click_through: bool,
    pub overlay_locked: bool,
    pub overlay_x: i32,
    pub overlay_y: i32,
    pub overlay_width: u32,
    pub overlay_height: u32,
    pub arrival_alert_enabled: bool,
    pub arrival_voice_enabled: bool,
    pub arrival_voice_mode: String,
    pub arrival_voice_zh: String,
    pub arrival_voice_en: String,
    pub arrival_voice_rate: f32,
    pub arrival_voice_volume: f32,
    pub voice_profile: String,
    pub voice_fx: f32,
    pub voice_pitch: f32,
    pub voice_style: String,
    pub voice_blend_zh: String,
    pub voice_blend_en: String,
    pub voice_blend: f32,
    pub voice_chorus: f32,
    pub voice_metal: f32,
    pub voice_cabin: f32,
    pub voice_bright: f32,
    pub arrival_panel_width: u32,
    pub arrival_panel_height: u32,
    pub threat_alert_enabled: bool,
    pub threat_voice_enabled: bool,
    pub state_voice_enabled: bool,
    pub auto_update_enabled: bool,
    pub lan_enabled: bool,
    pub lan_port: u16,
    pub lan_pin: String,
    pub lan_urls: Vec<String>,
    pub ui_language: String,
}

#[derive(Clone, Debug, Deserialize)]
pub struct SettingsPatch {
    pub endpoint: Option<String>,
    pub passphrase: Option<String>,
    pub ai_mode: Option<AiMode>,
    pub local_base_url: Option<String>,
    pub local_model: Option<String>,
    pub cloud_provider: Option<String>,
    pub cloud_base_url: Option<String>,
    pub cloud_api_key: Option<String>,
    pub cloud_model: Option<String>,
    pub share_telemetry_with_cloud: Option<bool>,
    pub voice_enabled: Option<bool>,
    pub speak_replies: Option<bool>,
    pub overlay_enabled: Option<bool>,
    pub overlay_click_through: Option<bool>,
    pub overlay_locked: Option<bool>,
    pub overlay_x: Option<i32>,
    pub overlay_y: Option<i32>,
    pub overlay_width: Option<u32>,
    pub overlay_height: Option<u32>,
    pub arrival_alert_enabled: Option<bool>,
    pub arrival_voice_enabled: Option<bool>,
    pub arrival_voice_mode: Option<String>,
    pub arrival_voice_zh: Option<String>,
    pub arrival_voice_en: Option<String>,
    pub arrival_voice_rate: Option<f32>,
    pub arrival_voice_volume: Option<f32>,
    pub voice_profile: Option<String>,
    pub voice_fx: Option<f32>,
    pub voice_pitch: Option<f32>,
    pub voice_style: Option<String>,
    pub voice_blend_zh: Option<String>,
    pub voice_blend_en: Option<String>,
    pub voice_blend: Option<f32>,
    pub voice_chorus: Option<f32>,
    pub voice_metal: Option<f32>,
    pub voice_cabin: Option<f32>,
    pub voice_bright: Option<f32>,
    pub arrival_panel_width: Option<u32>,
    pub arrival_panel_height: Option<u32>,
    pub threat_alert_enabled: Option<bool>,
    pub threat_voice_enabled: Option<bool>,
    pub state_voice_enabled: Option<bool>,
    pub auto_update_enabled: Option<bool>,
    pub lan_enabled: Option<bool>,
    pub lan_port: Option<u16>,
    pub lan_pin: Option<String>,
    pub ui_language: Option<String>,
}

pub fn settings_path() -> PathBuf {
    dirs::data_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("SCT")
        .join("settings.json")
}

pub fn load() -> Settings {
    let path = settings_path();
    fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

pub fn save(settings: &Settings) -> Result<(), String> {
    let path = settings_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let text = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    fs::write(path, text).map_err(|e| e.to_string())
}

pub fn apply_patch(settings: &mut Settings, patch: SettingsPatch) {
    if let Some(v) = patch.endpoint {
        settings.endpoint = v;
    }
    if let Some(v) = patch.passphrase {
        if !v.is_empty() {
            settings.passphrase = v;
        }
    }
    if let Some(v) = patch.ai_mode {
        settings.ai_mode = v;
    }
    if let Some(v) = patch.local_base_url {
        settings.local_base_url = v;
    }
    if let Some(v) = patch.local_model {
        settings.local_model = v;
    }
    if let Some(v) = patch.cloud_provider {
        settings.cloud_provider = v;
    }
    if let Some(v) = patch.cloud_base_url {
        settings.cloud_base_url = v;
    }
    if let Some(v) = patch.cloud_api_key {
        if !v.is_empty() {
            settings.cloud_api_key = v;
        }
    }
    if let Some(v) = patch.cloud_model {
        settings.cloud_model = v;
    }
    if let Some(v) = patch.share_telemetry_with_cloud {
        settings.share_telemetry_with_cloud = v;
    }
    if let Some(v) = patch.voice_enabled {
        settings.voice_enabled = v;
    }
    if let Some(v) = patch.speak_replies {
        settings.speak_replies = v;
    }
    if let Some(v) = patch.overlay_enabled {
        settings.overlay_enabled = v;
    }
    if let Some(v) = patch.overlay_click_through {
        settings.overlay_click_through = v;
    }
    if let Some(v) = patch.overlay_locked {
        settings.overlay_locked = v;
        settings.overlay_click_through = v;
    }
    if let Some(v) = patch.overlay_x {
        settings.overlay_x = v;
    }
    if let Some(v) = patch.overlay_y {
        settings.overlay_y = v;
    }
    if let Some(v) = patch.overlay_width {
        settings.overlay_width = v.clamp(280, 900);
    }
    if let Some(v) = patch.overlay_height {
        settings.overlay_height = v.clamp(160, 640);
    }
    if let Some(v) = patch.arrival_alert_enabled {
        settings.arrival_alert_enabled = v;
    }
    if let Some(v) = patch.arrival_voice_enabled {
        settings.arrival_voice_enabled = v;
    }
    if let Some(v) = patch.arrival_voice_mode {
        settings.arrival_voice_mode = v;
    }
    if let Some(v) = patch.arrival_voice_zh {
        settings.arrival_voice_zh = v;
    }
    if let Some(v) = patch.arrival_voice_en {
        settings.arrival_voice_en = v;
    }
    if let Some(v) = patch.arrival_voice_rate {
        settings.arrival_voice_rate = v.clamp(0.5, 2.0);
    }
    if let Some(v) = patch.arrival_voice_volume {
        settings.arrival_voice_volume = v.clamp(0.0, 1.0);
    }
    if let Some(v) = patch.voice_profile {
        settings.voice_profile = if v == "raw" { "raw".into() } else { "ai".into() };
    }
    if let Some(v) = patch.voice_fx {
        settings.voice_fx = v.clamp(0.0, 1.0);
    }
    if let Some(v) = patch.voice_pitch {
        settings.voice_pitch = v.clamp(-20.0, 20.0);
    }
    if let Some(v) = patch.voice_style {
        settings.voice_style = if v.trim().is_empty() { "auto".into() } else { v };
    }
    if let Some(v) = patch.voice_blend_zh {
        settings.voice_blend_zh = v;
    }
    if let Some(v) = patch.voice_blend_en {
        settings.voice_blend_en = v;
    }
    if let Some(v) = patch.voice_blend {
        settings.voice_blend = v.clamp(0.0, 0.85);
    }
    if let Some(v) = patch.voice_chorus {
        settings.voice_chorus = v.clamp(0.0, 2.0);
    }
    if let Some(v) = patch.voice_metal {
        settings.voice_metal = v.clamp(0.0, 2.0);
    }
    if let Some(v) = patch.voice_cabin {
        settings.voice_cabin = v.clamp(0.0, 2.0);
    }
    if let Some(v) = patch.voice_bright {
        settings.voice_bright = v.clamp(0.0, 1.0);
    }
    if let Some(v) = patch.arrival_panel_width {
        settings.arrival_panel_width = v.clamp(480, 1600);
    }
    if let Some(v) = patch.arrival_panel_height {
        settings.arrival_panel_height = v.clamp(160, 520);
    }
    if let Some(v) = patch.threat_alert_enabled {
        settings.threat_alert_enabled = v;
    }
    if let Some(v) = patch.threat_voice_enabled {
        settings.threat_voice_enabled = v;
    }
    if let Some(v) = patch.state_voice_enabled {
        settings.state_voice_enabled = v;
    }
    if let Some(v) = patch.auto_update_enabled {
        settings.auto_update_enabled = v;
    }
    if let Some(v) = patch.lan_enabled {
        settings.lan_enabled = v;
    }
    if let Some(v) = patch.lan_port {
        settings.lan_port = v.clamp(1024, 65000);
    }
    if let Some(v) = patch.lan_pin {
        let pin: String = v.chars().filter(|ch| ch.is_ascii_digit()).take(6).collect();
        if pin.len() == 6 {
            settings.lan_pin = pin;
        }
    }
    if let Some(v) = patch.ui_language {
        settings.ui_language = normalize_language(&v);
    }
}

pub fn resolve_voice_defaults(settings: &mut Settings) {
    if settings.arrival_voice_zh.is_empty() {
        settings.arrival_voice_zh = crate::voice::default_zh_voice();
    }
    if settings.arrival_voice_en.is_empty() {
        settings.arrival_voice_en = crate::voice::default_en_voice();
    }
    if settings.arrival_voice_mode.is_empty() {
        settings.arrival_voice_mode = "both".into();
    }
    if settings.cloud_provider.is_empty() {
        settings.cloud_provider = crate::ai_catalog::detect_provider(&settings.cloud_base_url);
    }
    if settings.voice_profile.is_empty() {
        settings.voice_profile = "ai".into();
    }
    if settings.voice_style.is_empty() {
        settings.voice_style = "auto".into();
    }
    if settings.voice_fx <= 0.0 && settings.voice_profile == "ai" {
        settings.voice_fx = 0.62;
    }
    if is_legacy_default_voice(&settings.arrival_voice_zh) {
        settings.arrival_voice_zh = crate::voice::default_zh_voice();
    }
    if is_legacy_default_voice(&settings.arrival_voice_en) {
        settings.arrival_voice_en = crate::voice::default_en_voice();
    }
    if settings.lan_port < 1024 {
        settings.lan_port = 29420;
    }
    if settings.lan_pin.len() != 6 || !settings.lan_pin.chars().all(|ch| ch.is_ascii_digit()) {
        settings.lan_pin = crate::lan::generate_pin();
    }
    settings.ui_language = normalize_language(&settings.ui_language);
}

fn is_legacy_default_voice(id: &str) -> bool {
    id.contains("Yaoyao") || id.contains("Zira") || id.contains("Huihui")
}

fn default_true() -> bool {
    true
}

fn default_one() -> f32 {
    1.0
}

fn default_bright() -> f32 {
    0.55
}

fn default_style() -> String {
    "auto".into()
}

fn default_lan_port() -> u16 {
    29420
}

fn default_ui_language() -> String {
    "zh-CN".into()
}

fn normalize_language(value: &str) -> String {
    match value {
        "en" | "de" | "ko" | "ja" | "zh-CN" | "zh-TW" => value.into(),
        _ => "zh-CN".into(),
    }
}
