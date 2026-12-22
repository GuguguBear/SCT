import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AiModelList, AiProvider, ArrivalAlert, ChatResult, DietAlert, FlightSummary, PendingAction, SettingsView, Snapshot, ThresholdAlert, VoiceInfo } from "./types";

export const api = {
  getSettings: () => invoke<SettingsView>("get_settings"),
  saveSettings: (patch: Record<string, unknown>) => invoke<SettingsView>("save_settings", { patch }),
  connectGame: (passphrase?: string) => invoke<void>("connect_game", { passphrase }),
  startDemo: () => invoke<void>("start_demo"),
  disconnect: () => invoke<void>("disconnect_game"),
  getSnapshot: () => invoke<Snapshot>("get_snapshot"),
  triggerAction: (actionName: string, holdMs?: number) =>
    invoke<string>("trigger_action", { actionName, holdMs }),
  confirmPending: () => invoke<string>("confirm_pending_action"),
  cancelPending: () => invoke<void>("cancel_pending_action"),
  aiChat: (text: string) => invoke<ChatResult>("ai_chat", { text }),
  clearChat: () => invoke<void>("clear_chat"),
  setOverlayVisible: (visible: boolean) => invoke<void>("set_overlay_visible", { visible }),
  unlockOverlay: () => invoke<SettingsView>("unlock_overlay"),
  lockOverlay: () => invoke<SettingsView>("lock_overlay"),
  hideFavoritesMenu: () => invoke<void>("hide_favorites_menu"),
  previewHud: (kind: string) => invoke<void>("preview_hud", { kind }),
  startHudLayout: () => invoke<void>("start_hud_layout"),
  resetHudLayout: () => invoke<void>("reset_hud_layout"),
  finishHudLayout: () => invoke<void>("finish_hud_layout"),
  listVoices: () => invoke<VoiceInfo[]>("list_voices"),
  previewVoice: (lang: "zh" | "en") => invoke<void>("preview_voice", { lang }),
  speakText: (text: string) => invoke<void>("speak_text", { text }),
  listAiProviders: () => invoke<AiProvider[]>("list_ai_providers"),
  listAiModels: (provider: string, baseUrl: string, apiKey?: string) =>
    invoke<AiModelList>("list_ai_models", { provider, baseUrl, apiKey }),
  getFlightLog: () => invoke<FlightSummary>("get_flight_log"),
  clearFlightLog: () => invoke<void>("clear_flight_log"),
  exportFlightLog: () => invoke<string>("export_flight_log"),
  copyClipboard: (text: string) => invoke<void>("copy_clipboard", { text }),
};

export function onTelemetry(handler: (snapshot: Snapshot) => void): Promise<UnlistenFn> {
  return listen<Snapshot>("telemetry", (event) => handler(event.payload));
}

export function onPending(handler: (pending: PendingAction) => void): Promise<UnlistenFn> {
  return listen<PendingAction>("pending-action", (event) => handler(event.payload));
}

export function onArrival(handler: (alert: ArrivalAlert) => void): Promise<UnlistenFn> {
  return listen<ArrivalAlert>("arrival", (event) => handler(event.payload));
}

export function onOverlayConfig(handler: (config: { locked: boolean }) => void): Promise<UnlistenFn> {
  return listen<{ locked: boolean }>("overlay-config", (event) => handler(event.payload));
}

export function onThreshold(handler: (alerts: ThresholdAlert[]) => void): Promise<UnlistenFn> {
  return listen<ThresholdAlert[]>("threshold", (event) => handler(event.payload));
}

export function onDiet(handler: (alerts: DietAlert[]) => void): Promise<UnlistenFn> {
  return listen<DietAlert[]>("diet-state", (event) => handler(event.payload));
}

export function onSettingsChanged(handler: (settings: SettingsView) => void): Promise<UnlistenFn> {
  return listen<SettingsView>("settings-changed", (event) => handler(event.payload));
}

export function onFavoritesRefresh(handler: () => void): Promise<UnlistenFn> {
  return listen("favorites-refresh", () => handler());
}

export function onHudPreview(handler: (kind: string) => void): Promise<UnlistenFn> {
  return listen<string>("hud-preview", (event) => handler(event.payload));
}
