use crate::settings::Settings;
use crate::snapshot::Snapshot;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Clone, Debug, Serialize)]
pub struct ThresholdAlert {
    pub id: String,
    pub zh: String,
    pub en: String,
}

#[derive(Default)]
pub struct ThresholdWatch {
    low: BTreeMap<String, bool>,
    settle: u8,
    shield_quiet_until: Option<std::time::Instant>,
}

impl ThresholdWatch {
    pub fn reset(&mut self) {
        self.low.clear();
        self.settle = 0;
        self.shield_quiet_until = None;
    }

    pub fn observe(&mut self, snapshot: &Snapshot, settings: &Settings) -> Vec<ThresholdAlert> {
        if (!settings.threshold_alert_enabled && !settings.threshold_voice_enabled) || snapshot.status != "connected" {
            self.settle = 0;
            return Vec::new();
        }
        self.settle = self.settle.saturating_add(1);
        if self.settle < 15 {
            return Vec::new();
        }
        let in_ship = in_ship(snapshot);
        let now = std::time::Instant::now();
        if crate::watch::shields_offline(snapshot) {
            self.shield_quiet_until = Some(now + std::time::Duration::from_secs(8));
        }
        let shield_quiet = self
            .shield_quiet_until
            .map(|until| now < until)
            .unwrap_or(false);
        let checks = [
            ("h2_fuel", settings.alert_h2, "氢燃料偏低", "Hydrogen fuel low", true),
            ("qt_fuel", settings.alert_qt, "量子燃料偏低", "Quantum fuel low", true),
            ("shields", settings.alert_shields, "护盾偏低", "Shields low", true),
            ("hull", settings.alert_hull, "船体偏低", "Hull low", true),
            ("oxygen", settings.alert_oxygen, "氧气偏低", "Oxygen low", false),
        ];
        let mut alerts = Vec::new();
        for (id, limit, zh, en, ship_only) in checks {
            if ship_only && !in_ship {
                continue;
            }
            if id == "shields" && (crate::watch::shields_offline(snapshot) || shield_quiet) {
                self.low.insert(id.to_string(), false);
                continue;
            }
            if (id == "h2_fuel" || id == "qt_fuel") && engines_offline(snapshot) {
                continue;
            }
            let Some(value) = ratio(snapshot, id) else {
                continue;
            };
            let is_low = value <= limit as f64;
            let was_low = self.low.get(id).copied().unwrap_or(false);
            self.low.insert(id.to_string(), is_low);
            if is_low && !was_low {
                alerts.push(ThresholdAlert {
                    id: id.into(),
                    zh: format!("{zh}，当前 {:.0}%", value * 100.0),
                    en: format!("{en}, now {:.0}%", value * 100.0),
                });
            }
        }
        alerts
    }
}

fn engines_offline(snapshot: &Snapshot) -> bool {
    snapshot
        .by_id
        .get("pwr_engines")
        .map(|item| item.text.eq_ignore_ascii_case("OFF"))
        .unwrap_or(false)
}

fn in_ship(snapshot: &Snapshot) -> bool {
    let name = snapshot.vehicle_name.trim();
    snapshot.game_state != "menu" && !name.is_empty() && !matches!(name, "—" | "---" | "UNKNOWN" | "N/I")
}

#[derive(Default)]
pub struct FuelHold {
    h2: Option<crate::snapshot::FieldReading>,
    qt: Option<crate::snapshot::FieldReading>,
}

impl FuelHold {
    pub fn reset(&mut self) {
        *self = Self::default();
    }

    pub fn apply(&mut self, snapshot: &mut Snapshot) {
        let engines_off = snapshot
            .by_id
            .get("pwr_engines")
            .map(|item| item.text.eq_ignore_ascii_case("OFF"))
            .unwrap_or(false);
        hold_fuel(&mut self.h2, snapshot, "h2_fuel", engines_off);
        hold_fuel(&mut self.qt, snapshot, "qt_fuel", engines_off);
    }
}

fn hold_fuel(
    last: &mut Option<crate::snapshot::FieldReading>,
    snapshot: &mut Snapshot,
    id: &str,
    engines_off: bool,
) {
    let Some(current) = snapshot.by_id.get(id).cloned() else {
        return;
    };
    let value = current.number.unwrap_or(0.0);
    if engines_off && value <= 0.0 {
        if let Some(previous) = last.clone() {
            snapshot.by_id.insert(id.to_string(), previous.clone());
            if let Some(field) = snapshot.fields.iter_mut().find(|item| item.id == id) {
                *field = previous;
            }
        }
        return;
    }
    if value > 0.0 {
        *last = Some(current);
    }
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::Settings;
    use crate::snapshot::{FieldReading, Snapshot};
    use std::collections::BTreeMap;

    fn snapshot_with(id: &str, number: f64) -> Snapshot {
        let mut snapshot = Snapshot::default();
        snapshot.status = "connected".into();
        snapshot.game_state = "in_game".into();
        snapshot.vehicle_name = "RSI Aurora Mk I MR".into();
        let reading = FieldReading {
            id: id.into(),
            label: id.into(),
            long_label: id.into(),
            text: format!("{number}"),
            number: Some(number),
            max: Some(1.0),
            group: "test".into(),
        };
        snapshot.by_id = BTreeMap::from([(id.into(), reading)]);
        snapshot
    }

    #[test]
    fn alerts_only_when_crossing_below_threshold() {
        let settings = Settings::default();
        let mut watch = ThresholdWatch::default();
        for _ in 0..15 {
            assert!(watch.observe(&snapshot_with("h2_fuel", 0.8), &settings).is_empty());
        }
        let first = watch.observe(&snapshot_with("h2_fuel", 0.1), &settings);
        assert_eq!(first.len(), 1);
        assert!(watch.observe(&snapshot_with("h2_fuel", 0.1), &settings).is_empty());
    }

    #[test]
    fn engines_off_does_not_treat_zero_fuel_as_low() {
        let settings = Settings::default();
        let mut watch = ThresholdWatch::default();
        let mut snapshot = snapshot_with("h2_fuel", 0.0);
        snapshot.by_id.insert(
            "pwr_engines".into(),
            FieldReading {
                id: "pwr_engines".into(),
                label: "ENG".into(),
                long_label: "Engines".into(),
                text: "OFF".into(),
                number: Some(0.0),
                max: None,
                group: "vehicle".into(),
            },
        );
        for _ in 0..16 {
            assert!(watch.observe(&snapshot, &settings).is_empty());
        }
    }

    #[test]
    fn engines_off_keeps_last_fuel_reading() {
        let mut hold = FuelHold::default();
        let mut full = snapshot_with("h2_fuel", 0.92);
        hold.apply(&mut full);
        let mut off = snapshot_with("h2_fuel", 0.0);
        off.by_id.insert(
            "pwr_engines".into(),
            FieldReading {
                id: "pwr_engines".into(),
                label: "ENG".into(),
                long_label: "Engines".into(),
                text: "OFF".into(),
                number: Some(0.0),
                max: None,
                group: "vehicle".into(),
            },
        );
        hold.apply(&mut off);
        assert_eq!(off.by_id.get("h2_fuel").and_then(|item| item.number), Some(0.92));
    }

    #[test]
    fn ignores_empty_ship_fuel_in_menu() {
        let settings = Settings::default();
        let mut watch = ThresholdWatch::default();
        let mut snapshot = snapshot_with("h2_fuel", 0.0);
        snapshot.game_state = "menu".into();
        snapshot.vehicle_name = "—".into();
        for _ in 0..16 {
            assert!(watch.observe(&snapshot, &settings).is_empty());
        }
    }
}
