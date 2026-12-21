use crate::snapshot::Snapshot;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Clone, Debug)]
pub struct StateSpeech {
    pub id: String,
    pub value: String,
    pub zh: String,
    pub en: String,
}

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
    doors_primed: bool,
    door_open: String,
    door_lock: String,
    threat_pending: BTreeMap<String, (String, std::time::Instant)>,
    threat_spoken: BTreeMap<String, String>,
    shield_quiet_until: Option<std::time::Instant>,
    transit_quiet_until: Option<std::time::Instant>,
    radar_clear_since: Option<std::time::Instant>,
    master_ready_pending: bool,
}

impl WatchState {
    pub fn reset(&mut self) {
        *self = Self::default();
    }

    pub fn observe_doors(&mut self, snapshot: &Snapshot) -> Vec<DoorAlert> {
        if snapshot.status != "connected" && !snapshot.demo {
            return Vec::new();
        }
        let open = field_text(snapshot, "doors_open");
        let lock = field_text(snapshot, "doors_lock");
        let mut alerts = Vec::new();
        // First real reading after connect, boarding, or a missing field is the
        // current state, not a player action. Only a later change should pop up.
        if door_changed(&self.door_open, &open) {
            if let Some(alert) = door_alert("open", &open) {
                alerts.push(alert);
            }
        }
        if door_changed(&self.door_lock, &lock) {
            if let Some(alert) = door_alert("lock", &lock) {
                alerts.push(alert);
            }
        }
        if !skip_value(&open) {
            self.door_open = open;
            self.doors_primed = true;
        }
        if !skip_value(&lock) {
            self.door_lock = lock;
            self.doors_primed = true;
        }
        alerts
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

    pub fn observe_states(&mut self, snapshot: &Snapshot, speak: impl Fn(&str) -> bool) -> Vec<StateSpeech> {
        let mut spoken = Vec::new();
        if !self.primed {
            self.capture(snapshot);
            self.primed = true;
            return spoken;
        }
        let mut master_announced = false;
        for spec in STATE_SPECS {
            let now = field_text(snapshot, spec.id);
            let before = self.fields.get(spec.id).cloned().unwrap_or_default();
            if skip_value(&now) || skip_value(&before) || now == before {
                continue;
            }
            if quantum_prep(snapshot) && spec.id != "qt_state" {
                continue;
            }
            if spec.id == "master_mode" || spec.id == "master_spooled" {
                if let Some(line) = self.master_mode_line(snapshot, spec.id, &now, &speak) {
                    if !master_announced {
                        spoken.push(StateSpeech {
                            id: "master_mode".into(),
                            value: field_text(snapshot, "master_mode"),
                            zh: line.0,
                            en: line.1,
                        });
                        master_announced = true;
                    }
                }
                continue;
            }
            if speak(spec.id) {
                let (zh, en) = phrase(spec, &now);
                spoken.push(StateSpeech {
                    id: spec.id.into(),
                    value: now,
                    zh,
                    en,
                });
            }
        }
        self.capture(snapshot);
        spoken
    }

    fn master_mode_line(
        &mut self,
        snapshot: &Snapshot,
        id: &str,
        now: &str,
        speak: &impl Fn(&str) -> bool,
    ) -> Option<(String, String)> {
        if id == "master_mode" {
            if master_ready(snapshot) {
                self.master_ready_pending = false;
                return speak("master_mode").then(|| master_ready_phrase(snapshot));
            }
            self.master_ready_pending = true;
            return None;
        }
        if master_ready_value(now) {
            let should_speak = speak("master_spooled") || (self.master_ready_pending && speak("master_mode"));
            self.master_ready_pending = false;
            return should_speak.then(|| master_ready_phrase(snapshot));
        }
        None
    }

    fn capture(&mut self, snapshot: &Snapshot) {
        self.fields.clear();
        for spec in STATE_SPECS {
            self.fields
                .insert(spec.id.to_owned(), field_text(snapshot, spec.id));
        }
    }
}

impl WatchState {
    pub fn take_threat_voice(&mut self, snapshot: &Snapshot) -> Vec<ThreatAlert> {
        let current = current_threats(snapshot);
        let now = std::time::Instant::now();
        self.note_shield_state(snapshot, now);
        self.note_transit_state(snapshot, now);
        let quiet = quantum_prep(snapshot) || self.transit_quiet(now);
        let mut alerts = Vec::new();
        for (id, level) in current {
            let pending = self
                .threat_pending
                .entry(id.clone())
                .or_insert_with(|| (level.clone(), now));
            if pending.0 != level {
                *pending = (level.clone(), now);
            }
            let active = level == "major" || level == "minor" || (id == "crime_stat" && level.parse::<u32>().unwrap_or(0) > 0);
            if !active {
                if id == "ann_radr" && !self.radar_cleared(now) {
                    continue;
                }
                self.threat_spoken.remove(&id);
                continue;
            }
            if id == "ann_radr" {
                self.radar_clear_since = None;
            }
            if quiet && !matches!(id.as_str(), "ann_misl" | "ann_hit" | "ann_prox") {
                continue;
            }
            if suppressed_in_nav(&id, snapshot) {
                continue;
            }
            if shield_alert_id(&id)
                && self
                    .shield_quiet_until
                    .map(|until| std::time::Instant::now() < until)
                    .unwrap_or(false)
            {
                continue;
            }
            let stable = now.duration_since(pending.1) >= std::time::Duration::from_millis(900);
            if stable && self.threat_spoken.get(&id) != Some(&level) {
                if let Some(alert) = threat_alert(&id, if id == "crime_stat" { "major" } else { &level }, snapshot) {
                    alerts.push(alert);
                    self.threat_spoken.insert(id, level);
                }
            }
        }
        alerts
    }
}

pub fn quantum_busy(snapshot: &Snapshot) -> bool {
    let state = field_text(snapshot, "qt_state").to_ascii_uppercase();
    state.contains("TRAVEL") || state.contains("ALIGN") || state.contains("COOLDOWN")
}

pub fn quantum_prep(snapshot: &Snapshot) -> bool {
    if quantum_busy(snapshot) {
        return true;
    }
    snapshot
        .by_id
        .get("qt_spool")
        .and_then(|item| item.number)
        .map(|value| value > 0.02)
        .unwrap_or(false)
}

pub fn nav_or_quantum(snapshot: &Snapshot) -> bool {
    let mode = field_text(snapshot, "master_mode").to_ascii_uppercase();
    mode == "NAV" || mode == "NAVIGATION" || quantum_prep(snapshot)
}

fn in_jump_transit(snapshot: &Snapshot) -> bool {
    if quantum_prep(snapshot) {
        return true;
    }
    let path = snapshot.location_path.to_ascii_lowercase();
    if path.contains("jump") || path.contains("jumppoint") {
        return true;
    }
    snapshot.location_hops.iter().any(|hop| {
        let id = hop.id.to_ascii_lowercase();
        let name = hop.name.to_ascii_lowercase();
        id.contains("jump") || name.contains("jump")
    })
}

const TRANSIT_QUIET: std::time::Duration = std::time::Duration::from_secs(8);
const RADAR_CLEAR: std::time::Duration = std::time::Duration::from_secs(3);

pub fn shields_offline(snapshot: &Snapshot) -> bool {
    if nav_or_quantum(snapshot) {
        return true;
    }
    field_text(snapshot, "pwr_shields").eq_ignore_ascii_case("OFF")
}

fn shield_alert_id(id: &str) -> bool {
    matches!(
        id,
        "shields" | "shield_front" | "shield_back" | "shield_left" | "shield_right" | "ann_shld"
    )
}

const SHIELD_FACES: [&str; 4] = ["shield_front", "shield_back", "shield_left", "shield_right"];

fn present_shield_faces(snapshot: &Snapshot) -> Vec<&'static str> {
    SHIELD_FACES
        .into_iter()
        .filter(|id| snapshot.by_id.get(*id).and_then(|item| item.number).is_some())
        .collect()
}

fn bubble_shield(snapshot: &Snapshot) -> bool {
    present_shield_faces(snapshot) == ["shield_front"]
}

fn overall_shields_present(snapshot: &Snapshot) -> bool {
    snapshot
        .by_id
        .get("shields")
        .and_then(|item| item.number)
        .is_some()
}

fn shield_ratio_ok(snapshot: &Snapshot, id: &str) -> Option<bool> {
    snapshot
        .by_id
        .get(id)
        .and_then(|item| item.number)
        .map(|value| value > 0.50)
}

fn shields_nominal(snapshot: &Snapshot) -> bool {
    let mut seen = false;
    if let Some(ok) = shield_ratio_ok(snapshot, "shields") {
        seen = true;
        if !ok {
            return false;
        }
    }
    for id in present_shield_faces(snapshot) {
        if let Some(ok) = shield_ratio_ok(snapshot, id) {
            seen = true;
            if !ok {
                return false;
            }
        }
    }
    seen
}

fn power_off(snapshot: &Snapshot, id: &str) -> bool {
    field_text(snapshot, id).eq_ignore_ascii_case("OFF")
}

fn weapons_all_ready(snapshot: &Snapshot) -> bool {
    let ready = snapshot.by_id.get("wpn_ready_count").and_then(|item| item.number);
    let total = snapshot.by_id.get("wpn_total_count").and_then(|item| item.number);
    match (ready, total) {
        (Some(ready), Some(total)) if total > 0.0 => ready + f64::EPSILON >= total,
        _ => true,
    }
}

fn idris_spinal_reports_unready(snapshot: &Snapshot) -> bool {
    // Idris pilot seats expose the spinal electromagnetic cannon. Telemetry
    // keeps that gun at ready_to_fire=false even while it can fire with gear
    // down, while parked, and on a single click. The MINOR lamp follows that
    // flag, so it is the resting report for this hull, not a weapon fault.
    field_text(snapshot, "veh_class")
        .to_ascii_uppercase()
        .contains("IDRIS")
}

fn annunciator_level(snapshot: &Snapshot, id: &str) -> String {
    threat_level(&field_text(snapshot, id))
}

fn suppressed_in_nav(id: &str, snapshot: &Snapshot) -> bool {
    if shield_alert_id(id) && shields_offline(snapshot) {
        return true;
    }
    match id {
        // Live ships keep WPN on MINOR while every gun is ready. That lamp is
        // the armed resting state, not a weapon fault. Idris spinal cannons
        // also keep MINOR while telemetry reports the gun unready, even though
        // the pilot can still fire. MAJOR still alerts, and MINOR still alerts
        // on other hulls when some weapons are not ready.
        "ann_wpn" => {
            nav_or_quantum(snapshot)
                || power_off(snapshot, "pwr_weapons")
                || (annunciator_level(snapshot, "ann_wpn") == "minor"
                    && (weapons_all_ready(snapshot) || idris_spinal_reports_unready(snapshot)))
        }
        // Quantum spool, align, travel and cooldown lock translation. The game
        // reports that lock as THR MAJOR. Real thruster damage stays MINOR.
        "ann_thr" => {
            power_off(snapshot, "pwr_engines")
                || (quantum_prep(snapshot) && annunciator_level(snapshot, "ann_thr") == "major")
        }
        "ann_cool" => power_off(snapshot, "pwr_coolers"),
        "ann_pwr" => power_off(snapshot, "pwr_plants"),
        // Some hulls keep SHLD on MINOR while every reported face is still
        // charged. Starfarer Gemini carries three generators and only powers
        // two at a time, so the lamp stays lit even at 100%. That resting
        // lamp is not a shield fault. MAJOR still alerts, and MINOR still
        // alerts once any face or the pool drops into the warn band.
        "ann_shld" => {
            power_off(snapshot, "pwr_shields")
                || power_off(snapshot, "pwr_shield_emitters")
                || (annunciator_level(snapshot, "ann_shld") == "minor" && shields_nominal(snapshot))
        }
        // Jump tunnels and quantum travel often flicker the radar lamp, or
        // drop the vehicle frame so the lamp reads as off and then returns.
        // Minor paint during that transit is not a fresh scan. A fire-control
        // lock still alerts.
        "ann_radr" => {
            in_jump_transit(snapshot) && annunciator_level(snapshot, "ann_radr") == "minor"
        }
        _ => false,
    }
}

pub fn active_threats(snapshot: &Snapshot) -> Vec<ThreatAlert> {
    collect_threats(snapshot, false, false)
}

impl WatchState {
    pub fn visible_threats(&mut self, snapshot: &Snapshot) -> Vec<ThreatAlert> {
        let now = std::time::Instant::now();
        self.note_shield_state(snapshot, now);
        self.note_transit_state(snapshot, now);
        let quiet = self
            .shield_quiet_until
            .map(|until| now < until)
            .unwrap_or(false);
        collect_threats(snapshot, quiet, self.transit_quiet(now))
    }

    fn note_shield_state(&mut self, snapshot: &Snapshot, now: std::time::Instant) {
        if shields_offline(snapshot) {
            self.shield_quiet_until = Some(now + std::time::Duration::from_secs(8));
        }
    }

    fn note_transit_state(&mut self, snapshot: &Snapshot, now: std::time::Instant) {
        if in_jump_transit(snapshot) {
            self.transit_quiet_until = Some(now + TRANSIT_QUIET);
        }
    }

    fn transit_quiet(&self, now: std::time::Instant) -> bool {
        self.transit_quiet_until
            .map(|until| now < until)
            .unwrap_or(false)
    }

    fn radar_cleared(&mut self, now: std::time::Instant) -> bool {
        let since = *self.radar_clear_since.get_or_insert(now);
        now.duration_since(since) >= RADAR_CLEAR
    }
}

fn collect_threats(snapshot: &Snapshot, shield_quiet: bool, transit_quiet: bool) -> Vec<ThreatAlert> {
    let mut alerts = Vec::new();
    for (id, level) in current_threats(snapshot) {
        if suppressed_in_nav(&id, snapshot) || (shield_quiet && shield_alert_id(&id)) {
            continue;
        }
        if transit_quiet && id == "ann_radr" && level == "minor" {
            continue;
        }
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

pub fn state_voice_ids() -> impl Iterator<Item = &'static str> {
    STATE_SPECS.iter().map(|spec| spec.id)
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
    StateSpec { id: "ifcs_g_safe", zh: "G力安全提示", en: "G-force safety alert" },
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

fn door_changed(before: &str, now: &str) -> bool {
    !skip_value(before) && !skip_value(now) && before != now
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
    let faces = present_shield_faces(snapshot);
    let hide_bubble_face = bubble_shield(snapshot) && overall_shields_present(snapshot);
    for id in SHIELD_FACES {
        let level = if hide_bubble_face || !faces.contains(&id) {
            "off".into()
        } else {
            ratio_level(
                snapshot.by_id.get(id).and_then(|item| item.number),
                0.25,
                0.50,
            )
        };
        map.insert(id.into(), level);
    }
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
        "ann_prox" => ("碰撞警告", "COLLISION WARNING", "本舰即将与附近物体相撞"),
        "ann_shld" => ("护盾告警", "SHIELD WARNING", "护盾系统异常"),
        "ann_pwr" => ("电力告警", "POWER WARNING", "电力系统异常"),
        "ann_wpn" => ("武器告警", "WEAPON WARNING", "武器系统异常"),
        "ann_thr" => ("推进告警", "THRUSTER WARNING", "推进系统异常"),
        "ann_cool" => ("冷却告警", "COOLING WARNING", "冷却系统异常"),
        "ann_qdrv" => ("量子告警", "QUANTUM WARNING", "量子驱动异常"),
        "ann_radr" => {
            if level == "major" {
                ("被锁定", "LOCKED ON", "本舰已被火控锁定")
            } else {
                ("雷达照射", "RADAR PAINT", "本舰已被敌方雷达照射")
            }
        }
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
        "shield_front" | "shield_back" | "shield_left" | "shield_right" => {
            let (title_zh, title_en) = if id == "shield_front" && bubble_shield(snapshot) {
                ("护盾偏低", "SHIELDS LOW")
            } else {
                match id {
                    "shield_front" => ("前护盾偏低", "FRONT SHIELD LOW"),
                    "shield_back" => ("后护盾偏低", "BACK SHIELD LOW"),
                    "shield_left" => ("左护盾偏低", "LEFT SHIELD LOW"),
                    _ => ("右护盾偏低", "RIGHT SHIELD LOW"),
                }
            };
            let pct = face_percent(snapshot, id);
            return Some(ThreatAlert {
                id: id.into(),
                level: level.into(),
                title_zh: title_zh.into(),
                title_en: title_en.into(),
                detail: pct.to_string(),
                voice_zh: format!("警告，{title_zh}，当前 {pct}%"),
                voice_en: format!("Warning, {title_en}, now {pct}%"),
            });
        }
        _ => return None,
    };
    let (voice_zh, voice_en) = if id == "ann_radr" && level == "major" {
        ("警告，本舰已被锁定".into(), "Warning, ship locked on".into())
    } else if id == "ann_radr" {
        ("注意，本舰已被雷达照射".into(), "Caution, ship painted by radar".into())
    } else {
        (format!("警告，{title_zh}"), format!("Warning, {title_en}"))
    };
    Some(ThreatAlert {
        id: id.into(),
        level: level.into(),
        title_zh: title_zh.into(),
        title_en: title_en.into(),
        detail: detail.into(),
        voice_zh,
        voice_en,
    })
}

fn face_percent(snapshot: &Snapshot, id: &str) -> i32 {
    snapshot
        .by_id
        .get(id)
        .and_then(|item| item.number)
        .map(|value| (value.clamp(0.0, 1.0) * 100.0).round() as i32)
        .unwrap_or(0)
}

#[derive(Clone, Debug, Serialize)]
pub struct DoorAlert {
    pub kind: String,
    pub state: String,
    pub title_zh: String,
    pub title_en: String,
    pub detail_zh: String,
    pub detail_en: String,
}

fn master_ready(snapshot: &Snapshot) -> bool {
    master_ready_value(&field_text(snapshot, "master_spooled"))
}

fn master_ready_value(value: &str) -> bool {
    matches!(value.to_ascii_uppercase().as_str(), "READY" | "ON" | "TRUE")
}

fn master_ready_phrase(snapshot: &Snapshot) -> (String, String) {
    match field_text(snapshot, "master_mode").to_ascii_uppercase().as_str() {
        "SCM" => ("SCM 战斗模式就绪".into(), "SCM combat mode ready".into()),
        "NAV" | "NAVIGATION" => ("NAV 巡航模式就绪".into(), "NAV cruise mode ready".into()),
        "STEALTH" => ("STEALTH 隐身模式就绪".into(), "STEALTH stealth mode ready".into()),
        _ => ("飞行主模式已就绪".into(), "Flight master mode ready".into()),
    }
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

fn door_alert(kind: &str, value: &str) -> Option<DoorAlert> {
    let upper = value.to_ascii_uppercase();
    let (state, title_zh, title_en, detail_zh, detail_en) = if kind == "lock" {
        if upper == "LOCKED" {
            ("locked", "舱门锁", "DOOR LOCKS", "舱门已锁定", "Doors locked")
        } else if upper == "UNLOCKED" {
            ("unlocked", "舱门锁", "DOOR LOCKS", "舱门已解锁", "Doors unlocked")
        } else {
            return None;
        }
    } else if upper == "OPENED" || upper == "OPEN" {
        ("opened", "舱门", "DOORS", "舱门已打开", "Doors opened")
    } else if upper == "CLOSED" {
        ("closed", "舱门", "DOORS", "舱门已关闭", "Doors closed")
    } else {
        return None;
    };
    Some(DoorAlert {
        kind: kind.into(),
        state: state.into(),
        title_zh: title_zh.into(),
        title_en: title_en.into(),
        detail_zh: detail_zh.into(),
        detail_en: detail_en.into(),
    })
}

fn rank(level: &str) -> u8 {
    match level {
        "major" => 2,
        "minor" => 1,
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::snapshot::{FieldReading, Snapshot};

    fn with_face(id: &str, value: f64) -> Snapshot {
        let mut snapshot = Snapshot::default();
        snapshot.status = "connected".into();
        snapshot.by_id.insert(
            id.into(),
            FieldReading {
                id: id.into(),
                label: id.into(),
                long_label: id.into(),
                text: format!("{value}"),
                number: Some(value),
                max: None,
                group: "vehicle".into(),
            },
        );
        snapshot
    }

    #[test]
    fn left_shield_face_becomes_a_named_threat() {
        let alerts = active_threats(&with_face("shield_left", 0.32));
        let alert = alerts.iter().find(|item| item.id == "shield_left").expect("face alert");
        assert_eq!(alert.title_zh, "左护盾偏低");
        assert_eq!(alert.detail, "32");
        assert_eq!(alert.level, "minor");
    }

    #[test]
    fn bubble_shield_uses_overall_alert_instead_of_front_face() {
        let mut snapshot = with_face("shield_front", 0.32);
        snapshot.by_id.insert(
            "shields".into(),
            FieldReading {
                id: "shields".into(),
                label: "SHLD".into(),
                long_label: "Shields".into(),
                text: "0.32".into(),
                number: Some(0.32),
                max: None,
                group: "vehicle".into(),
            },
        );
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "shields"));
        assert!(alerts.iter().all(|item| item.id != "shield_front"));
    }

    #[test]
    fn split_shield_alerts_only_front_and_back() {
        let mut snapshot = with_face("shield_front", 0.2);
        snapshot.by_id.insert(
            "shield_back".into(),
            FieldReading {
                id: "shield_back".into(),
                label: "shield_back".into(),
                long_label: "shield_back".into(),
                text: "0.9".into(),
                number: Some(0.9),
                max: None,
                group: "vehicle".into(),
            },
        );
        let alerts = active_threats(&snapshot);
        let alert = alerts.iter().find(|item| item.id == "shield_front").expect("front alert");
        assert_eq!(alert.title_zh, "前护盾偏低");
        assert!(alerts.iter().all(|item| item.id != "shield_left" && item.id != "shield_right"));
    }

    #[test]
    fn quantum_travel_hides_radar_paint() {
        let mut snapshot = with_text("ann_radr", "MINOR ON");
        insert_text(&mut snapshot, "qt_state", "TRAVELING");
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().all(|item| item.id != "ann_radr"));
    }

    #[test]
    fn quantum_travel_still_reports_radar_lock() {
        let mut snapshot = with_text("ann_radr", "MAJOR ON");
        insert_text(&mut snapshot, "qt_state", "TRAVELING");
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_radr" && item.level == "major"));
    }

    #[test]
    fn jump_exit_holds_radar_paint_quiet() {
        let mut watch = WatchState::default();
        let mut travel = with_text("ann_radr", "MINOR ON");
        insert_text(&mut travel, "qt_state", "TRAVELING");
        assert!(watch.visible_threats(&travel).iter().all(|item| item.id != "ann_radr"));
        let mut exit = with_text("ann_radr", "MINOR ON");
        insert_text(&mut exit, "qt_state", "IDLE");
        insert_text(&mut exit, "master_mode", "SCM");
        assert!(watch.visible_threats(&exit).iter().all(|item| item.id != "ann_radr"));
    }

    #[test]
    fn scm_radar_paint_still_alerts() {
        let mut snapshot = with_text("ann_radr", "MINOR ON");
        insert_text(&mut snapshot, "qt_state", "IDLE");
        insert_text(&mut snapshot, "master_mode", "SCM");
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_radr" && item.level == "minor"));
    }

    #[test]
    fn radar_lock_uses_lock_wording() {
        let mut snapshot = Snapshot::default();
        snapshot.by_id.insert(
            "ann_radr".into(),
            FieldReading {
                id: "ann_radr".into(),
                label: "RADR".into(),
                long_label: "Radar".into(),
                text: "MAJOR_ON".into(),
                number: None,
                max: None,
                group: "vehicle".into(),
            },
        );
        let alerts = active_threats(&snapshot);
        let alert = alerts.iter().find(|item| item.id == "ann_radr").expect("radar alert");
        assert_eq!(alert.title_zh, "被锁定");
        assert_eq!(alert.detail, "本舰已被火控锁定");
        assert_eq!(alert.voice_zh, "警告，本舰已被锁定");
    }

    #[test]
    fn nav_mode_hides_offline_shield_alerts() {
        let mut snapshot = with_face("shield_left", 0.0);
        snapshot.by_id.insert(
            "master_mode".into(),
            FieldReading {
                id: "master_mode".into(),
                label: "MODE".into(),
                long_label: "Master mode".into(),
                text: "NAVIGATION".into(),
                number: None,
                max: None,
                group: "flight".into(),
            },
        );
        snapshot.by_id.insert(
            "shields".into(),
            FieldReading {
                id: "shields".into(),
                label: "SHLD".into(),
                long_label: "Shields".into(),
                text: "0".into(),
                number: Some(0.0),
                max: None,
                group: "vehicle".into(),
            },
        );
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().all(|item| !item.id.starts_with("shield") && item.id != "ann_shld"));
    }

    fn with_text(id: &str, text: &str) -> Snapshot {
        let mut snapshot = Snapshot::default();
        snapshot.status = "connected".into();
        snapshot.by_id.insert(
            id.into(),
            FieldReading {
                id: id.into(),
                label: id.into(),
                long_label: id.into(),
                text: text.into(),
                number: None,
                max: None,
                group: "vehicle".into(),
            },
        );
        snapshot
    }

    fn insert_text(snapshot: &mut Snapshot, id: &str, text: &str) {
        snapshot.by_id.insert(
            id.into(),
            FieldReading {
                id: id.into(),
                label: id.into(),
                long_label: id.into(),
                text: text.into(),
                number: None,
                max: None,
                group: "vehicle".into(),
            },
        );
    }

    #[test]
    fn quantum_travel_hides_locked_thruster_major() {
        let mut snapshot = with_text("ann_thr", "MAJOR ON");
        insert_text(&mut snapshot, "qt_state", "TRAVELING");
        insert_text(&mut snapshot, "pwr_engines", "ON");
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().all(|item| item.id != "ann_thr"));
    }

    #[test]
    fn quantum_travel_still_reports_thruster_damage() {
        let mut snapshot = with_text("ann_thr", "MINOR ON");
        insert_text(&mut snapshot, "qt_state", "TRAVELING");
        insert_text(&mut snapshot, "pwr_engines", "ON");
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_thr" && item.level == "minor"));
    }

    #[test]
    fn scm_thruster_major_still_alerts() {
        let mut snapshot = with_text("ann_thr", "MAJOR ON");
        insert_text(&mut snapshot, "qt_state", "IDLE");
        insert_text(&mut snapshot, "master_mode", "SCM");
        insert_text(&mut snapshot, "pwr_engines", "ON");
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_thr" && item.level == "major"));
    }

    fn insert_number(snapshot: &mut Snapshot, id: &str, value: f64) {
        snapshot.by_id.insert(
            id.into(),
            FieldReading {
                id: id.into(),
                label: id.into(),
                long_label: id.into(),
                text: format!("{value}"),
                number: Some(value),
                max: None,
                group: "vehicle".into(),
            },
        );
    }

    #[test]
    fn armed_weapon_minor_is_not_a_fault_popup() {
        let mut snapshot = with_text("ann_wpn", "MINOR ON");
        insert_text(&mut snapshot, "master_mode", "SCM");
        insert_text(&mut snapshot, "pwr_weapons", "ON");
        insert_number(&mut snapshot, "wpn_ready_count", 6.0);
        insert_number(&mut snapshot, "wpn_total_count", 6.0);
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().all(|item| item.id != "ann_wpn"));
    }

    #[test]
    fn weapon_minor_still_alerts_when_guns_are_not_ready() {
        let mut snapshot = with_text("ann_wpn", "MINOR ON");
        insert_text(&mut snapshot, "master_mode", "SCM");
        insert_text(&mut snapshot, "pwr_weapons", "ON");
        insert_number(&mut snapshot, "wpn_ready_count", 4.0);
        insert_number(&mut snapshot, "wpn_total_count", 6.0);
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_wpn" && item.level == "minor"));
    }

    #[test]
    fn weapon_major_still_alerts_in_scm() {
        let mut snapshot = with_text("ann_wpn", "MAJOR ON");
        insert_text(&mut snapshot, "master_mode", "SCM");
        insert_text(&mut snapshot, "pwr_weapons", "ON");
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_wpn" && item.level == "major"));
    }

    #[test]
    fn idris_spinal_minor_is_not_a_fault_popup() {
        let mut snapshot = with_text("ann_wpn", "MINOR ON");
        insert_text(&mut snapshot, "master_mode", "SCM");
        insert_text(&mut snapshot, "pwr_weapons", "ON");
        insert_text(&mut snapshot, "veh_class", "AEGS_Idris_M");
        insert_text(&mut snapshot, "gear", "DEPLOYED");
        insert_text(&mut snapshot, "is_landed", "LND");
        insert_number(&mut snapshot, "wpn_ready_count", 0.0);
        insert_number(&mut snapshot, "wpn_total_count", 1.0);
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().all(|item| item.id != "ann_wpn"));
    }

    #[test]
    fn idris_weapon_major_still_alerts() {
        let mut snapshot = with_text("ann_wpn", "MAJOR ON");
        insert_text(&mut snapshot, "master_mode", "SCM");
        insert_text(&mut snapshot, "pwr_weapons", "ON");
        insert_text(&mut snapshot, "veh_class", "AEGS_Idris_M");
        insert_number(&mut snapshot, "wpn_ready_count", 0.0);
        insert_number(&mut snapshot, "wpn_total_count", 1.0);
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_wpn" && item.level == "major"));
    }

    fn charged_shields(snapshot: &mut Snapshot) {
        insert_text(snapshot, "master_mode", "SCM");
        insert_text(snapshot, "pwr_shields", "ON");
        insert_text(snapshot, "pwr_shield_emitters", "ON");
        insert_number(snapshot, "shields", 1.0);
        insert_number(snapshot, "shield_front", 1.0);
        insert_number(snapshot, "shield_back", 1.0);
        insert_number(snapshot, "shield_left", 1.0);
        insert_number(snapshot, "shield_right", 1.0);
    }

    #[test]
    fn spare_generator_shield_minor_is_not_a_fault_popup() {
        let mut snapshot = with_text("ann_shld", "MINOR ON");
        charged_shields(&mut snapshot);
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().all(|item| item.id != "ann_shld"));
    }

    #[test]
    fn shield_minor_still_alerts_when_a_face_is_low() {
        let mut snapshot = with_text("ann_shld", "MINOR ON");
        charged_shields(&mut snapshot);
        insert_number(&mut snapshot, "shields", 0.42);
        insert_number(&mut snapshot, "shield_left", 0.42);
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_shld" && item.level == "minor"));
        assert!(alerts.iter().any(|item| item.id == "shield_left"));
    }

    #[test]
    fn shield_major_still_alerts_when_faces_are_full() {
        let mut snapshot = with_text("ann_shld", "MAJOR ON");
        charged_shields(&mut snapshot);
        let alerts = active_threats(&snapshot);
        assert!(alerts.iter().any(|item| item.id == "ann_shld" && item.level == "major"));
    }

    #[test]
    fn first_available_state_is_not_spoken() {
        let mut watch = WatchState::default();
        let mut snapshot = Snapshot::default();
        snapshot.by_id.insert(
            "gear".into(),
            FieldReading {
                id: "gear".into(),
                label: "GEAR".into(),
                long_label: "Gear".into(),
                text: "—".into(),
                number: None,
                max: None,
                group: "flight".into(),
            },
        );
        assert!(watch.observe_states(&snapshot, |_| true).is_empty());
        snapshot.by_id.get_mut("gear").unwrap().text = "RETRACTED".into();
        assert!(watch.observe_states(&snapshot, |_| true).is_empty());
        snapshot.by_id.get_mut("gear").unwrap().text = "DEPLOYED".into();
        let spoken = watch.observe_states(&snapshot, |_| true);
        assert_eq!(spoken.len(), 1);
        snapshot.by_id.get_mut("gear").unwrap().text = "RETRACTED".into();
        assert!(watch.observe_states(&snapshot, |id| id != "gear").is_empty());
    }

    fn master_snapshot(mode: &str, spooled: &str) -> Snapshot {
        let mut snapshot = Snapshot::default();
        insert_text(&mut snapshot, "master_mode", mode);
        insert_text(&mut snapshot, "master_spooled", spooled);
        snapshot
    }

    #[test]
    fn master_mode_ready_uses_the_current_flight_mode() {
        let mut watch = WatchState::default();
        let mut snapshot = master_snapshot("SCM", "READY");
        assert!(watch.observe_states(&snapshot, |_| true).is_empty());
        snapshot = master_snapshot("NAVIGATION", "SPOOLING");
        assert!(watch.observe_states(&snapshot, |_| true).is_empty());
        snapshot = master_snapshot("NAVIGATION", "READY");
        let spoken = watch.observe_states(&snapshot, |_| true);
        assert_eq!(spoken[0].zh, "NAV 巡航模式就绪");
        assert_eq!(spoken[0].en, "NAV cruise mode ready");
        snapshot = master_snapshot("SCM", "SPOOLING");
        assert!(watch.observe_states(&snapshot, |_| true).is_empty());
        snapshot = master_snapshot("SCM", "READY");
        let spoken = watch.observe_states(&snapshot, |_| true);
        assert_eq!(spoken[0].zh, "SCM 战斗模式就绪");
        assert_eq!(spoken[0].en, "SCM combat mode ready");
        snapshot = master_snapshot("STEALTH", "READY");
        let spoken = watch.observe_states(&snapshot, |_| true);
        assert_eq!(spoken[0].zh, "STEALTH 隐身模式就绪");
        assert_eq!(spoken[0].en, "STEALTH stealth mode ready");
    }

    #[test]
    fn unknown_master_mode_ready_uses_generic_phrase() {
        let mut watch = WatchState::default();
        let mut snapshot = master_snapshot("SMP", "SPOOLING");
        assert!(watch.observe_states(&snapshot, |_| true).is_empty());
        snapshot = master_snapshot("SMP", "READY");
        let spoken = watch.observe_states(&snapshot, |_| true);
        assert_eq!(spoken[0].zh, "飞行主模式已就绪");
        assert_eq!(spoken[0].en, "Flight master mode ready");
    }

    fn door_snapshot(text: &str) -> Snapshot {
        let mut snapshot = Snapshot::default();
        snapshot.status = "connected".into();
        snapshot.vehicle_name = "RSI Aurora Mk I MR".into();
        snapshot.by_id.insert(
            "doors_open".into(),
            FieldReading {
                id: "doors_open".into(),
                label: "DOORS".into(),
                long_label: "Doors".into(),
                text: text.into(),
                number: None,
                max: None,
                group: "vehicle".into(),
            },
        );
        snapshot
    }

    #[test]
    fn door_change_emits_after_the_first_reading() {
        let mut watch = WatchState::default();
        let mut snapshot = door_snapshot("CLOSED");
        assert!(watch.observe_doors(&snapshot).is_empty());
        snapshot.by_id.get_mut("doors_open").unwrap().text = "OPENED".into();
        let alerts = watch.observe_doors(&snapshot);
        assert_eq!(alerts[0].detail_zh, "舱门已打开");
    }

    #[test]
    fn first_door_reading_after_missing_data_is_silent() {
        let mut watch = WatchState::default();
        let mut snapshot = door_snapshot("—");
        assert!(watch.observe_doors(&snapshot).is_empty());
        snapshot.by_id.get_mut("doors_open").unwrap().text = "OPENED".into();
        assert!(watch.observe_doors(&snapshot).is_empty());
        snapshot.by_id.get_mut("doors_open").unwrap().text = "CLOSED".into();
        let alerts = watch.observe_doors(&snapshot);
        assert_eq!(alerts[0].detail_zh, "舱门已关闭");
    }

    #[test]
    fn disconnected_snapshot_does_not_prime_or_alert_doors() {
        let mut watch = WatchState::default();
        let mut snapshot = door_snapshot("OPENED");
        snapshot.status = "disconnected".into();
        assert!(watch.observe_doors(&snapshot).is_empty());
        snapshot.status = "connected".into();
        assert!(watch.observe_doors(&snapshot).is_empty());
        snapshot.by_id.get_mut("doors_open").unwrap().text = "CLOSED".into();
        let alerts = watch.observe_doors(&snapshot);
        assert_eq!(alerts[0].detail_zh, "舱门已关闭");
    }
}
