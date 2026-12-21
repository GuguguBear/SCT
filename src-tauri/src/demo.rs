use sc_telemetry_proto::v1::*;

pub const DEMO_PASSPHRASE: &str = "sct-demo";

pub fn demo_actions() -> Vec<(&'static str, &'static str)> {
    vec![
        ("v_toggle_landing_system", "flight"),
        ("v_lights", "vehicle"),
        ("v_toggle_all_doors", "vehicle"),
        ("v_toggle_all_doorlocks", "vehicle"),
        ("v_power_toggle", "power"),
        ("v_power_toggle_thrusters", "power"),
        ("v_power_toggle_weapons", "power"),
        ("v_power_toggle_shields", "power"),
        ("v_ifcs_vector_decoupling_toggle", "ifcs"),
        ("v_ifcs_toggle_esp", "ifcs"),
        ("v_ifcs_speed_limiter_toggle", "ifcs"),
        ("v_vtol_toggle", "flight"),
        ("v_master_mode_set_scm", "flight"),
        ("v_master_mode_set_stealth", "flight"),
        ("v_invoke_ping", "scanning"),
        ("v_light_amplification_toggle", "vehicle"),
    ]
}

pub fn demo_frames(count: usize) -> Vec<TelemetryStreamResponse> {
    (0..count).map(demo_frame).collect()
}

fn demo_location(index: usize) -> ActorLocation {
    let slot = (index / 160) % 8;
    let hops: &[(&str, &str)] = match slot {
        0 => &[("stanton", "Stanton"), ("crusader", "Crusader"), ("orison", "Orison")],
        1 => &[("stanton", "Stanton"), ("crusader", "Crusader")],
        2 => &[
            ("stanton", "Stanton"),
            ("crusader", "Crusader"),
            ("port_olisar", "Port Olisar"),
        ],
        3 => &[("stanton", "Stanton"), ("crusader", "Crusader")],
        4 => &[
            ("stanton", "Stanton"),
            ("arccorp", "ArcCorp"),
            ("area18", "Area18"),
        ],
        5 => &[("stanton", "Stanton"), ("hurston", "Hurston")],
        6 => &[
            ("stanton", "Stanton"),
            ("hurston", "Hurston"),
            ("hdms_anderson", "HDMS-Anderson"),
        ],
        _ => &[("stanton", "Stanton"), ("hurston", "Hurston")],
    };
    ActorLocation {
        hierarchy: hops
            .iter()
            .map(|(id, name)| LocationName {
                id: (*id).into(),
                display_name: (*name).into(),
            })
            .collect(),
        jurisdiction: Some(LocationName {
            id: "uee".into(),
            display_name: "UEE".into(),
        }),
        armistice_zone: matches!(slot, 0 | 2 | 4),
    }
}

fn demo_diet(index: usize, healthy: f32) -> f32 {
    match index % 480 {
        0..=239 => healthy,
        240..=319 => 46.0,
        320..=399 => 22.0,
        _ => 8.0,
    }
}

fn demo_frame(index: usize) -> TelemetryStreamResponse {
    let t = index as f32;
    let heading = (t * 1.7) % 360.0;
    let speed = 180.0 + (t / 8.0).sin() * 40.0;
    let altitude = 1250.0 + (t / 11.0).sin() * 80.0;
    let fuel = (0.82 - t * 0.00015).clamp(0.18, 1.0);
    let shields = (0.76 + (t / 20.0).sin() * 0.08).clamp(0.2, 1.0);

    TelemetryStreamResponse {
        header: Some(FrameHeader {
            sequence: index as u64 + 1,
            game_time_unix_ms: 1_779_000_000_000 + index as i64 * 50,
        }),
        game: Some(GameFrame {
            state: GameState::InGame as i32,
            menu_open: false,
            game_mode: "SC_Default".into(),
            debug: Some(GameDebugInfo {
                fps: 72.0 + (t / 9.0).sin() * 4.0,
                frame_time_ms: 13.8,
                main_thread_ms: 6.1,
                render_thread_ms: 5.4,
                gpu_ms: Some(8.2),
                vram: Some(VideoMemory {
                    used_mb: 8120,
                    budget_mb: 12288,
                }),
                network: Some(NetworkStats {
                    ping_ms: 38.0,
                    packet_loss_percent: 0.1,
                    bits_per_second_in: 180_000,
                    bits_per_second_out: 42_000,
                }),
                server: Some(ServerPerformance {
                    fps: 28.4,
                    min_frame_time_ms: 30.0,
                    max_frame_time_ms: 48.0,
                    hitch_count: 1,
                }),
                universe_time_unix_ms: 1_779_000_000_000,
                shard_id: Some("demo-shard".into()),
                shard_name: Some("DEMO".into()),
            }),
        }),
        actor: Some(ActorFrame {
            vitals: Some(ActorVitals {
                health: Some(Gauge {
                    current: 96.0,
                    max: 100.0,
                }),
                oxygen: Some(Gauge {
                    current: 0.98,
                    max: 1.0,
                }),
                hunger: Some(Gauge {
                    current: demo_diet(index, 74.0),
                    max: 100.0,
                }),
                thirst: Some(Gauge {
                    current: demo_diet(index.saturating_add(40), 69.0),
                    max: 100.0,
                }),
                body_temperature: Some(Gauge {
                    current: 36.7,
                    max: 42.0,
                }),
                heart_rate: 78.0 + (t / 15.0).sin() * 4.0,
                gravity: 1.0,
                pressure: 1.0,
                intoxication_level: 0,
            }),
            state: Some(ActorState {
                locomotion: ActorLocomotionState::Seated as i32,
                crew_role: ActorCrewRole::Pilot as i32,
                seat_name: "Pilot Seat".into(),
                uec_balance: 1_284_500,
                operator_mode: Some(ActorOperatorMode::Flight as i32),
                location: Some(demo_location(index)),
                tracked_contract: Some(ActorContract {
                    revision: 1,
                    details: if index == 0 {
                        Some(ContractDetails {
                            contract_id: "demo-haul".into(),
                            title: "Demo Cargo Haul".into(),
                            giver_name: "Ling Family Hauling".into(),
                            current_objective: Some(ContractObjective {
                                text: "Deliver 2/4 boxes to Area18".into(),
                            }),
                            objectives_completed: 1,
                            objectives_total: 3,
                            ends_at_unix_ms: Some(1_779_003_600_000),
                        })
                    } else {
                        None
                    },
                }),
                crime_stat: if (150..190).contains(&(index % 200)) { 2 } else { 0 },
                player_name: "DemoPilot".into(),
            }),
            environment: Some(ActorEnvironment {
                external_temperature: 18.4,
                ambient_radiation_rate: 0.04,
                breathable_atmosphere: true,
            }),
        }),
        vehicle: Some(VehicleFrame {
            state: Some(VehicleState {
                name: "RSI Aurora Mk I MR".into(),
                class_name: "RSI_Aurora_MR".into(),
                manufacturer: "Roberts Space Industries".into(),
                r#type: VehicleType::Spaceship as i32,
                lights_enabled: true,
                doors: Some(VehicleDoorState {
                    open_state: if (50..90).contains(&(index % 200)) {
                        vehicle_door_state::DoorOpenState::Opened as i32
                    } else {
                        vehicle_door_state::DoorOpenState::Closed as i32
                    },
                    lock_state: if (index / 120) % 2 == 0 {
                        vehicle_door_state::DoorLockState::Locked as i32
                    } else {
                        vehicle_door_state::DoorLockState::Unlocked as i32
                    },
                }),
                annunciators: Some(VehicleAnnunciator {
                    pwr: vehicle_annunciator::AnnunciatorState::Nominal as i32,
                    wpn: vehicle_annunciator::AnnunciatorState::Nominal as i32,
                    thr: vehicle_annunciator::AnnunciatorState::Nominal as i32,
                    shld: vehicle_annunciator::AnnunciatorState::Nominal as i32,
                    cool: vehicle_annunciator::AnnunciatorState::Nominal as i32,
                    qdrv: vehicle_annunciator::AnnunciatorState::Off as i32,
                    radr: vehicle_annunciator::AnnunciatorState::Nominal as i32,
                    prox: if (40..70).contains(&(index % 200)) {
                        vehicle_annunciator::AnnunciatorState::MinorOn as i32
                    } else {
                        vehicle_annunciator::AnnunciatorState::Off as i32
                    },
                    hit: if (90..110).contains(&(index % 200)) {
                        vehicle_annunciator::AnnunciatorState::MajorOn as i32
                    } else {
                        vehicle_annunciator::AnnunciatorState::Off as i32
                    },
                    misl: if (130..170).contains(&(index % 200)) {
                        vehicle_annunciator::AnnunciatorState::MajorFlashing as i32
                    } else {
                        vehicle_annunciator::AnnunciatorState::Off as i32
                    },
                }),
                flight: Some(VehicleFlight {
                    state: Some(VehicleFlightState {
                        is_landed: false,
                        gear: Some(if (index / 100) % 2 == 0 {
                            VehicleComponentDeploymentState::Retracted as i32
                        } else {
                            VehicleComponentDeploymentState::Deployed as i32
                        }),
                        vtol: Some(if (index / 80) % 2 == 0 {
                            VehicleComponentDeploymentState::Retracted as i32
                        } else {
                            VehicleComponentDeploymentState::Deployed as i32
                        }),
                        transformation: None,
                    }),
                    settings: Some(VehicleFlightSettings {
                        ifcs_coupled: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        ifcs_esp: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        ifcs_gravity_compensation: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        ifcs_g_safe: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        ifcs_cruise_mode: Some(Availability {
                            enabled: true,
                            active: false,
                        }),
                        ifcs_spacebreak_enables_boost: false,
                        ifcs_speed_limiter: Some(Availability {
                            enabled: true,
                            active: false,
                        }),
                        ifcs_proximity_assist: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        ifcs_proximity_assist_landing: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        ifcs_stability: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        ifcs_core: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        advanced_hud_enabled_scm: true,
                        advanced_hud_enabled_nav: true,
                        advanced_hud_labels: true,
                        course_prediction: false,
                        ifcs_wind_compensation: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        ifcs_g_safe_disabled_by_boost: false,
                        ifcs_command_behaviour: Some(Availability {
                            enabled: true,
                            active: true,
                        }),
                        flight_light_amplification: false,
                    }),
                    instruments: Some(VehicleFlightInstruments {
                        speed,
                        hydrogen_fuel: fuel,
                        quantum_fuel: Some(0.64),
                        g_meter: Some(Gauge {
                            current: 1.1 + (t / 7.0).sin().abs(),
                            max: 4.8,
                        }),
                        boost: Some(VehicleThrusterBoost {
                            engaged: false,
                            output: 0.0,
                            reserves: 0.91,
                            critical: false,
                        }),
                        altitude: Some(altitude),
                        radar_altitude: altitude - 40.0,
                        vertical_speed_indicator: (t / 11.0).cos() * 6.0,
                        atmospheric_density: 0.42,
                        heading,
                    }),
                }),
                power: Some(VehiclePowerState {
                    powerplants: true,
                    engines: true,
                    weapons: true,
                    coolers: true,
                    life_support: true,
                    gravity_generators: true,
                    sensors: true,
                    shield_generators: true,
                    shield_emitters: true,
                }),
                shields: Some(VehicleShields {
                    level: shields,
                    faces: vec![
                        shields,
                        shields * 0.92,
                        if (150..190).contains(&(index % 200)) { 0.32 } else { shields * 0.88 },
                        shields * 0.95,
                    ],
                }),
                health: Some(0.97),
                master_mode: Some(VehicleMasterModeState {
                    mode: VehicleMasterMode::Navigation as i32,
                    spooled: true,
                }),
                quantum_travel: Some(VehicleQuantumTravel {
                    state: QuantumTravelState::Idle as i32,
                    spool_ratio: 0.0,
                    calibration_ratio: 0.0,
                    destination: None,
                    eta_seconds: None,
                    remaining_distance_m: None,
                }),
            }),
        }),
        weapons: Some(WeaponsFrame {
            settings: Some(WeaponsSettings {
                fallback_convergence_distance: true,
                magnified_ui: false,
                precision_lines: true,
                staggered_fire: false,
                use_lag_pips: true,
                use_single_pips: false,
                use_fading_pips: true,
                gimbals_locked: false,
            }),
            preset_index: 0,
            preset_name: "All Weapons".into(),
            weapons: vec![
                WeaponState {
                    name: "CF-227 Badger Laser Repeater".into(),
                    is_powered: true,
                    ready_to_fire: true,
                    contained_in_preset: true,
                },
                WeaponState {
                    name: "CF-227 Badger Laser Repeater".into(),
                    is_powered: true,
                    ready_to_fire: true,
                    contained_in_preset: true,
                },
            ],
            countermeasures: vec![
                Countermeasures {
                    r#type: countermeasures::CountermeasureType::Decoy as i32,
                    amount: 12,
                },
                Countermeasures {
                    r#type: countermeasures::CountermeasureType::Noise as i32,
                    amount: 8,
                },
            ],
        }),
        events: Some(EventsFrame { events: vec![] }),
        force_feedback: None,
        turret: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::snapshot::from_frame;

    #[test]
    fn demo_frame_fills_core_catalog_fields() {
        let frame = demo_frame(0);
        let snapshot = from_frame(&frame, "connected", None, true, false, None, vec![]);
        assert_eq!(snapshot.player_name, "DemoPilot");
        assert!(
            snapshot.by_id.get("speed").unwrap().text.contains("km/h")
                || snapshot.by_id.get("speed").unwrap().number.is_some()
        );
        assert_ne!(snapshot.by_id.get("h2_fuel").unwrap().text, "—");
        assert_ne!(snapshot.by_id.get("health").unwrap().text, "—");
        assert_eq!(snapshot.game_state, "in_game");
        assert_eq!(snapshot.location, "Orison");
        assert!(snapshot.location_path.contains("Crusader"));
    }

    #[test]
    fn demo_route_reaches_station_city_and_poi() {
        let station = crate::location::arrival_from(&crate::location::hops_from(Some(&demo_frame(320))));
        let city = crate::location::arrival_from(&crate::location::hops_from(Some(&demo_frame(640))));
        let poi = crate::location::arrival_from(&crate::location::hops_from(Some(&demo_frame(960))));
        assert_eq!(station.unwrap().kind, "station");
        assert_eq!(city.unwrap().kind, "city");
        assert_eq!(poi.unwrap().kind, "poi");
    }

    #[tokio::test]
    async fn demo_mock_streams_frames_to_client() {
        use sc_telemetry_client::{stream, Passphrase};
        use sc_telemetry_mock::MockServer;
        use std::time::Duration;

        let mock = MockServer::builder()
            .frames(demo_frames(8))
            .interval(Duration::from_millis(20))
            .passphrase(DEMO_PASSPHRASE)
            .actions(demo_actions())
            .start()
            .await;
        let (senders, receivers) = stream::channels();
        let task = stream::spawn(
            stream::Dial {
                addr: mock.addr().to_string(),
                passphrase: Passphrase::parse(DEMO_PASSPHRASE).unwrap(),
                after_rejection: false,
                fast_until: None,
            },
            senders,
        );

        let deadline = tokio::time::Instant::now() + Duration::from_secs(3);
        let mut saw_frame = false;
        while tokio::time::Instant::now() < deadline {
            if receivers.frames.borrow().is_some() {
                saw_frame = true;
                break;
            }
            tokio::time::sleep(Duration::from_millis(50)).await;
        }
        let status = format!("{:?}", *receivers.status.borrow());
        task.abort();
        mock.shutdown().await;
        assert!(saw_frame, "no frame received, status={status}");
    }
}
