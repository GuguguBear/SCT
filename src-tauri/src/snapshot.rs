use crate::location::{hops_from, LocationHop};
use sc_field_catalog::{format, FieldDef, Surface, Value, FIELDS, NO_DATA};
use sc_telemetry_proto::v1::TelemetryStreamResponse;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Clone, Debug, Serialize)]
pub struct FieldReading {
    pub id: String,
    pub label: String,
    pub long_label: String,
    pub text: String,
    pub number: Option<f64>,
    pub max: Option<f64>,
    pub group: String,
}

#[derive(Clone, Debug, Serialize)]
pub struct ActionInfo {
    pub action_name: String,
    pub category: String,
    pub holdable: bool,
}

#[derive(Clone, Debug, Serialize)]
pub struct ContractInfo {
    pub title: String,
    pub giver_name: String,
    pub objective: String,
    pub completed: u32,
    pub total: u32,
}

#[derive(Clone, Debug, Serialize)]
pub struct Snapshot {
    pub status: String,
    pub last_error: Option<String>,
    pub demo: bool,
    pub sequence: Option<u64>,
    pub game_state: String,
    pub menu_open: bool,
    pub locomotion: String,
    pub crew_role: String,
    pub operator_mode: String,
    pub player_name: String,
    pub location: String,
    pub location_id: String,
    pub location_path: String,
    pub location_hops: Vec<LocationHop>,
    pub armistice: bool,
    pub vehicle_name: String,
    pub dead: bool,
    pub contract: Option<ContractInfo>,
    pub fields: Vec<FieldReading>,
    pub by_id: BTreeMap<String, FieldReading>,
    pub actions: Vec<ActionInfo>,
}

impl Default for Snapshot {
    fn default() -> Self {
        Self {
            status: "disconnected".into(),
            last_error: None,
            demo: false,
            sequence: None,
            game_state: "unknown".into(),
            menu_open: false,
            locomotion: "—".into(),
            crew_role: "—".into(),
            operator_mode: "—".into(),
            player_name: "—".into(),
            location: "—".into(),
            location_id: String::new(),
            location_path: "—".into(),
            location_hops: Vec::new(),
            armistice: false,
            vehicle_name: "—".into(),
            dead: false,
            contract: None,
            fields: Vec::new(),
            by_id: BTreeMap::new(),
            actions: Vec::new(),
        }
    }
}

pub fn from_frame(
    frame: &TelemetryStreamResponse,
    status: &str,
    last_error: Option<String>,
    demo: bool,
    dead: bool,
    contract: Option<ContractInfo>,
    actions: Vec<ActionInfo>,
) -> Snapshot {
    let mut fields = Vec::with_capacity(FIELDS.len());
    let mut by_id = BTreeMap::new();
    for def in FIELDS {
        let reading = read_field(def, frame);
        by_id.insert(reading.id.clone(), reading.clone());
        fields.push(reading);
    }

    Snapshot {
        status: status.into(),
        last_error,
        demo,
        sequence: frame.header.as_ref().map(|h| h.sequence),
        game_state: game_state_label(frame),
        menu_open: frame.game.as_ref().map(|g| g.menu_open).unwrap_or(false),
        locomotion: text_of(&by_id, "locomotion"),
        crew_role: text_of(&by_id, "crew_role"),
        operator_mode: text_of(&by_id, "operator_mode"),
        player_name: text_of(&by_id, "player_name"),
        location: text_of(&by_id, "location"),
        location_id: hops_from(Some(frame))
            .last()
            .map(|hop| hop.id.clone())
            .unwrap_or_default(),
        location_path: {
            let hops = hops_from(Some(frame));
            if hops.is_empty() {
                "—".into()
            } else {
                hops.iter()
                    .map(|hop| hop.name.as_str())
                    .collect::<Vec<_>>()
                    .join(" / ")
            }
        },
        location_hops: hops_from(Some(frame)),
        armistice: frame
            .actor
            .as_ref()
            .and_then(|actor| actor.state.as_ref())
            .and_then(|state| state.location.as_ref())
            .map(|location| location.armistice_zone)
            .unwrap_or(false),
        vehicle_name: text_of(&by_id, "veh_name"),
        dead,
        contract,
        fields,
        by_id,
        actions,
    }
}

fn text_of(map: &BTreeMap<String, FieldReading>, id: &str) -> String {
    map.get(id)
        .map(|f| f.text.clone())
        .unwrap_or_else(|| NO_DATA.to_owned())
}

fn game_state_label(frame: &TelemetryStreamResponse) -> String {
    match frame.game.as_ref().map(|g| g.state) {
        Some(1) => "menu".into(),
        Some(2) => "loading".into(),
        Some(3) => "in_game".into(),
        _ => "unknown".into(),
    }
}

fn read_field(def: &FieldDef, frame: &TelemetryStreamResponse) -> FieldReading {
    let value = def.read(frame);
    let text = value
        .as_ref()
        .map(|v| format(def, *v, Surface::Title))
        .unwrap_or_else(|| NO_DATA.to_owned());
    let (number, max) = numeric_pair(value);
    FieldReading {
        id: def.id.to_owned(),
        label: def.label.to_owned(),
        long_label: def.long_label.unwrap_or(def.label).to_owned(),
        text,
        number,
        max,
        group: group_of(def.id).into(),
    }
}

fn numeric_pair(value: Option<Value<'_>>) -> (Option<f64>, Option<f64>) {
    match value {
        Some(Value::F32(v)) => (Some(v as f64), None),
        Some(Value::I32(v)) => (Some(v as f64), None),
        Some(Value::I64(v)) => (Some(v as f64), None),
        Some(Value::U32(v)) => (Some(v as f64), None),
        Some(Value::Gauge { current, max }) => (Some(current as f64), Some(max as f64)),
        Some(Value::Bool(v)) => (Some(if v { 1.0 } else { 0.0 }), None),
        _ => (None, None),
    }
}

fn group_of(id: &str) -> &'static str {
    if id.starts_with("ann_") {
        "annunciator"
    } else if id.starts_with("ff_") {
        "force"
    } else if id.starts_with("wpn_") {
        "weapons"
    } else if id.starts_with("ifcs_")
        || matches!(
            id,
            "alt" | "radar_alt"
                | "vsi"
                | "speed"
                | "heading"
                | "atmo_density"
                | "h2_fuel"
                | "qt_fuel"
                | "g_current"
                | "g_max"
                | "boost_reserves"
                | "boost_output"
                | "boost_engaged"
                | "boost_critical"
                | "is_landed"
                | "gear"
                | "vtol"
        )
    {
        "flight"
    } else if id.starts_with("qt_") || id.starts_with("master_") || id.starts_with("pwr_") || id.starts_with("shield")
        || matches!(id, "hull" | "lights" | "doors_open" | "doors_lock" | "veh_name" | "veh_class" | "veh_type")
    {
        "vehicle"
    } else if matches!(
        id,
        "health" | "oxygen" | "hunger" | "thirst" | "body_temp" | "heart_rate" | "gravity" | "pressure"
            | "intoxication" | "ext_temp" | "ambient_radiation" | "breathable"
    ) {
        "pilot"
    } else if matches!(id, "fps" | "frame_ms" | "ping" | "packet_loss" | "server_fps" | "vram") {
        "debug"
    } else {
        "status"
    }
}

pub fn compact_summary(snapshot: &Snapshot, lang: &str) -> String {
    let labels = summary_labels(lang);
    let pick = |id: &str| {
        snapshot
            .by_id
            .get(id)
            .map(|f| format!("{} {}", f.long_label, f.text))
            .unwrap_or_else(|| format!("{id} —"))
    };
    let mut lines = vec![
        format!("{}: {}", labels.0, snapshot.status),
        format!("{}: {}", labels.1, snapshot.game_state),
        format!("{}: {}", labels.2, snapshot.player_name),
        format!("{}: {}", labels.3, snapshot.location),
        format!(
            "{}: {} / {} / {}",
            labels.4, snapshot.locomotion, snapshot.crew_role, snapshot.operator_mode
        ),
        format!("{}: {}", labels.5, snapshot.vehicle_name),
        pick("speed"),
        pick("alt"),
        pick("heading"),
        pick("h2_fuel"),
        pick("qt_fuel"),
        pick("hull"),
        pick("shields"),
        pick("health"),
        pick("oxygen"),
        pick("master_mode"),
        pick("qt_state"),
        pick("qt_dest"),
        pick("qt_eta"),
    ];
    if let Some(contract) = &snapshot.contract {
        lines.push(format!(
            "{}: {} | {} | {}/{}",
            labels.6, contract.title, contract.objective, contract.completed, contract.total
        ));
    }
    lines.join("\n")
}

fn summary_labels(lang: &str) -> (&'static str, &'static str, &'static str, &'static str, &'static str, &'static str, &'static str) {
    match lang {
        "zh-TW" => ("連線", "階段", "玩家", "位置", "姿態", "載具", "合約"),
        "zh-CN" => ("连接", "阶段", "玩家", "位置", "姿态", "载具", "合同"),
        "de" => ("Verbindung", "Phase", "Spieler", "Ort", "Haltung", "Schiff", "Auftrag"),
        "ko" => ("연결", "단계", "플레이어", "위치", "자세", "함선", "계약"),
        "ja" => ("接続", "段階", "プレイヤー", "位置", "姿勢", "艦船", "契約"),
        "ru" => ("Связь", "Этап", "Игрок", "Место", "Поза", "Корабль", "Контракт"),
        _ => ("Link", "Phase", "Player", "Location", "Stance", "Ship", "Contract"),
    }
}
