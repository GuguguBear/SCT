import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, onOverlayConfig, onTelemetry } from "./api";
import { normalizeLang, setLang, t } from "./i18n";
import { fieldText, type Snapshot } from "./types";

const root = document.querySelector("#overlay")!;
let locked = true;
let snapshot: Snapshot | null = null;

function render() {
  const dead = snapshot?.dead ? "dead" : "";
  const drag = locked ? "" : "data-tauri-drag-region";
  root.innerHTML = `
    <div class="hud ${locked ? "locked" : "editing"}" ${drag}>
      <div class="top" ${drag}>
        <div class="title">SCT HUD</div>
        <div class="${dead}">${locked ? t("overlay.locked") : t("overlay.drag")} · ${snapshot?.status ?? "disconnected"}</div>
      </div>
      <div class="grid">
        ${cell("SPD", fieldText(snapshot, "speed"))}
        ${cell("ALT", fieldText(snapshot, "alt"))}
        ${cell("HDG", fieldText(snapshot, "heading"))}
        ${cell("H2", fieldText(snapshot, "h2_fuel"))}
        ${cell("QT", fieldText(snapshot, "qt_fuel"))}
        ${cell("SHD", fieldText(snapshot, "shields"))}
        ${cell("HULL", fieldText(snapshot, "hull"))}
        ${cell("HP", fieldText(snapshot, "health"))}
        ${cell("MODE", fieldText(snapshot, "master_mode"))}
      </div>
      <div class="path">${snapshot?.vehicle_name ?? "—"} · ${snapshot?.location_path ?? snapshot?.location ?? "—"}</div>
    </div>
  `;
}

function cell(label: string, value: string) {
  return `<div class="cell"><div class="k">${label}</div><div class="v">${value}</div></div>`;
}

async function syncLock() {
  const settings = await api.getSettings().catch(() => null);
  locked = settings?.overlay_locked ?? true;
  setLang(normalizeLang(settings?.ui_language));
  render();
}

root.addEventListener("pointerdown", (event) => {
  const pointer = event as PointerEvent;
  if (locked || pointer.button !== 0) return;
  getCurrentWindow().startDragging().catch(() => undefined);
});

render();
syncLock().catch(() => undefined);
api.getSnapshot().then((next) => {
  snapshot = next;
  render();
}).catch(() => undefined);
onTelemetry((next) => {
  snapshot = next;
  render();
});
onOverlayConfig((config) => {
  locked = config.locked;
  render();
}).catch(() => undefined);
getCurrentWindow().setAlwaysOnTop(true).catch(() => undefined);
window.setInterval(() => {
  syncLock().catch(() => undefined);
}, 1500);
