export type FieldReading = {
  id: string;
  label: string;
  long_label: string;
  text: string;
  number: number | null;
  max: number | null;
  group: string;
};

export type ActionInfo = {
  action_name: string;
  category: string;
  holdable: boolean;
};

export type ContractInfo = {
  title: string;
  giver_name: string;
  objective: string;
  completed: number;
  total: number;
};

export type LocationHop = {
  id: string;
  name: string;
};

export type Snapshot = {
  status: string;
  last_error: string | null;
  demo: boolean;
  sequence: number | null;
  game_state: string;
  menu_open: boolean;
  locomotion: string;
  crew_role: string;
  operator_mode: string;
  player_name: string;
  location: string;
  location_id: string;
  location_path: string;
  location_hops: LocationHop[];
  armistice: boolean;
  vehicle_name: string;
  dead: boolean;
  contract: ContractInfo | null;
  fields: FieldReading[];
  by_id: Record<string, FieldReading>;
  actions: ActionInfo[];
};

export type SettingsView = {
  endpoint: string;
  passphrase_set: boolean;
  ai_mode: "local" | "cloud";
  local_base_url: string;
  local_model: string;
  cloud_provider: string;
  cloud_base_url: string;
  cloud_api_key_set: boolean;
  cloud_model: string;
  share_telemetry_with_cloud: boolean;
  voice_enabled: boolean;
  speak_replies: boolean;
  callout_lang: "ui" | "zh" | "en" | "both";
  callout_items: string[];
  overlay_enabled: boolean;
  overlay_click_through: boolean;
  overlay_locked: boolean;
  overlay_x: number;
  overlay_y: number;
  overlay_width: number;
  overlay_height: number;
  hud_opacity: number;
  hud_snap_enabled: boolean;
  hud_snap_mode: "edge" | "mutual" | "both";
  arrival_alert_enabled: boolean;
  arrival_kinds: string[];
  arrival_voice_enabled: boolean;
  arrival_voice_mode: "both" | "zh" | "en";
  arrival_voice_zh: string;
  arrival_voice_en: string;
  arrival_voice_rate: number;
  arrival_voice_volume: number;
  voice_profile: "ai" | "raw";
  voice_fx: number;
  voice_pitch: number;
  voice_style: string;
  voice_blend_zh: string;
  voice_blend_en: string;
  voice_blend: number;
  voice_chorus: number;
  voice_metal: number;
  voice_cabin: number;
  voice_bright: number;
  arrival_panel_width: number;
  arrival_panel_height: number;
  arrival_alert_style: "panel" | "holo" | "banner" | "nav";
  threat_alert_enabled: boolean;
  threat_alert_style: "panel" | "holo";
  threat_voice_enabled: boolean;
  state_voice_enabled: boolean;
  state_voice_items: string[];
  board_alert_enabled: boolean;
  board_alert_style: "panel" | "holo" | "banner" | "nav";
  board_voice_enabled: boolean;
  door_alert_enabled: boolean;
  auto_update_enabled: boolean;
  lan_enabled: boolean;
  lan_port: number;
  lan_pin: string;
  lan_urls: string[];
  ui_language: "en" | "de" | "ko" | "ja" | "ru" | "zh-CN" | "zh-TW";
  ui_theme: "bridge" | "day" | "night" | "industrial" | "dos" | "lime";
  setup_done: boolean;
  auto_reconnect: boolean;
  overlay_fields: string[];
  overlay_style: "panel" | "compact" | "holo" | "strip";
  quick_actions: string[];
  favorites_hotkey: string;
  favorites_menu_style: "wheel" | "dial" | "popup";
  threshold_alert_enabled: boolean;
  threshold_voice_enabled: boolean;
  alert_h2: number;
  alert_qt: number;
  alert_shields: number;
  alert_hull: number;
  alert_oxygen: number;
  diet_alert_enabled: boolean;
  diet_voice_enabled: boolean;
  diet_notice: number;
  diet_warn: number;
  diet_critical: number;
};

export type FlightEvent = {
  at_ms: number;
  kind: string;
  zh: string;
  en: string;
};

export type FlightSummary = {
  started_ms: number | null;
  events: FlightEvent[];
  fuel_start: number | null;
  fuel_end: number | null;
  location: string;
  contract: string;
};

export type DietAlert = {
  id: string;
  level: string;
  ratio: number;
  zh: string;
  en: string;
  voice_zh: string;
  voice_en: string;
};

export type ThresholdAlert = {
  id: string;
  zh: string;
  en: string;
};

export type AiProvider = {
  id: string;
  name: string;
  base_url: string;
  needs_key: boolean;
  local: boolean;
};

export type AiModelList = {
  provider: string;
  base_url: string;
  models: string[];
  source: string;
  message: string;
};

export type VoiceInfo = {
  id: string;
  name: string;
  lang: string;
  gender: string;
  engine: string;
  styles: string[];
};

export type PendingAction = {
  action_name: string;
  hold_ms: number | null;
  reason: string;
};

export type ChatResult = {
  reply: string;
  spoken: string;
  pending_action: PendingAction | null;
};

export type DoorAlert = {
  kind: string;
  state: string;
  title_zh: string;
  title_en: string;
  detail_zh: string;
  detail_en: string;
};

export type ThreatAlert = {
  id: string;
  level: string;
  title_zh: string;
  title_en: string;
  detail: string;
  voice_zh: string;
  voice_en: string;
};

export type BoardAlert = {
  ship: string;
  role: string;
  mode: string;
  path: string;
  voice_zh: string;
  voice_en: string;
};

export type ArrivalAlert = {
  kind: string;
  kind_zh: string;
  kind_en: string;
  name_zh: string;
  name_en: string;
  location_id: string;
  path: string;
  voice: string;
  voice_zh: string;
  voice_en: string;
};

export function fieldText(snapshot: Snapshot | null, id: string): string {
  return snapshot?.by_id?.[id]?.text ?? "—";
}

export function fieldNumber(snapshot: Snapshot | null, id: string): number | null {
  return snapshot?.by_id?.[id]?.number ?? null;
}

export function fieldRatio(snapshot: Snapshot | null, id: string): number | null {
  const item = snapshot?.by_id?.[id];
  if (!item || item.number == null) return null;
  if (item.max && item.max > 0) return Math.max(0, Math.min(1, item.number / item.max));
  if (item.number >= 0 && item.number <= 1.5) return Math.max(0, Math.min(1, item.number > 1 ? item.number / 100 : item.number));
  return null;
}

export function quantumPrep(snapshot: Snapshot | null): boolean {
  const state = fieldText(snapshot, "qt_state").toUpperCase();
  if (/TRAVEL|ALIGN|COOLDOWN/.test(state)) return true;
  return (fieldNumber(snapshot, "qt_spool") ?? 0) > 0.02;
}

export function shieldsQuiet(snapshot: Snapshot | null): boolean {
  const mode = fieldText(snapshot, "master_mode").toUpperCase();
  return mode === "NAV" || mode === "NAVIGATION" || quantumPrep(snapshot)
    || fieldText(snapshot, "pwr_shields").toUpperCase() === "OFF";
}

export const SHIELD_FACE_IDS = ["shield_front", "shield_back", "shield_left", "shield_right"] as const;

export type ShieldLayout = "bubble" | "split" | "quad" | "partial" | "none";

export function presentShieldFaces(snapshot: Snapshot | null, ids: readonly string[] = SHIELD_FACE_IDS): string[] {
  return ids.filter((id) => fieldNumber(snapshot, id) != null);
}

export function shieldLayout(snapshot: Snapshot | null): ShieldLayout {
  const faces = presentShieldFaces(snapshot);
  if (!faces.length) return "none";
  if (faces.length === 1 && faces[0] === "shield_front") return "bubble";
  if (faces.length === 2 && faces[0] === "shield_front" && faces[1] === "shield_back") return "split";
  if (faces.length === 4) return "quad";
  return "partial";
}

export function weaponsAllReady(snapshot: Snapshot | null): boolean {
  const ready = fieldNumber(snapshot, "wpn_ready_count");
  const total = fieldNumber(snapshot, "wpn_total_count");
  if (ready == null || total == null || total <= 0) return true;
  return ready + 1e-6 >= total;
}

export function idrisSpinalReportsUnready(snapshot: Snapshot | null): boolean {
  return fieldText(snapshot, "veh_class").toUpperCase().includes("IDRIS");
}

export function weaponsMinorQuiet(snapshot: Snapshot | null): boolean {
  return weaponsAllReady(snapshot) || idrisSpinalReportsUnready(snapshot);
}

export function shieldsNominal(snapshot: Snapshot | null): boolean {
  const ids = ["shields", ...presentShieldFaces(snapshot)];
  let seen = false;
  for (const id of ids) {
    const ratio = fieldRatio(snapshot, id);
    if (ratio == null) continue;
    seen = true;
    if (ratio <= 0.5) return false;
  }
  return seen;
}
