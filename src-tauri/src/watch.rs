use crate::snapshot::Snapshot;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Clone, Debug, Serialize)]
pub struct ThreatAlert {
    pub id: String,
    pub level: String,
    pub title_zh: String,
    pub title_en: String,
    pub detail: String,
    pub voice_zh: String,
    pub voice_en: String,
}

#[derive(Clone, Debug, Default)]
pub struct WatchState {
    primed: bool,
    fields: BTreeMap<String, String>,
    threats: BTreeMap<String, String>,
}

impl WatchState {
    pub fn reset(&mut self) {
        *self = Self::default();
    }

    pub fn observe_threats(&mut self, snapshot: &Snapshot) -> Vec<ThreatAlert> {
        let current = current_threats(snapshot);
        if !self.primed {
            self.threats = current;
            return Vec::new();
        }
        let mut alerts = Vec::new();
        for (id, level) in &current {
            let previous = self.threats.get(id).map(String::as_str).unwrap_or("off");
            if previous == level {
                continue;
            }
            if id == "crime_stat" {
                let now = level.parse::<u32>().unwrap_or(0);
                let before = previous.parse::<u32>().unwrap_or(0);
                if now > before {
                    if let Some(alert) = threat_alert(id, "major", snapshot) {
                        alerts.push(alert);
                    }
                }
                continue;
            }
            if level != "off" && level != "nominal" {
                if let Some(alert) = threat_alert(id, level, snapshot) {
                    alerts.push(alert);
                }
            }
        }
        self.threats = current;
        alerts
    }

    pub fn observe_states(&mut self, snapshot: &Snapshot) -> Vec<(String, String)> {
        let mut spoken = Vec::new();
        if !self.primed {
            self.capture(snapshot);
            self.primed = true;
            return spoken;
        }
        for spec in STATE_SPECS {
            let now = field_text(snapshot, spec.id);
            let before = self.fields.get(spec.id).cloned().unwrap_or_default();
            if skip_value(&now) || now == before {
                continue;
            }
            spoken.push(phrase(spec, &now));
        }
        self.capture(snapshot);
        spoken
    }

    fn capture(&mut self, snapshot: &Snapshot) {
        self.fields.clear();
        for spec in STATE_SPECS {
            self.fields
                .insert(spec.id.to_owned(), field_text(snapshot, spec.id));
        }
    }
}

pub fn active_threats(snapshot: &Snapshot) -> Vec<ThreatAlert> {
    let mut alerts = Vec::new();
    for (id, level) in current_threats(snapshot) {
        if id == "crime_stat" {
            if level.parse::<u32>().unwrap_or(0) > 0 {
                if let Some(alert) = threat_alert(&id, "major", snapshot) {
                    alerts.push(alert);
                }
            }
            continue;
        }
        if level == "major" || level == "minor" {
            if let Some(alert) = threat_alert(&id, &level, snapshot) {
                alerts.push(alert);
            }
        }
    }
    alerts.sort_by(|a, b| rank(&b.level).cmp(&rank(&a.level)).then(a.id.cmp(&b.id)));
    alerts
}

struct StateSpec {
    id: &'static str,
    zh: &'static str,
    en: &'static str,
}

const STATE_SPECS: &[StateSpec] = &[
    StateSpec { id: "gear", zh: "起落架", en: "Landing gear" },
    StateSpec { id: "vtol", zh: "垂直起降", en: "VTOL" },
    StateSpec { id: "transformation", zh: "构型", en: "Configuration" },
    StateSpec { id: "doors_open", zh: "舱门", en: "Doors" },
    StateSpec { id: "doors_lock", zh: "舱门锁", en: "Door locks" },
    StateSpec { id: "lights", zh: "灯光", en: "Lights" },
    StateSpec { id: "light_amp", zh: "光增强", en: "Light amplification" },
    StateSpec { id: "master_mode", zh: "主模式", en: "Master mode" },
    StateSpec { id: "master_spooled", zh: "主模式准备", en: "Master mode" },
    StateSpec { id: "qt_state", zh: "量子驱动", en: "Quantum drive" },
    StateSpec { id: "is_landed", zh: "着陆状态", en: "Landing state" },
    StateSpec { id: "pwr_all", zh: "总电源", en: "Main power" },
    StateSpec { id: "pwr_engines", zh: "引擎电源", en: "Engine power" },
    StateSpec { id: "pwr_weapons", zh: "武器电源", en: "Weapon power" },
    StateSpec { id: "pwr_shields", zh: "护盾电源", en: "Shield power" },
    StateSpec { id: "pwr_coolers", zh: "冷却电源", en: "Cooler power" },
    StateSpec { id: "pwr_life_support", zh: "生命维持电源", en: "Life support power" },
    StateSpec { id: "pwr_gravity_gen", zh: "重力发生器电源", en: "Gravity generator power" },
    StateSpec { id: "pwr_sensors", zh: "传感器电源", en: "Sensor power" },
    StateSpec { id: "ifcs_coupled", zh: "耦合飞行", en: "Coupled flight" },
    StateSpec { id: "ifcs_esp", zh: "ESP", en: "ESP" },
    StateSpec { id: "ifcs_gravity_comp", zh: "重力补偿", en: "Gravity compensation" },
    StateSpec { id: "ifcs_g_safe", zh: "G安全", en: "G-Safe" },
    StateSpec { id: "ifcs_speed_limiter", zh: "限速器", en: "Speed limiter" },
    StateSpec { id: "ifcs_cruise", zh: "巡航", en: "Cruise" },
    StateSpec { id: "ifcs_prox_assist", zh: "近距辅助", en: "Proximity assist" },
    StateSpec { id: "ifcs_stability", zh: "稳定辅助", en: "Stability assist" },
    StateSpec { id: "boost_engaged", zh: "加力", en: "Boost" },
    StateSpec { id: "armistice_zone", zh: "停战区", en: "Armistice" },
    StateSpec { id: "wpn_gimbal", zh: "武器万向节", en: "Weapon gimbals" },
];

fn field_text(snapshot: &Snapshot, id: &str) -> String {
    snapshot
        .by_id
        .get(id)
        .map(|item| item.text.clone())
        .unwrap_or_else(|| "—".into())
}

fn skip_value(value: &str) -> bool {
    matches!(value, "" | "—" | "UNKNOWN" | "UNSPECIFIED" | "N/I" | "---")
}

fn current_threats(snapshot: &Snapshot) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    for id in [
        "ann_misl", "ann_hit", "ann_prox", "ann_shld", "ann_pwr", "ann_wpn", "ann_thr", "ann_cool",
        "ann_qdrv", "ann_radr",
    ] {
        map.insert(id.to_owned(), threat_level(&field_text(snapshot, id)));
    }
    map.insert("crime_stat".into(), field_text(snapshot, "crime_stat"));
    map.insert(
        "shields".into(),
        ratio_level(
            snapshot.by_id.get("shields").and_then(|item| item.number),
            0.25,
            0.50,
        ),
    );
    map.insert(
        "hull".into(),
        ratio_level(
            snapshot.by_id.get("hull").and_then(|item| item.number),
            0.30,
            0.55,
        ),
    );
    map
}

fn threat_level(text: &str) -> String {
    let upper = text.to_ascii_uppercase();
    if upper.contains("MAJOR") {
        "major".into()
    } else if upper.contains("MINOR") {
        "minor".into()
    } else if upper.contains("NOMINAL") {
        "nominal".into()
    } else {
        "off".into()
    }
}

fn ratio_level(value: Option<f64>, crit: f64, warn: f64) -> String {
    match value {
        Some(v) if v <= crit => "major".into(),
        Some(v) if v <= warn => "minor".into(),
        Some(_) => "nominal".into(),
        None => "off".into(),
    }
}

fn threat_alert(id: &str, level: &str, snapshot: &Snapshot) -> Option<ThreatAlert> {
    let (title_zh, title_en, detail) = match id {
        "ann_misl" => ("导弹来袭", "MISSILE INBOUND", "检测到导弹威胁告警"),
        "ann_hit" => ("舰体中弹", "HULL IMPACT", "检测到火力命中"),
        "ann_prox" => ("接近告警", "PROXIMITY ALERT", "附近存在碰撞或接近威胁"),
        "ann_shld" => ("护盾告警", "SHIELD WARNING", "护盾系统异常"),
        "ann_pwr" => ("电力告警", "POWER WARNING", "电力系统异常"),
        "ann_wpn" => ("武器告警", "WEAPON WARNING", "武器系统异常"),
        "ann_thr" => ("推进告警", "THRUSTER WARNING", "推进系统异常"),
        "ann_cool" => ("冷却告警", "COOLING WARNING", "冷却系统异常"),
        "ann_qdrv" => ("量子告警", "QUANTUM WARNING", "量子驱动异常"),
        "ann_radr" => ("雷达告警", "RADAR WARNING", "雷达或传感器异常"),
        "crime_stat" => {
            let value = field_text(snapshot, "crime_stat");
            if value == "0" || value == "—" {
                return None;
            }
            return Some(ThreatAlert {
                id: id.into(),
                level: "major".into(),
                title_zh: "犯罪等级".into(),
                title_en: "CRIMESTAT".into(),
                detail: format!("当前犯罪等级 {value}"),
                voice_zh: format!("警告，犯罪等级 {value}"),
                voice_en: format!("Warning, CrimeStat {value}"),
            });
        }
        "shields" => ("护盾偏低", "SHIELDS LOW", "护盾强度进入警戒"),
        "hull" => ("船体受损", "HULL DAMAGE", "船体完整度进入警戒"),
        _ => return None,
    };
    Some(ThreatAlert {
        id: id.into(),
        level: level.into(),
        title_zh: title_zh.into(),
        title_en: title_en.into(),
        detail: detail.into(),
        voice_zh: format!("警告，{title_zh}"),
        voice_en: format!("Warning, {title_en}"),
    })
}

fn phrase(spec: &StateSpec, value: &str) -> (String, String) {
    match spec.id {
        "is_landed" => {
            if value == "LND" {
                ("已着陆".into(), "Landed".into())
            } else {
                ("已离地".into(), "Airborne".into())
            }
        }
        "armistice_zone" => {
            if value == "ARMISTICE" {
                ("已进入停战区".into(), "Entered armistice zone".into())
            } else {
                ("已离开停战区".into(), "Left armistice zone".into())
            }
        }
        "doors_lock" => {
            if value.eq_ignore_ascii_case("LOCKED") {
                ("舱门已锁定".into(), "Doors locked".into())
            } else {
                ("舱门已解锁".into(), "Doors unlocked".into())
            }
        }
        "doors_open" => {
            if value.eq_ignore_ascii_case("OPENED") || value.eq_ignore_ascii_case("OPEN") {
                ("舱门已打开".into(), "Doors opened".into())
            } else {
                ("舱门已关闭".into(), "Doors closed".into())
            }
        }
        "gear" | "vtol" | "transformation" => (
            format!("{}{}", spec.zh, deploy_zh(value)),
            format!("{} {}", spec.en, value.to_ascii_lowercase()),
        ),
        _ => (
            format!("{}{}", spec.zh, state_word_zh(value)),
            format!("{} {}", spec.en, value.to_ascii_lowercase()),
        ),
    }
}

fn deploy_zh(value: &str) -> &'static str {
    match value.to_ascii_uppercase().as_str() {
        "DEPLOYED" => "已展开",
        "RETRACTED" => "已收起",
        "DEPLOYING" => "正在展开",
        "RETRACTING" => "正在收起",
        _ => "状态已更新",
    }
}

fn state_word_zh(value: &str) -> String {
    match value.to_ascii_uppercase().as_str() {
        "ON" | "TRUE" | "ENGAGED" | "READY" => "已开启".into(),
        "OFF" | "FALSE" => "已关闭".into(),
        "SPOOLING" => "正在准备".into(),
        "SCM" => "切换为战斗".into(),
        "NAVIGATION" | "NAV" => "切换为航行".into(),
        "STEALTH" => "切换为隐身".into(),
        "SMP" => "切换为精确".into(),
        "IDLE" => "待机".into(),
        "ALIGNING" => "正在校准".into(),
        "TRAVELING" | "TRAVELLING" => "正在跳跃".into(),
        "COOLDOWN" => "正在冷却".into(),
        other => format!("变为{other}"),
    }
}

fn rank(level: &str) -> u8 {
    match level {
        "major" => 2,
        "minor" => 1,
        _ => 0,
    }
}
