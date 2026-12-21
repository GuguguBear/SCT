use crate::snapshot::Snapshot;
use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
pub struct BoardAlert {
    pub ship: String,
    pub role: String,
    pub mode: String,
    pub path: String,
    pub voice_zh: String,
    pub voice_en: String,
}

#[derive(Default)]
pub struct BoardWatch {
    ship: Option<String>,
    empty_streak: u8,
}

impl BoardWatch {
    pub fn reset(&mut self) {
        *self = Self::default();
    }

    pub fn observe(&mut self, snapshot: &Snapshot) -> Option<BoardAlert> {
        if snapshot.status != "connected" && !snapshot.demo {
            return None;
        }
        match ship_name(snapshot) {
            Some(name) => {
                self.empty_streak = 0;
                if self.ship.as_deref() == Some(name.as_str()) {
                    return None;
                }
                self.ship = Some(name.clone());
                Some(alert_for(snapshot, &name))
            }
            None => {
                self.empty_streak = self.empty_streak.saturating_add(1);
                if self.empty_streak >= 8 {
                    self.ship = None;
                }
                None
            }
        }
    }
}

fn ship_name(snapshot: &Snapshot) -> Option<String> {
    let name = snapshot.vehicle_name.trim();
    if name.is_empty() || matches!(name, "—" | "---" | "UNKNOWN" | "N/I") {
        None
    } else {
        Some(name.to_string())
    }
}

fn clean(value: &str) -> String {
    let text = value.trim();
    if text.is_empty() || matches!(text, "—" | "---" | "UNKNOWN" | "N/I") {
        String::new()
    } else {
        text.to_string()
    }
}

fn alert_for(snapshot: &Snapshot, ship: &str) -> BoardAlert {
    let role = clean(&snapshot.crew_role);
    let mode = clean(&snapshot.operator_mode);
    BoardAlert {
        ship: ship.to_string(),
        role: role.clone(),
        mode: mode.clone(),
        path: snapshot.location_path.clone(),
        voice_zh: format!("已进入{ship}"),
        voice_en: format!("Entered {ship}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::snapshot::Snapshot;

    fn snap(ship: &str) -> Snapshot {
        Snapshot {
            status: "connected".into(),
            vehicle_name: ship.into(),
            crew_role: "Pilot".into(),
            operator_mode: "Flight".into(),
            location_path: "Stanton / Crusader".into(),
            ..Snapshot::default()
        }
    }

    #[test]
    fn announces_first_ship_and_ignores_repeat() {
        let mut watch = BoardWatch::default();
        let first = watch.observe(&snap("RSI Aurora Mk I MR")).expect("board");
        assert_eq!(first.ship, "RSI Aurora Mk I MR");
        assert!(watch.observe(&snap("RSI Aurora Mk I MR")).is_none());
    }

    #[test]
    fn ignores_brief_dropout_then_announces_new_ship() {
        let mut watch = BoardWatch::default();
        watch.observe(&snap("RSI Aurora Mk I MR"));
        for _ in 0..3 {
            assert!(watch.observe(&snap("—")).is_none());
        }
        assert!(watch.observe(&snap("RSI Aurora Mk I MR")).is_none());
        for _ in 0..8 {
            watch.observe(&snap("—"));
        }
        let next = watch.observe(&snap("Drake Cutlass Black")).expect("new ship");
        assert_eq!(next.voice_zh, "已进入Drake Cutlass Black");
    }
}
