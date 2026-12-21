use crate::snapshot::Snapshot;
use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Clone, Debug, Serialize)]
pub struct FlightEvent {
    pub at_ms: u64,
    pub kind: String,
    pub zh: String,
    pub en: String,
}

#[derive(Clone, Debug, Default, Serialize)]
pub struct FlightSummary {
    pub started_ms: Option<u64>,
    pub events: Vec<FlightEvent>,
    pub fuel_start: Option<f64>,
    pub fuel_end: Option<f64>,
    pub location: String,
    pub contract: String,
}

#[derive(Default)]
pub struct FlightLog {
    started_ms: Option<u64>,
    events: Vec<FlightEvent>,
    location: String,
    qt_state: String,
    landed: String,
    ship: String,
    contract: String,
    fuel_start: Option<f64>,
    fuel_end: Option<f64>,
}

impl FlightLog {
    pub fn reset(&mut self) {
        *self = Self::default();
    }

    pub fn observe(&mut self, snapshot: &Snapshot) {
        if snapshot.status != "connected" {
            return;
        }
        if self.started_ms.is_none() {
            self.started_ms = Some(now_ms());
            self.push("start", "本次记录开始", "Flight log started");
        }
        let fuel = ratio(snapshot, "h2_fuel");
        if self.fuel_start.is_none() {
            self.fuel_start = fuel;
        }
        if fuel.is_some() {
            self.fuel_end = fuel;
        }

        let location = snapshot.location_path.clone();
        if !location.is_empty() && location != "—" && location != self.location {
            if !self.location.is_empty() {
                self.push(
                    "location",
                    &format!("抵达 {location}"),
                    &format!("Arrived at {location}"),
                );
            }
            self.location = location;
        }

        let qt = field(snapshot, "qt_state");
        if !qt.is_empty() && qt != "—" && qt != self.qt_state {
            if !self.qt_state.is_empty() {
                self.push("quantum", &format!("量子状态 {qt}"), &format!("Quantum state {qt}"));
            }
            self.qt_state = qt;
        }

        let ship = snapshot.vehicle_name.trim();
        if !ship.is_empty() && ship != "—" && ship != self.ship {
            if !self.ship.is_empty() || self.events.iter().any(|event| event.kind == "start") {
                self.push("board", &format!("进入 {ship}"), &format!("Boarded {ship}"));
            }
            self.ship = ship.to_string();
        }

        let landed = field(snapshot, "is_landed");
        if !landed.is_empty() && landed != "—" && landed != self.landed {
            if !self.landed.is_empty() {
                self.push("landed", &format!("着陆状态 {landed}"), &format!("Landing state {landed}"));
            }
            self.landed = landed;
        }

        if let Some(contract) = &snapshot.contract {
            let key = format!("{}:{}/{}", contract.title, contract.completed, contract.total);
            if key != self.contract {
                if !self.contract.is_empty() {
                    self.push(
                        "contract",
                        &format!("合同进度 {}/{} · {}", contract.completed, contract.total, contract.title),
                        &format!("Contract {}/{} · {}", contract.completed, contract.total, contract.title),
                    );
                }
                self.contract = key;
            }
        }
    }

    pub fn summary(&self) -> FlightSummary {
        FlightSummary {
            started_ms: self.started_ms,
            events: self.events.clone(),
            fuel_start: self.fuel_start,
            fuel_end: self.fuel_end,
            location: self.location.clone(),
            contract: self.contract.clone(),
        }
    }

    pub fn export_text(&self, lang: &str) -> String {
        let summary = self.summary();
        let mut lines = vec![summary_title(lang).to_string()];
        if let Some(start) = summary.fuel_start {
            let end = summary.fuel_end.unwrap_or(start);
            lines.push(format!("H2 {:.0}% -> {:.0}%", start * 100.0, end * 100.0));
        }
        if !summary.location.is_empty() {
            lines.push(summary.location.clone());
        }
        for event in summary.events {
            lines.push(export_event(lang, &event));
        }
        lines.join("\n")
    }

    fn push(&mut self, kind: &str, zh: &str, en: &str) {
        self.events.push(FlightEvent {
            at_ms: now_ms(),
            kind: kind.into(),
            zh: zh.into(),
            en: en.into(),
        });
        if self.events.len() > 200 {
            self.events.remove(0);
        }
    }
}

fn summary_title(lang: &str) -> &'static str {
    match lang {
        "zh-TW" => "SCT 本次飛行摘要",
        "de" => "SCT-Flugzusammenfassung",
        "ko" => "SCT 비행 요약",
        "ja" => "SCT 飛行要約",
        "ru" => "Сводка полёта SCT",
        "en" => "SCT flight summary",
        _ => "SCT 本次飞行摘要",
    }
}

fn export_event(lang: &str, event: &FlightEvent) -> String {
    if lang.starts_with("zh-TW") {
        return match event.kind.as_str() {
            "start" => "本次紀錄開始".into(),
            "location" => format!("抵達 {}", event.en.trim_start_matches("Arrived at ")),
            "quantum" => format!("量子狀態 {}", event.en.trim_start_matches("Quantum state ")),
            "board" => format!("進入 {}", event.en.trim_start_matches("Boarded ")),
            "landed" => format!("著陸狀態 {}", event.en.trim_start_matches("Landing state ")),
            "contract" => event.en.replacen("Contract ", "合約進度 ", 1),
            _ => event.zh.clone(),
        };
    }
    if lang.starts_with("zh") {
        return event.zh.clone();
    }
    match lang {
        "de" => match event.kind.as_str() {
            "start" => "Flugprotokoll gestartet".into(),
            "location" => format!("Angekommen bei {}", event.en.trim_start_matches("Arrived at ")),
            "quantum" => format!("Quantenzustand {}", event.en.trim_start_matches("Quantum state ")),
            "board" => format!("Eingestiegen in {}", event.en.trim_start_matches("Boarded ")),
            "landed" => format!("Landezustand {}", event.en.trim_start_matches("Landing state ")),
            "contract" => event.en.replacen("Contract ", "Auftrag ", 1),
            _ => event.en.clone(),
        },
        "ko" => match event.kind.as_str() {
            "start" => "비행 기록을 시작했습니다".into(),
            "location" => format!("{}에 도착", event.en.trim_start_matches("Arrived at ")),
            "quantum" => format!("양자 상태 {}", event.en.trim_start_matches("Quantum state ")),
            "board" => format!("{}에 탑승", event.en.trim_start_matches("Boarded ")),
            "landed" => format!("착륙 상태 {}", event.en.trim_start_matches("Landing state ")),
            "contract" => event.en.replacen("Contract ", "계약 ", 1),
            _ => event.en.clone(),
        },
        "ja" => match event.kind.as_str() {
            "start" => "飛行記録を開始しました".into(),
            "location" => format!("{} に到着", event.en.trim_start_matches("Arrived at ")),
            "quantum" => format!("量子状態 {}", event.en.trim_start_matches("Quantum state ")),
            "board" => format!("{} に搭乗", event.en.trim_start_matches("Boarded ")),
            "landed" => format!("着陸状態 {}", event.en.trim_start_matches("Landing state ")),
            "contract" => event.en.replacen("Contract ", "契約 ", 1),
            _ => event.en.clone(),
        },
        "ru" => match event.kind.as_str() {
            "start" => "Журнал полёта начат".into(),
            "location" => format!("Прибыли: {}", event.en.trim_start_matches("Arrived at ")),
            "quantum" => format!("Состояние кванта: {}", event.en.trim_start_matches("Quantum state ")),
            "board" => format!("На борту: {}", event.en.trim_start_matches("Boarded ")),
            "landed" => format!("Посадка: {}", event.en.trim_start_matches("Landing state ")),
            "contract" => event.en.replacen("Contract ", "Контракт ", 1),
            _ => event.en.clone(),
        },
        _ => event.en.clone(),
    }
}

fn field(snapshot: &Snapshot, id: &str) -> String {
    snapshot
        .by_id
        .get(id)
        .map(|item| item.text.clone())
        .unwrap_or_default()
}

fn ratio(snapshot: &Snapshot, id: &str) -> Option<f64> {
    let item = snapshot.by_id.get(id)?;
    let value = item.number?;
    if let Some(max) = item.max.filter(|max| *max > 0.0) {
        return Some((value / max).clamp(0.0, 1.0));
    }
    if (0.0..=1.5).contains(&value) {
        return Some(if value > 1.0 { value / 100.0 } else { value }.clamp(0.0, 1.0));
    }
    None
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|item| item.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::snapshot::{from_frame};
    use crate::demo::demo_frames;

    #[test]
    fn records_location_changes_once() {
        let frames = demo_frames(400);
        let mut log = FlightLog::default();
        for frame in frames {
            let snapshot = from_frame(&frame, "connected", None, true, false, None, vec![]);
            log.observe(&snapshot);
        }
        let summary = log.summary();
        assert!(summary.events.iter().any(|event| event.kind == "start"));
        assert!(summary.events.iter().any(|event| event.kind == "location"));
        let text = log.export_text("en");
        assert!(text.contains("SCT flight summary"));
    }
}
