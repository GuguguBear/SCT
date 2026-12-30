use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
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
    #[serde(default = "default_callout_lang")]
    pub callout_lang: String,
    #[serde(default)]
    pub callout_items: Option<Vec<String>>,
    pub overlay_enabled: bool,
    pub overlay_click_through: bool,
    pub overlay_locked: bool,
    pub overlay_x: i32,
    pub overlay_y: i32,
    pub overlay_width: u32,
    pub overlay_height: u32,
    pub arrival_alert_enabled: bool,
    #[serde(default = "default_arrival_kinds")]
    pub arrival_kinds: Vec<String>,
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
    #[serde(default = "default_arrival_alert_style")]
    pub arrival_alert_style: String,
    pub threat_alert_enabled: bool,
    #[serde(default = "default_threat_alert_style")]
    pub threat_alert_style: String,
    pub threat_voice_enabled: bool,
    pub state_voice_enabled: bool,
    #[serde(default = "default_state_voice_items")]
    pub state_voice_items: Vec<String>,
    #[serde(default = "default_true")]
    pub board_alert_enabled: bool,
    #[serde(default = "default_board_alert_style")]
    pub board_alert_style: String,
    #[serde(default = "default_true")]
    pub board_voice_enabled: bool,
    #[serde(default = "default_true")]
    pub door_alert_enabled: bool,
    #[serde(default = "default_true")]
    pub auto_update_enabled: bool,
    #[serde(default = "default_false")]
    pub lan_enabled: bool,
    #[serde(default = "default_lan_port")]
    pub lan_port: u16,
    #[serde(default)]
    pub lan_pin: String,
    #[serde(default = "default_ui_language")]
    pub ui_language: String,
    #[serde(default = "default_ui_theme")]
    pub ui_theme: String,
    #[serde(default)]
    pub setup_done: bool,
    #[serde(default = "default_true")]
    pub auto_reconnect: bool,
    #[serde(default = "default_overlay_fields")]
    pub overlay_fields: Vec<String>,
    #[serde(default = "default_overlay_style")]
    pub overlay_style: String,
    #[serde(default)]
    pub quick_actions: Vec<String>,
    #[serde(default = "default_favorites_hotkey")]
    pub favorites_hotkey: String,
    #[serde(default = "default_favorites_menu_style")]
    pub favorites_menu_style: String,
    #[serde(default = "default_true")]
    pub threshold_alert_enabled: bool,
    #[serde(default = "default_true")]
    pub threshold_voice_enabled: bool,
    #[serde(default = "default_quarter")]
    pub alert_h2: f32,
    #[serde(default = "default_fifth")]
    pub alert_qt: f32,
    #[serde(default = "default_quarter")]
    pub alert_shields: f32,
    #[serde(default = "default_hull")]
    pub alert_hull: f32,
    #[serde(default = "default_quarter")]
    pub alert_oxygen: f32,
    #[serde(default = "default_true")]
    pub diet_alert_enabled: bool,
    #[serde(default = "default_true")]
    pub diet_voice_enabled: bool,
    #[serde(default = "default_half")]
    pub diet_notice: f32,
    #[serde(default = "default_quarter")]
    pub diet_warn: f32,
    #[serde(default = "default_tenth")]
    pub diet_critical: f32,
    #[serde(default = "default_hud_opacity")]
    pub hud_opacity: f32,
    #[serde(default)]
    pub hud_snap_enabled: bool,
    #[serde(default = "default_hud_snap_mode")]
    pub hud_snap_mode: String,
    #[serde(default)]
    pub hud_positions: BTreeMap<String, HudPos>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct HudPos {
    pub x: i32,
    pub y: i32,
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
            callout_lang: default_callout_lang(),
            callout_items: Some(default_callout_items()),
            overlay_enabled: false,
            overlay_click_through: true,
            overlay_locked: true,
            overlay_x: 24,
            overlay_y: 24,
            overlay_width: 460,
            overlay_height: 280,
            arrival_alert_enabled: true,
            arrival_kinds: default_arrival_kinds(),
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
            arrival_alert_style: default_arrival_alert_style(),
            threat_alert_enabled: true,
            threat_alert_style: default_threat_alert_style(),
            threat_voice_enabled: true,
            state_voice_enabled: true,
            state_voice_items: default_state_voice_items(),
            board_alert_enabled: true,
            board_alert_style: default_board_alert_style(),
            board_voice_enabled: true,
            door_alert_enabled: true,
            auto_update_enabled: true,
            lan_enabled: false,
            lan_port: 29420,
            lan_pin: String::new(),
            ui_language: detect_os_language(),
            ui_theme: default_ui_theme(),
            setup_done: false,
            auto_reconnect: true,
            overlay_fields: default_overlay_fields(),
            overlay_style: default_overlay_style(),
            quick_actions: Vec::new(),
            favorites_hotkey: default_favorites_hotkey(),
            favorites_menu_style: default_favorites_menu_style(),
            threshold_alert_enabled: true,
            threshold_voice_enabled: true,
            alert_h2: 0.25,
            alert_qt: 0.20,
            alert_shields: 0.25,
            alert_hull: 0.30,
            alert_oxygen: 0.25,
            diet_alert_enabled: true,
            diet_voice_enabled: true,
            diet_notice: 0.50,
            diet_warn: 0.25,
            diet_critical: 0.10,
            hud_opacity: 1.0,
            hud_snap_enabled: false,
            hud_snap_mode: default_hud_snap_mode(),
            hud_positions: BTreeMap::new(),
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
            callout_lang: normalize_callout_lang(&self.callout_lang),
            callout_items: self.resolved_callout_items(),
            overlay_enabled: self.overlay_enabled,
            overlay_click_through: self.overlay_locked,
            overlay_locked: self.overlay_locked,
            overlay_x: self.overlay_x,
            overlay_y: self.overlay_y,
            overlay_width: self.overlay_width,
            overlay_height: self.overlay_height,
            arrival_alert_enabled: self.arrival_alert_enabled,
            arrival_kinds: normalize_arrival_kinds(&self.arrival_kinds),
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
            arrival_alert_style: normalize_arrival_alert_style(&self.arrival_alert_style),
            threat_alert_enabled: self.threat_alert_enabled,
            threat_alert_style: normalize_threat_alert_style(&self.threat_alert_style),
            threat_voice_enabled: self.threat_voice_enabled,
            state_voice_enabled: self.state_voice_enabled,
            state_voice_items: normalize_state_voice_items(&self.state_voice_items),
            board_alert_enabled: self.board_alert_enabled,
            board_alert_style: normalize_board_alert_style(&self.board_alert_style),
            board_voice_enabled: self.board_voice_enabled,
            door_alert_enabled: self.door_alert_enabled,
            auto_update_enabled: self.auto_update_enabled,
            lan_enabled: self.lan_enabled,
            lan_port: self.lan_port,
            lan_pin: self.lan_pin.clone(),
            lan_urls: crate::lan::lan_urls(self.lan_port),
            ui_language: normalize_language(&self.ui_language),
            ui_theme: normalize_theme(&self.ui_theme),
            setup_done: self.setup_done,
            auto_reconnect: self.auto_reconnect,
            overlay_fields: normalize_overlay_fields(&self.overlay_fields),
            overlay_style: normalize_overlay_style(&self.overlay_style),
            quick_actions: self.quick_actions.clone(),
            favorites_hotkey: normalize_favorites_hotkey(&self.favorites_hotkey),
            favorites_menu_style: normalize_favorites_menu_style(&self.favorites_menu_style),
            threshold_alert_enabled: self.threshold_alert_enabled,
            threshold_voice_enabled: self.threshold_voice_enabled,
            alert_h2: self.alert_h2,
            alert_qt: self.alert_qt,
            alert_shields: self.alert_shields,
            alert_hull: self.alert_hull,
            alert_oxygen: self.alert_oxygen,
            diet_alert_enabled: self.diet_alert_enabled,
            diet_voice_enabled: self.diet_voice_enabled,
            diet_notice: self.diet_notice,
            diet_warn: self.diet_warn,
            diet_critical: self.diet_critical,
            hud_opacity: self.hud_opacity,
            hud_snap_enabled: self.hud_snap_enabled,
            hud_snap_mode: normalize_hud_snap_mode(&self.hud_snap_mode),
            hud_positions: self.hud_positions.clone(),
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
    pub callout_lang: String,
    pub callout_items: Vec<String>,
    pub overlay_enabled: bool,
    pub overlay_click_through: bool,
    pub overlay_locked: bool,
    pub overlay_x: i32,
    pub overlay_y: i32,
    pub overlay_width: u32,
    pub overlay_height: u32,
    pub arrival_alert_enabled: bool,
    pub arrival_kinds: Vec<String>,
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
    pub arrival_alert_style: String,
    pub threat_alert_enabled: bool,
    pub threat_alert_style: String,
    pub threat_voice_enabled: bool,
    pub state_voice_enabled: bool,
    pub state_voice_items: Vec<String>,
    pub board_alert_enabled: bool,
    pub board_alert_style: String,
    pub board_voice_enabled: bool,
    pub door_alert_enabled: bool,
    pub auto_update_enabled: bool,
    pub lan_enabled: bool,
    pub lan_port: u16,
    pub lan_pin: String,
    pub lan_urls: Vec<String>,
    pub ui_language: String,
    pub ui_theme: String,
    pub setup_done: bool,
    pub auto_reconnect: bool,
    pub overlay_fields: Vec<String>,
    pub overlay_style: String,
    pub quick_actions: Vec<String>,
    pub favorites_hotkey: String,
    pub favorites_menu_style: String,
    pub threshold_alert_enabled: bool,
    pub threshold_voice_enabled: bool,
    pub alert_h2: f32,
    pub alert_qt: f32,
    pub alert_shields: f32,
    pub alert_hull: f32,
    pub alert_oxygen: f32,
    pub diet_alert_enabled: bool,
    pub diet_voice_enabled: bool,
    pub diet_notice: f32,
    pub diet_warn: f32,
    pub diet_critical: f32,
    pub hud_opacity: f32,
    pub hud_snap_enabled: bool,
    pub hud_snap_mode: String,
    pub hud_positions: BTreeMap<String, HudPos>,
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
    pub callout_lang: Option<String>,
    pub callout_items: Option<Vec<String>>,
    pub overlay_enabled: Option<bool>,
    pub overlay_click_through: Option<bool>,
    pub overlay_locked: Option<bool>,
    pub overlay_x: Option<i32>,
    pub overlay_y: Option<i32>,
    pub overlay_width: Option<u32>,
    pub overlay_height: Option<u32>,
    pub arrival_alert_enabled: Option<bool>,
    pub arrival_kinds: Option<Vec<String>>,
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
    pub arrival_alert_style: Option<String>,
    pub threat_alert_enabled: Option<bool>,
    pub threat_alert_style: Option<String>,
    pub threat_voice_enabled: Option<bool>,
    pub state_voice_enabled: Option<bool>,
    pub state_voice_items: Option<Vec<String>>,
    pub board_alert_enabled: Option<bool>,
    pub board_alert_style: Option<String>,
    pub board_voice_enabled: Option<bool>,
    pub door_alert_enabled: Option<bool>,
    pub auto_update_enabled: Option<bool>,
    pub lan_enabled: Option<bool>,
    pub lan_port: Option<u16>,
    pub lan_pin: Option<String>,
    pub ui_language: Option<String>,
    pub ui_theme: Option<String>,
    pub setup_done: Option<bool>,
    pub auto_reconnect: Option<bool>,
    pub overlay_fields: Option<Vec<String>>,
    pub overlay_style: Option<String>,
    pub quick_actions: Option<Vec<String>>,
    pub favorites_hotkey: Option<String>,
    pub favorites_menu_style: Option<String>,
    pub threshold_alert_enabled: Option<bool>,
    pub threshold_voice_enabled: Option<bool>,
    pub alert_h2: Option<f32>,
    pub alert_qt: Option<f32>,
    pub alert_shields: Option<f32>,
    pub alert_hull: Option<f32>,
    pub alert_oxygen: Option<f32>,
    pub diet_alert_enabled: Option<bool>,
    pub diet_voice_enabled: Option<bool>,
    pub diet_notice: Option<f32>,
    pub diet_warn: Option<f32>,
    pub diet_critical: Option<f32>,
    pub hud_opacity: Option<f32>,
    pub hud_snap_enabled: Option<bool>,
    pub hud_snap_mode: Option<String>,
    pub hud_positions: Option<BTreeMap<String, HudPos>>,
}

pub fn settings_path() -> PathBuf {
    dirs::data_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(std::env::temp_dir)
        .join("SCT")
        .join("settings.json")
}

fn unlock_secrets(settings: &mut Settings) -> bool {
    let mut migrated = false;
    for value in [
        &mut settings.passphrase,
        &mut settings.cloud_api_key,
        &mut settings.lan_pin,
    ] {
        if !value.is_empty() && !crate::secret::is_protected(value) {
            migrated = true;
        }
        *value = crate::secret::unprotect(value);
    }
    migrated
}

fn locked_settings(settings: &Settings) -> Settings {
    let mut locked = settings.clone();
    locked.passphrase = crate::secret::protect(&settings.passphrase);
    locked.cloud_api_key = crate::secret::protect(&settings.cloud_api_key);
    locked.lan_pin = crate::secret::protect(&settings.lan_pin);
    locked
}

pub fn load() -> Settings {
    let path = settings_path();
    let mut settings = fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default();
    let migrated = unlock_secrets(&mut settings);
    if migrated {
        let _ = save(&settings);
    }
    settings
}

pub fn save(settings: &Settings) -> Result<(), String> {
    let path = settings_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let text = serde_json::to_string_pretty(&locked_settings(settings)).map_err(|e| e.to_string())?;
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
    if let Some(v) = patch.callout_lang {
        settings.callout_lang = normalize_callout_lang(&v);
    }
    if let Some(v) = patch.callout_items {
        settings.callout_items = Some(normalize_callout_items(&v));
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
    if let Some(v) = patch.arrival_kinds {
        settings.arrival_kinds = normalize_arrival_kinds(&v);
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
    if let Some(v) = patch.arrival_alert_style {
        settings.arrival_alert_style = normalize_arrival_alert_style(&v);
    }
    if let Some(v) = patch.threat_alert_enabled {
        settings.threat_alert_enabled = v;
    }
    if let Some(v) = patch.threat_alert_style {
        settings.threat_alert_style = normalize_threat_alert_style(&v);
    }
    if let Some(v) = patch.threat_voice_enabled {
        settings.threat_voice_enabled = v;
    }
    if let Some(v) = patch.state_voice_enabled {
        settings.state_voice_enabled = v;
    }
    if let Some(v) = patch.state_voice_items {
        settings.state_voice_items = normalize_state_voice_items(&v);
    }
    if let Some(v) = patch.board_alert_enabled {
        settings.board_alert_enabled = v;
    }
    if let Some(v) = patch.board_alert_style {
        settings.board_alert_style = normalize_board_alert_style(&v);
    }
    if let Some(v) = patch.board_voice_enabled {
        settings.board_voice_enabled = v;
    }
    if let Some(v) = patch.door_alert_enabled {
        settings.door_alert_enabled = v;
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
    if let Some(v) = patch.ui_theme {
        settings.ui_theme = normalize_theme(&v);
    }
    if let Some(v) = patch.setup_done {
        settings.setup_done = v;
    }
    if let Some(v) = patch.auto_reconnect {
        settings.auto_reconnect = v;
    }
    if let Some(v) = patch.overlay_fields {
        settings.overlay_fields = normalize_overlay_fields(&v);
    }
    if let Some(v) = patch.overlay_style {
        settings.overlay_style = normalize_overlay_style(&v);
    }
    if let Some(v) = patch.quick_actions {
        settings.quick_actions = v.into_iter().filter(|item| !item.trim().is_empty()).take(16).collect();
    }
    if let Some(v) = patch.favorites_hotkey {
        settings.favorites_hotkey = normalize_favorites_hotkey(&v);
    }
    if let Some(v) = patch.favorites_menu_style {
        settings.favorites_menu_style = normalize_favorites_menu_style(&v);
    }
    if let Some(v) = patch.threshold_alert_enabled {
        settings.threshold_alert_enabled = v;
    }
    if let Some(v) = patch.threshold_voice_enabled {
        settings.threshold_voice_enabled = v;
    }
    if let Some(v) = patch.alert_h2 {
        settings.alert_h2 = v.clamp(0.05, 0.8);
    }
    if let Some(v) = patch.alert_qt {
        settings.alert_qt = v.clamp(0.05, 0.8);
    }
    if let Some(v) = patch.alert_shields {
        settings.alert_shields = v.clamp(0.05, 0.8);
    }
    if let Some(v) = patch.alert_hull {
        settings.alert_hull = v.clamp(0.05, 0.8);
    }
    if let Some(v) = patch.alert_oxygen {
        settings.alert_oxygen = v.clamp(0.05, 0.8);
    }
    if let Some(v) = patch.diet_alert_enabled {
        settings.diet_alert_enabled = v;
    }
    if let Some(v) = patch.diet_voice_enabled {
        settings.diet_voice_enabled = v;
    }
    if let Some(v) = patch.diet_notice {
        settings.diet_notice = v.clamp(0.20, 0.90);
    }
    if let Some(v) = patch.diet_warn {
        settings.diet_warn = v.clamp(0.10, 0.70);
    }
    if let Some(v) = patch.diet_critical {
        settings.diet_critical = v.clamp(0.05, 0.40);
    }
    normalize_diet_thresholds(settings);
    if let Some(v) = patch.hud_opacity {
        settings.hud_opacity = v.clamp(0.25, 1.0);
    }
    if let Some(v) = patch.hud_snap_enabled {
        settings.hud_snap_enabled = v;
    }
    if let Some(v) = patch.hud_snap_mode {
        settings.hud_snap_mode = normalize_hud_snap_mode(&v);
    }
    if let Some(v) = patch.hud_positions {
        settings.hud_positions = v;
    }
    settings.sync_callout_items();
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
    settings.ui_theme = normalize_theme(&settings.ui_theme);
    settings.arrival_kinds = normalize_arrival_kinds(&settings.arrival_kinds);
    if settings.callout_items.is_none() && matches!(settings.arrival_voice_mode.as_str(), "zh" | "en" | "both") {
        settings.callout_lang = settings.arrival_voice_mode.clone();
    }
    settings.callout_lang = normalize_callout_lang(&settings.callout_lang);
    settings.sync_callout_items();
    settings.state_voice_items = normalize_state_voice_items(&settings.state_voice_items);
    if settings.state_voice_items == legacy_default_state_voice_items() {
        settings.state_voice_items = default_state_voice_items();
    }
    settings.sync_callout_items();
    settings.overlay_fields = normalize_overlay_fields(&settings.overlay_fields);
    settings.overlay_style = normalize_overlay_style(&settings.overlay_style);
    if settings.quick_actions.len() > 16 {
        settings.quick_actions.truncate(16);
    }
    settings.favorites_hotkey = normalize_favorites_hotkey(&settings.favorites_hotkey);
    settings.favorites_menu_style = normalize_favorites_menu_style(&settings.favorites_menu_style);
    settings.threat_alert_style = normalize_threat_alert_style(&settings.threat_alert_style);
    settings.arrival_alert_style = normalize_arrival_alert_style(&settings.arrival_alert_style);
    settings.board_alert_style = normalize_board_alert_style(&settings.board_alert_style);
    settings.hud_snap_mode = normalize_hud_snap_mode(&settings.hud_snap_mode);
}

fn is_legacy_default_voice(id: &str) -> bool {
    id.contains("Yaoyao") || id.contains("Zira") || id.contains("Huihui")
}

fn default_true() -> bool {
    true
}

fn default_false() -> bool {
    false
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
    detect_os_language()
}

fn default_ui_theme() -> String {
    "bridge".into()
}

fn normalize_theme(value: &str) -> String {
    match value {
        "bridge" | "day" | "night" | "industrial" | "dos" | "lime" => value.to_string(),
        _ => default_ui_theme(),
    }
}

fn default_callout_lang() -> String {
    "ui".into()
}

fn normalize_callout_lang(value: &str) -> String {
    match value {
        "zh" | "en" | "both" | "ui" => value.to_string(),
        _ => default_callout_lang(),
    }
}

pub fn callout_ids() -> Vec<String> {
    let mut ids = Vec::new();
    for kind in crate::location::arrival_kinds() {
        ids.push(format!("arrival.{kind}"));
    }
    ids.push("board".into());
    for id in [
        "threat.ann_misl",
        "threat.ann_hit",
        "threat.ann_prox",
        "threat.ann_shld",
        "threat.ann_pwr",
        "threat.ann_wpn",
        "threat.ann_thr",
        "threat.ann_cool",
        "threat.ann_qdrv",
        "threat.ann_radr.minor",
        "threat.ann_radr",
        "threat.crime_stat",
        "threat.shields",
        "threat.hull",
        "threat.shield_front",
        "threat.shield_back",
        "threat.shield_left",
        "threat.shield_right",
        "threshold.h2_fuel",
        "threshold.qt_fuel",
        "threshold.shields",
        "threshold.hull",
        "threshold.oxygen",
        "diet.hunger",
        "diet.thirst",
    ] {
        ids.push(id.into());
    }
    for id in crate::watch::state_voice_ids() {
        ids.push(format!("state.{id}"));
    }
    ids
}

fn default_callout_items() -> Vec<String> {
    callout_ids()
        .into_iter()
        .filter(|id| id != "state.boost_engaged" && id != "state.ifcs_g_safe")
        .collect()
}

fn normalize_callout_items(items: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    for id in callout_ids() {
        if items.iter().any(|item| item == &id) && !out.iter().any(|item| item == &id) {
            out.push(id);
        }
    }
    out
}

fn migrate_callout_items(settings: &Settings) -> Vec<String> {
    let mut items = Vec::new();
    if settings.arrival_voice_enabled {
        for kind in crate::location::arrival_kinds() {
            items.push(format!("arrival.{kind}"));
        }
    }
    if settings.board_voice_enabled {
        items.push("board".into());
    }
    if settings.threat_voice_enabled {
        items.extend(
            callout_ids()
                .into_iter()
                .filter(|id| id.starts_with("threat.")),
        );
    }
    if settings.threshold_voice_enabled {
        items.extend(
            callout_ids()
                .into_iter()
                .filter(|id| id.starts_with("threshold.")),
        );
    }
    if settings.diet_voice_enabled {
        items.push("diet.hunger".into());
        items.push("diet.thirst".into());
    }
    if settings.state_voice_enabled {
        for id in normalize_state_voice_items(&settings.state_voice_items) {
            items.push(format!("state.{id}"));
        }
    }
    normalize_callout_items(&items)
}

fn default_arrival_kinds() -> Vec<String> {
    crate::location::arrival_kinds()
        .iter()
        .map(|id| (*id).to_string())
        .collect()
}

fn normalize_arrival_kinds(items: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    for id in crate::location::arrival_kinds() {
        if items.iter().any(|item| item == id) && !out.iter().any(|item| item == id) {
            out.push((*id).to_string());
        }
    }
    out
}

impl Settings {
    pub fn arrival_kind_enabled(&self, kind: &str) -> bool {
        self.arrival_kinds.iter().any(|item| item == kind)
    }

    pub fn callout_on(&self, id: &str) -> bool {
        self.resolved_callout_items().iter().any(|item| item == id)
    }

    pub fn spoken_mode(&self) -> &'static str {
        match normalize_callout_lang(&self.callout_lang).as_str() {
            "zh" => "zh",
            "en" => "en",
            "both" => "both",
            _ => {
                if self.ui_language.starts_with("zh") {
                    "zh"
                } else {
                    "en"
                }
            }
        }
    }

    fn resolved_callout_items(&self) -> Vec<String> {
        match &self.callout_items {
            Some(items) => normalize_callout_items(items),
            None => migrate_callout_items(self),
        }
    }

    fn sync_callout_items(&mut self) {
        let items = self.resolved_callout_items();
        self.arrival_voice_enabled = items.iter().any(|item| item.starts_with("arrival."));
        self.board_voice_enabled = items.iter().any(|item| item == "board");
        self.threat_voice_enabled = items.iter().any(|item| item.starts_with("threat."));
        self.threshold_voice_enabled = items.iter().any(|item| item.starts_with("threshold."));
        self.diet_voice_enabled = items.iter().any(|item| item.starts_with("diet."));
        self.state_voice_enabled = items.iter().any(|item| item.starts_with("state."));
        self.state_voice_items = items
            .iter()
            .filter_map(|item| item.strip_prefix("state.").map(str::to_string))
            .collect();
        self.callout_items = Some(items);
        if matches!(self.callout_lang.as_str(), "zh" | "en" | "both") {
            self.arrival_voice_mode = self.callout_lang.clone();
        }
    }
}

fn default_state_voice_items() -> Vec<String> {
    crate::watch::state_voice_ids()
        .filter(|id| *id != "boost_engaged" && *id != "ifcs_g_safe")
        .map(str::to_string)
        .collect()
}

fn legacy_default_state_voice_items() -> Vec<String> {
    crate::watch::state_voice_ids()
        .filter(|id| *id != "boost_engaged")
        .map(str::to_string)
        .collect()
}

fn normalize_state_voice_items(items: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    for id in crate::watch::state_voice_ids() {
        if items.iter().any(|item| item == id) && !out.iter().any(|item| item == id) {
            out.push(id.to_string());
        }
    }
    out
}

fn default_favorites_hotkey() -> String {
    "Alt+Q".into()
}

fn default_favorites_menu_style() -> String {
    "wheel".into()
}

fn default_arrival_alert_style() -> String {
    "panel".into()
}

pub fn normalize_arrival_alert_style(value: &str) -> String {
    match value.trim().to_ascii_lowercase().as_str() {
        "holo" => "holo".into(),
        "banner" => "banner".into(),
        "nav" => "nav".into(),
        _ => "panel".into(),
    }
}

fn default_board_alert_style() -> String {
    "panel".into()
}

pub fn normalize_board_alert_style(value: &str) -> String {
    normalize_arrival_alert_style(value)
}

fn default_threat_alert_style() -> String {
    "panel".into()
}

fn default_overlay_style() -> String {
    "panel".into()
}

pub fn normalize_overlay_style(value: &str) -> String {
    match value.trim().to_ascii_lowercase().as_str() {
        "compact" => "compact".into(),
        "holo" => "holo".into(),
        "strip" => "strip".into(),
        _ => "panel".into(),
    }
}

pub fn normalize_threat_alert_style(value: &str) -> String {
    match value.trim().to_ascii_lowercase().as_str() {
        "holo" => "holo".into(),
        _ => "panel".into(),
    }
}

pub fn normalize_favorites_hotkey(value: &str) -> String {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        default_favorites_hotkey()
    } else {
        trimmed.to_string()
    }
}

pub fn normalize_favorites_menu_style(value: &str) -> String {
    match value.trim().to_ascii_lowercase().as_str() {
        "dial" => "dial".into(),
        "popup" => "popup".into(),
        _ => "wheel".into(),
    }
}

fn default_overlay_fields() -> Vec<String> {
    ["speed", "alt", "heading", "h2_fuel", "qt_fuel", "shields", "hull", "master_mode"]
        .into_iter()
        .map(str::to_string)
        .collect()
}

fn default_quarter() -> f32 {
    0.25
}

fn default_fifth() -> f32 {
    0.20
}

fn default_hull() -> f32 {
    0.30
}

fn default_half() -> f32 {
    0.50
}

fn default_tenth() -> f32 {
    0.10
}

fn default_hud_opacity() -> f32 {
    1.0
}

fn default_hud_snap_mode() -> String {
    "both".into()
}

pub fn normalize_hud_snap_mode(value: &str) -> String {
    match value {
        "edge" | "mutual" | "both" => value.into(),
        _ => "both".into(),
    }
}

fn normalize_diet_thresholds(settings: &mut Settings) {
    settings.diet_critical = settings.diet_critical.clamp(0.05, 0.40);
    settings.diet_warn = settings.diet_warn.clamp(settings.diet_critical + 0.05, 0.70);
    settings.diet_notice = settings.diet_notice.clamp(settings.diet_warn + 0.05, 0.90);
}

pub fn normalize_overlay_fields(fields: &[String]) -> Vec<String> {
    const ALLOWED: &[&str] = &[
        "speed", "alt", "radar_alt", "heading", "h2_fuel", "qt_fuel", "shields", "hull", "health",
        "master_mode", "gear", "qt_state", "qt_eta", "qt_dest", "oxygen", "g_current", "vtol",
        "doors_open", "doors_lock", "shield_front", "shield_back", "shield_left", "shield_right",
        "lights", "crime_stat",
    ];
    let mut out = Vec::new();
    for field in fields {
        if ALLOWED.contains(&field.as_str()) && !out.iter().any(|item| item == field) {
            out.push(field.clone());
        }
    }
    if out.is_empty() {
        default_overlay_fields()
    } else {
        out
    }
}

fn normalize_language(value: &str) -> String {
    match value {
        "en" | "de" | "ko" | "ja" | "ru" | "zh-CN" | "zh-TW" => value.into(),
        _ => detect_os_language(),
    }
}

pub fn detect_os_language() -> String {
    map_locale(&os_locale())
}

fn os_locale() -> String {
    #[cfg(windows)]
    {
        #[link(name = "kernel32")]
        extern "system" {
            fn GetUserDefaultLocaleName(lp_locale_name: *mut u16, cch_locale_name: i32) -> i32;
        }
        let mut buf = [0u16; 85];
        let len = unsafe { GetUserDefaultLocaleName(buf.as_mut_ptr(), buf.len() as i32) };
        if len > 1 {
            return String::from_utf16_lossy(&buf[..(len as usize - 1)]);
        }
    }
    for key in ["LC_ALL", "LC_MESSAGES", "LANG"] {
        if let Ok(value) = std::env::var(key) {
            if !value.trim().is_empty() {
                return value;
            }
        }
    }
    String::new()
}

fn map_locale(raw: &str) -> String {
    let value = raw.replace('_', "-").to_ascii_lowercase();
    if value.starts_with("zh-tw")
        || value.starts_with("zh-hk")
        || value.starts_with("zh-mo")
        || value.starts_with("zh-hant")
    {
        "zh-TW".into()
    } else if value.starts_with("zh") {
        "zh-CN".into()
    } else if value.starts_with("de") {
        "de".into()
    } else if value.starts_with("ko") {
        "ko".into()
    } else if value.starts_with("ja") {
        "ja".into()
    } else if value.starts_with("ru") {
        "ru".into()
    } else {
        "en".into()
    }
}

#[cfg(test)]
mod language_tests {
    use super::map_locale;

    #[test]
    fn maps_supported_system_locales() {
        assert_eq!(map_locale("zh-CN"), "zh-CN");
        assert_eq!(map_locale("zh-Hans-CN"), "zh-CN");
        assert_eq!(map_locale("zh-TW"), "zh-TW");
        assert_eq!(map_locale("zh-HK"), "zh-TW");
        assert_eq!(map_locale("zh-Hant"), "zh-TW");
        assert_eq!(map_locale("en-US"), "en");
        assert_eq!(map_locale("de-DE"), "de");
        assert_eq!(map_locale("ko-KR"), "ko");
        assert_eq!(map_locale("ja-JP"), "ja");
        assert_eq!(map_locale("ru-RU"), "ru");
        assert_eq!(map_locale("fr-FR"), "en");
        assert_eq!(map_locale(""), "en");
    }
}
