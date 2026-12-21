use crate::settings::Settings;
use crate::snapshot::Snapshot;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Clone, Debug, Serialize)]
pub struct DietAlert {
    pub id: String,
    pub level: String,
    pub ratio: f64,
    pub zh: String,
    pub en: String,
    pub voice_zh: String,
    pub voice_en: String,
}

#[derive(Default)]
pub struct DietWatch {
    levels: BTreeMap<String, u8>,
    settle: u8,
}

impl DietWatch {
    pub fn reset(&mut self) {
        self.levels.clear();
        self.settle = 0;
    }

    pub fn observe(&mut self, snapshot: &Snapshot, settings: &Settings) -> (Vec<DietAlert>, Vec<DietAlert>) {
        if (!settings.diet_alert_enabled && !settings.diet_voice_enabled) || (snapshot.status != "connected" && !snapshot.demo) {
            self.settle = 0;
            self.levels.clear();
            return (Vec::new(), Vec::new());
        }
        if snapshot.game_state == "menu" {
            self.settle = 0;
            self.levels.clear();
            return (Vec::new(), Vec::new());
        }
        self.settle = self.settle.saturating_add(1);
        if self.settle < 8 {
            return (Vec::new(), Vec::new());
        }

        let mut current = Vec::new();
        let mut spoken = Vec::new();
        for (id, zh_name, en_name) in [("hunger", "饥饿", "Hunger"), ("thirst", "口渴", "Thirst")] {
            let Some(ratio) = ratio(snapshot, id) else {
                self.levels.remove(id);
                continue;
            };
            let level = grade(ratio, settings);
            let previous = self.levels.get(id).copied().unwrap_or(0);
            self.levels.insert(id.to_string(), level);
            if level == 0 {
                continue;
            }
            let alert = alert_for(id, zh_name, en_name, level, ratio);
            if level > previous {
                spoken.push(alert.clone());
            }
            current.push(alert);
        }
        current.sort_by(|a, b| rank(&b.level).cmp(&rank(&a.level)).then(a.id.cmp(&b.id)));
        (current, spoken)
    }
}

fn grade(ratio: f64, settings: &Settings) -> u8 {
    if ratio <= settings.diet_critical as f64 {
        3
    } else if ratio <= settings.diet_warn as f64 {
        2
    } else if ratio <= settings.diet_notice as f64 {
        1
    } else {
        0
    }
}

fn rank(level: &str) -> u8 {
    match level {
        "critical" => 3,
        "warn" => 2,
        "notice" => 1,
        _ => 0,
    }
}

fn level_name(level: u8) -> &'static str {
    match level {
        3 => "critical",
        2 => "warn",
        _ => "notice",
    }
}

fn alert_for(id: &str, zh_name: &str, en_name: &str, level: u8, ratio: f64) -> DietAlert {
    let pct = (ratio * 100.0).round();
    let (zh_level, en_level) = match level {
        3 => ("告急", "critical"),
        2 => ("警告", "warning"),
        _ => ("提示", "notice"),
    };
    DietAlert {
        id: id.into(),
        level: level_name(level).into(),
        ratio,
        zh: format!("{zh_name}{zh_level}，当前 {pct:.0}%"),
        en: format!("{en_name} {en_level}, now {pct:.0}%"),
        voice_zh: format!("{zh_name}{zh_level}，当前百分之{pct:.0}"),
        voice_en: format!("{en_name} {en_level}, now {pct:.0} percent"),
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
    if (0.0..=100.0).contains(&value) {
        return Some((value / 100.0).clamp(0.0, 1.0));
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::Settings;
    use crate::snapshot::{FieldReading, Snapshot};
    use std::collections::BTreeMap;

    fn snapshot_with(hunger: f64, thirst: f64) -> Snapshot {
        let mut snapshot = Snapshot::default();
        snapshot.status = "connected".into();
        snapshot.game_state = "in_game".into();
        snapshot.by_id = BTreeMap::from([
            ("hunger".into(), reading("hunger", hunger)),
            ("thirst".into(), reading("thirst", thirst)),
        ]);
        snapshot
    }

    fn reading(id: &str, number: f64) -> FieldReading {
        FieldReading {
            id: id.into(),
            label: id.into(),
            long_label: id.into(),
            text: format!("{number}"),
            number: Some(number),
            max: Some(100.0),
            group: "pilot".into(),
        }
    }

    fn primed(watch: &mut DietWatch, settings: &Settings) {
        for _ in 0..8 {
            let _ = watch.observe(&snapshot_with(80.0, 80.0), settings);
        }
    }

    #[test]
    fn grades_notice_warn_and_critical() {
        let settings = Settings::default();
        let mut watch = DietWatch::default();
        primed(&mut watch, &settings);
        let (notice, spoken) = watch.observe(&snapshot_with(45.0, 80.0), &settings);
        assert_eq!(notice[0].level, "notice");
        assert_eq!(spoken.len(), 1);
        let (warn, spoken) = watch.observe(&snapshot_with(20.0, 80.0), &settings);
        assert_eq!(warn[0].level, "warn");
        assert_eq!(spoken.len(), 1);
        let (critical, spoken) = watch.observe(&snapshot_with(8.0, 80.0), &settings);
        assert_eq!(critical[0].level, "critical");
        assert_eq!(spoken.len(), 1);
        let (_, spoken) = watch.observe(&snapshot_with(8.0, 80.0), &settings);
        assert!(spoken.is_empty());
    }

    #[test]
    fn custom_thresholds_are_used() {
        let mut settings = Settings::default();
        settings.diet_notice = 0.60;
        settings.diet_warn = 0.40;
        settings.diet_critical = 0.15;
        let mut watch = DietWatch::default();
        primed(&mut watch, &settings);
        let (alerts, _) = watch.observe(&snapshot_with(55.0, 90.0), &settings);
        assert_eq!(alerts[0].level, "notice");
        let (alerts, _) = watch.observe(&snapshot_with(35.0, 90.0), &settings);
        assert_eq!(alerts[0].level, "warn");
    }
}
