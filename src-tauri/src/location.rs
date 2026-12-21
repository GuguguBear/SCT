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
    last_ids: Vec<String>,
}

impl ArrivalTracker {
    pub fn reset(&mut self) {
        self.last_ids.clear();
    }

    pub fn observe(&mut self, hops: &[LocationHop], alert: Option<ArrivalAlert>) -> Option<ArrivalAlert> {
        let ids: Vec<String> = hops
            .iter()
            .map(|hop| hop.id.trim().to_string())
            .filter(|id| !id.is_empty() && id != "—")
            .collect();
        let Some(leaf) = ids.last().cloned() else {
            return None;
        };
        let first = self.last_ids.is_empty();
        let previous = self.last_ids.clone();
        self.last_ids = ids;
        if first || previous.last() == Some(&leaf) {
            return None;
        }
        // Leaving a site shortens the path back to a parent that was already
        // under the ship. That is a departure, not a new arrival.
        if previous.iter().any(|id| id == &leaf) {
            return None;
        }
        alert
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

pub fn arrival_kinds() -> &'static [&'static str] {
    &["system", "star", "planet", "moon", "city", "station", "jump", "poi"]
}

pub fn classify(name: &str, id: &str) -> Option<(&'static str, &'static str, &'static str)> {
    let id_key = id.trim();
    if id_key.is_empty() && name.trim().is_empty() {
        return None;
    }
    if is_system(name, id) {
        Some(("system", "星系", "SYSTEM"))
    } else if is_star(name, id) {
        Some(("star", "恒星", "STAR"))
    } else if is_moon(name, id) {
        Some(("moon", "卫星", "MOON"))
    } else if is_planet(name, id) {
        Some(("planet", "行星", "PLANET"))
    } else {
        let key = place_key(name, id);
        if is_city(&key) {
            Some(("city", "主城", "CITY"))
        } else if is_station(&key) {
            Some(("station", "空间站", "STATION"))
        } else if is_jump(&key) {
            Some(("jump", "跳点", "JUMP POINT"))
        } else {
            Some(("poi", "兴趣点", "POINT OF INTEREST"))
        }
    }
}

pub fn arrival_from(hops: &[LocationHop]) -> Option<ArrivalAlert> {
    let last = hops.last()?;
    let (kind, kind_zh, kind_en) = classify(&last.name, &last.id)?;
    let (name_zh, name_en) = place_names(&last.name, &last.id);
    let path = hops
        .iter()
        .map(|hop| path_name(&hop.name))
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

fn place_key(name: &str, id: &str) -> String {
    let (zh, en) = split_place_name(name);
    format!("{zh} {en} {id}").to_ascii_lowercase()
}

fn path_name(name: &str) -> String {
    name.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn place_names(name: &str, id: &str) -> (String, String) {
    let (zh, en) = split_place_name(name);
    let name_zh = if has_cjk(&zh) {
        zh
    } else {
        known_chinese(&en, id).unwrap_or(zh)
    };
    (name_zh, en)
}

fn split_place_name(name: &str) -> (String, String) {
    let trimmed = name.trim();
    if let Some((left, right)) = trimmed.split_once('\n') {
        let left = left.trim();
        let right = right.trim();
        if has_cjk(left) && !right.is_empty() {
            return (left.to_owned(), right.to_owned());
        }
        if has_cjk(right) && !left.is_empty() {
            return (right.to_owned(), left.to_owned());
        }
    }
    if let Some((zh, en)) = split_mixed_line(trimmed) {
        return (zh, en);
    }
    (trimmed.to_owned(), trimmed.to_owned())
}

fn split_mixed_line(name: &str) -> Option<(String, String)> {
    if !has_cjk(name) {
        return None;
    }
    let chars: Vec<char> = name.chars().collect();
    let mut seen_cjk = false;
    let mut index = 0;
    while index < chars.len() {
        let ch = chars[index];
        if is_cjk(ch) {
            seen_cjk = true;
            index += 1;
            continue;
        }
        if seen_cjk && ch.is_ascii_alphabetic() {
            let rest: String = chars[index..].iter().collect();
            let first = rest.split_whitespace().next().unwrap_or("");
            let words = rest.split_whitespace().count();
            if words >= 2 && first.chars().all(|item| item.is_ascii_alphabetic()) {
                let zh = chars[..index].iter().collect::<String>().trim().to_owned();
                let en = rest.trim().to_owned();
                if !zh.is_empty() && !en.is_empty() {
                    return Some((zh, en));
                }
            }
        }
        index += 1;
    }
    None
}

fn has_cjk(text: &str) -> bool {
    text.chars().any(is_cjk)
}

fn is_cjk(ch: char) -> bool {
    ('\u{4e00}'..='\u{9fff}').contains(&ch)
}

fn place_token(name: &str, id: &str) -> (String, String) {
    let (_, en) = split_place_name(name);
    (id.trim().to_ascii_lowercase(), en.to_ascii_lowercase())
}

fn is_system(name: &str, id: &str) -> bool {
    let (id_key, name_key) = place_token(name, id);
    id_key.ends_with("solarsystem")
        || matches!(id_key.as_str(), "stanton" | "pyro" | "nyx")
        || matches!(name_key.as_str(), "stanton" | "pyro" | "nyx" | "stanton system" | "pyro system" | "nyx system")
}

fn is_star(name: &str, id: &str) -> bool {
    let (id_key, name_key) = place_token(name, id);
    id_key.ends_with("star") || name_key.ends_with(" star")
}

fn is_moon(name: &str, id: &str) -> bool {
    let (id_key, name_key) = place_token(name, id);
    body_id_kind(&id_key) == Some("moon")
        || matches!(
            name_key.as_str(),
            "daymar" | "yela" | "cellin" | "wala" | "lyria" | "arial" | "aberdeen" | "magda" | "ita"
                | "calliope" | "clio" | "euterpe" | "delamar"
        )
        || name_key.contains("(daymar)")
        || name_key.contains("(yela)")
        || name_key.contains("(cellin)")
}

fn is_planet(name: &str, id: &str) -> bool {
    let (id_key, name_key) = place_token(name, id);
    body_id_kind(&id_key) == Some("planet")
        || matches!(
            name_key.as_str(),
            "crusader" | "hurston" | "arccorp" | "microtech"
        )
        || name_key.contains("(crusader)")
        || name_key.contains("(hurston)")
        || name_key.contains("(arccorp)")
        || name_key.contains("(microtech)")
}

fn body_id_kind(id: &str) -> Option<&'static str> {
    let mut chars = id.chars().peekable();
    let mut letters = 0usize;
    while chars.peek().is_some_and(|ch| ch.is_ascii_alphabetic()) {
        chars.next();
        letters += 1;
    }
    let prefix: String = id.chars().take(letters).collect();
    if !matches!(prefix.as_str(), "stanton" | "pyro" | "nyx") {
        return None;
    }
    let mut digits = 0usize;
    while chars.peek().is_some_and(|ch| ch.is_ascii_digit()) {
        chars.next();
        digits += 1;
    }
    if digits == 0 {
        return None;
    }
    let rest: String = chars.collect();
    if rest.is_empty() {
        Some("planet")
    } else if rest.len() == 1 && rest.chars().all(|ch| ch.is_ascii_alphabetic()) {
        Some("moon")
    } else {
        None
    }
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

fn is_jump(key: &str) -> bool {
    key.contains("jump point") || key.contains("jumppoint") || key.contains("jump gate")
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

fn known_chinese(name: &str, id: &str) -> Option<String> {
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
        ("hdms-anderson", "安德森前哨"),
        ("hdms anderson", "安德森前哨"),
    ];
    MAP.iter()
        .find(|(needle, _)| key.contains(needle))
        .map(|(_, zh)| (*zh).to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_city_station_and_poi() {
        assert_eq!(classify("Orison", "orison").unwrap().0, "city");
        assert_eq!(classify("Port Olisar", "port_olisar").unwrap().0, "station");
        assert_eq!(classify("HDMS-Anderson", "hdms_anderson").unwrap().0, "poi");
        assert_eq!(classify("Kudre Ore Mine", "Stanton2b_KudreOre").unwrap().0, "poi");
        assert_eq!(classify("Crusader", "crusader").unwrap().0, "planet");
        assert_eq!(classify("戴玛尔 (Daymar)", "Stanton2b").unwrap().0, "moon");
        assert_eq!(classify("斯坦顿星系", "StantonSolarSystem").unwrap().0, "system");
        assert_eq!(classify("斯坦顿 (Stanton)", "StantonStar").unwrap().0, "star");
        assert_eq!(classify("Stanton Jump Point", "jump_stanton_pyro").unwrap().0, "jump");
    }

    #[test]
    fn mining_facility_keeps_its_own_name() {
        let hops = vec![
            LocationHop { id: "StantonSolarSystem".into(), name: "斯坦顿星系".into() },
            LocationHop { id: "StantonStar".into(), name: "斯坦顿 (Stanton)".into() },
            LocationHop { id: "Stanton2".into(), name: "十字军 (Crusader)".into() },
            LocationHop { id: "Stanton2b".into(), name: "戴玛尔 (Daymar)".into() },
            LocationHop {
                id: "Stanton2b_ShubinMining_SCD1".into(),
                name: "舒宾采矿设施 SCD-1\nShubin Mining Facility SCD-1".into(),
            },
        ];
        let alert = arrival_from(&hops).expect("facility arrival");
        assert_eq!(alert.kind, "poi");
        assert_eq!(alert.name_zh, "舒宾采矿设施 SCD-1");
        assert_eq!(alert.name_en, "Shubin Mining Facility SCD-1");
        assert!(!alert.name_zh.contains("斯坦顿"));
    }

    #[test]
    fn unknown_outpost_still_announces_with_game_name() {
        let hops = vec![
            LocationHop { id: "Stanton1".into(), name: "Hurston".into() },
            LocationHop { id: "Stanton1_RayariAnvik".into(), name: "Rayari Anvik Research Outpost".into() },
        ];
        let alert = arrival_from(&hops).expect("outpost arrival");
        assert_eq!(alert.kind, "poi");
        assert_eq!(alert.name_en, "Rayari Anvik Research Outpost");
    }

    #[test]
    fn planet_and_moon_hops_announce_their_own_kind() {
        let planet = vec![
            LocationHop { id: "StantonSolarSystem".into(), name: "Stanton System".into() },
            LocationHop { id: "Stanton2".into(), name: "Crusader".into() },
        ];
        let moon = vec![
            LocationHop { id: "StantonSolarSystem".into(), name: "Stanton System".into() },
            LocationHop { id: "Stanton2".into(), name: "Crusader".into() },
            LocationHop { id: "Stanton2b".into(), name: "Daymar".into() },
        ];
        assert_eq!(arrival_from(&planet).unwrap().kind, "planet");
        assert_eq!(arrival_from(&moon).unwrap().kind, "moon");
        assert_eq!(arrival_from(&moon).unwrap().name_en, "Daymar");
    }

    #[test]
    fn skips_first_observation_then_announces_change() {
        let mut tracker = ArrivalTracker::default();
        let hops = vec![LocationHop {
            id: "orison".into(),
            name: "Orison".into(),
        }];
        let alert = arrival_from(&hops);
        assert!(tracker.observe(&hops, alert.clone()).is_none());
        let next = vec![LocationHop {
            id: "port_olisar".into(),
            name: "Port Olisar".into(),
        }];
        let announced = tracker.observe(&next, arrival_from(&next));
        assert_eq!(announced.unwrap().kind, "station");
    }

    #[test]
    fn leaving_a_site_does_not_announce_the_moon_again() {
        let mut tracker = ArrivalTracker::default();
        let moon = vec![
            LocationHop { id: "StantonSolarSystem".into(), name: "Stanton".into() },
            LocationHop { id: "Stanton2".into(), name: "Crusader".into() },
            LocationHop { id: "Stanton2b".into(), name: "Daymar".into() },
        ];
        let site = {
            let mut hops = moon.clone();
            hops.push(LocationHop {
                id: "Stanton2b_ShubinMining_SCD1".into(),
                name: "Shubin Mining Facility SCD-1".into(),
            });
            hops
        };
        assert!(tracker.observe(&moon, arrival_from(&moon)).is_none());
        let arrived = tracker.observe(&site, arrival_from(&site)).expect("site arrival");
        assert_eq!(arrived.name_en, "Shubin Mining Facility SCD-1");
        assert!(tracker.observe(&moon, arrival_from(&moon)).is_none());
        let other = vec![
            LocationHop { id: "StantonSolarSystem".into(), name: "Stanton".into() },
            LocationHop { id: "Stanton2".into(), name: "Crusader".into() },
            LocationHop { id: "Stanton2a".into(), name: "Yela".into() },
        ];
        let next = tracker.observe(&other, arrival_from(&other)).expect("new moon");
        assert_eq!(next.name_en, "Yela");
    }
}
