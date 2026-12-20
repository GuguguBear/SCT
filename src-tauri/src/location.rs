use sc_telemetry_proto::v1::TelemetryStreamResponse;
use serde::Serialize;

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct LocationHop {
    pub id: String,
    pub name: String,
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct ArrivalAlert {
    pub kind: String,
    pub kind_zh: String,
    pub kind_en: String,
    pub name_zh: String,
    pub name_en: String,
    pub location_id: String,
    pub path: String,
    pub voice: String,
    pub voice_zh: String,
    pub voice_en: String,
}

#[derive(Clone, Debug, Default)]
pub struct ArrivalTracker {
    last_id: Option<String>,
}

impl ArrivalTracker {
    pub fn reset(&mut self) {
        self.last_id = None;
    }

    pub fn observe(&mut self, snapshot_id: Option<&str>, alert: Option<ArrivalAlert>) -> Option<ArrivalAlert> {
        let Some(id) = snapshot_id.filter(|value| !value.is_empty() && *value != "—") else {
            return None;
        };
        let changed = self.last_id.as_deref() != Some(id);
        let first = self.last_id.is_none();
        self.last_id = Some(id.to_owned());
        if changed && !first {
            alert
        } else {
            None
        }
    }
}

pub fn hops_from(frame_or_empty: Option<&TelemetryStreamResponse>) -> Vec<LocationHop> {
    frame_or_empty
        .and_then(|frame| frame.actor.as_ref())
        .and_then(|actor| actor.state.as_ref())
        .and_then(|state| state.location.as_ref())
        .map(|location| {
            location
                .hierarchy
                .iter()
                .map(|hop| LocationHop {
                    id: hop.id.clone(),
                    name: if hop.display_name.is_empty() {
                        hop.id.clone()
                    } else {
                        hop.display_name.clone()
                    },
                })
                .collect()
        })
        .unwrap_or_default()
}

pub fn classify(name: &str, id: &str) -> Option<(&'static str, &'static str, &'static str)> {
    let key = format!("{} {}", name, id).to_ascii_lowercase();
    if is_city(&key) {
        Some(("city", "主城", "CITY"))
    } else if is_station(&key) {
        Some(("station", "空间站", "STATION"))
    } else if is_poi(&key) {
        Some(("poi", "兴趣点", "POINT OF INTEREST"))
    } else {
        None
    }
}

pub fn arrival_from(hops: &[LocationHop]) -> Option<ArrivalAlert> {
    let last = hops.last()?;
    let (kind, kind_zh, kind_en) = classify(&last.name, &last.id)?;
    let name_zh = chinese_name(&last.name, &last.id);
    let name_en = last.name.clone();
    let path = hops
        .iter()
        .map(|hop| hop.name.as_str())
        .collect::<Vec<_>>()
        .join(" / ");
    Some(ArrivalAlert {
        kind: kind.into(),
        kind_zh: kind_zh.into(),
        kind_en: kind_en.into(),
        voice: format!("已抵达{}。Arrived at {}.", name_zh, name_en),
        voice_zh: format!("已抵达{}。", name_zh),
        voice_en: format!("Arrived at {}.", name_en),
        name_zh,
        name_en,
        location_id: last.id.clone(),
        path,
    })
}

fn is_city(key: &str) -> bool {
    const CITIES: &[&str] = &[
        "orison",
        "area18",
        "area 18",
        "lorville",
        "new babbage",
        "newbabbage",
    ];
    CITIES.iter().any(|city| key.contains(city))
}

fn is_station(key: &str) -> bool {
    const HINTS: &[&str] = &[
        "station",
        "port olisar",
        "everus",
        "baijini",
        "seraphim",
        "grim hex",
        "grimhex",
        "rest stop",
        "r&r",
        "gateway",
        "harbor",
        "harbour",
        "-l1",
        "-l2",
        "-l3",
        "-l4",
        "-l5",
        "lagrange",
    ];
    HINTS.iter().any(|hint| key.contains(hint))
}

fn is_poi(key: &str) -> bool {
    const HINTS: &[&str] = &[
        "outpost",
        "hdms",
        "hdsf",
        "shubin",
        "rayari",
        "cave",
        "wreck",
        "derelict",
        "jumptown",
        "kareah",
        "security post",
        "mining",
        "data center",
        "farm",
        "aid shelter",
        "orphanage",
        "spk",
        "depot",
        "settlement",
        "point of interest",
    ];
    HINTS.iter().any(|hint| key.contains(hint))
}

fn chinese_name(name: &str, id: &str) -> String {
    let key = format!("{} {}", name, id).to_ascii_lowercase();
    const MAP: &[(&str, &str)] = &[
        ("orison", "奥里森"),
        ("area18", "18区"),
        ("area 18", "18区"),
        ("lorville", "洛维尔"),
        ("new babbage", "新巴贝奇"),
        ("port olisar", "奥丽莎港"),
        ("everus harbor", "埃弗勒斯港"),
        ("baijini point", "拜基尼点"),
        ("seraphim", "六翼天使空间站"),
        ("grim hex", "格林 HEX"),
        ("stanton", "斯坦顿"),
        ("crusader", "十字军"),
        ("hurston", "赫斯顿"),
        ("arccorp", "弧光集团"),
        ("microtech", "微科星"),
        ("hdms-anderson", "安德森前哨"),
    ];
    for (needle, zh) in MAP {
        if key.contains(needle) {
            return (*zh).into();
        }
    }
    name.to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_city_station_and_poi() {
        assert_eq!(classify("Orison", "orison").unwrap().0, "city");
        assert_eq!(classify("Port Olisar", "port_olisar").unwrap().0, "station");
        assert_eq!(classify("HDMS-Anderson", "hdms_anderson").unwrap().0, "poi");
        assert!(classify("Crusader", "crusader").is_none());
    }

    #[test]
    fn skips_first_observation_then_announces_change() {
        let mut tracker = ArrivalTracker::default();
        let hops = vec![LocationHop {
            id: "orison".into(),
            name: "Orison".into(),
        }];
        let alert = arrival_from(&hops);
        assert!(tracker.observe(Some("orison"), alert.clone()).is_none());
        let next = vec![LocationHop {
            id: "port_olisar".into(),
            name: "Port Olisar".into(),
        }];
        let announced = tracker.observe(Some("port_olisar"), arrival_from(&next));
        assert_eq!(announced.unwrap().kind, "station");
    }
}
