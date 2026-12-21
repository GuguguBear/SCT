import { getCurrentWindow } from "@tauri-apps/api/window";
import { fitWindowTo } from "./fit-window";
import { bindHudChrome } from "./hud-chrome";
import { api, onOverlayConfig, onTelemetry } from "./api";
import { fieldLabel, getLang, normalizeLang, setLang, statusLabel, t, valueLabel } from "./i18n";
import { fieldRatio, fieldText, presentShieldFaces, shieldLayout, shieldsQuiet, type Snapshot } from "./types";
import { blockBrowserContextMenu } from "./context-menu";
import { applyTheme, getTheme } from "./theme";

blockBrowserContextMenu();
bindHudChrome();

const PRIMARY = ["speed", "alt", "radar_alt", "heading"];
const BARS = ["h2_fuel", "qt_fuel", "shields", "hull", "health", "oxygen"];
const FACES = ["shield_front", "shield_back", "shield_left", "shield_right"];
const QUANTUM = ["qt_state", "qt_dest", "qt_eta"];
const CHIPS = ["master_mode", "gear", "vtol", "doors_open", "doors_lock", "lights", "crime_stat", "g_current"];

const root = document.querySelector("#overlay")!;
let locked = true;
let snapshot: Snapshot | null = null;
let fields = ["speed", "alt", "heading", "h2_fuel", "qt_fuel", "shields", "hull", "master_mode"];
let shellKey = "";

function overlayKey() {
  return `${getLang()}|${getTheme()}|${locked ? 1 : 0}|${fields.join(",")}|${live() ? 1 : 0}|${snapshot?.dead ? 1 : 0}|${visibleFaces().join(",")}|${shieldLayout(snapshot)}`;
}

function visibleFaces() {
  const present = new Set(presentShieldFaces(snapshot));
  return picked(FACES).filter((id) => present.has(id));
}

function faceLabel(id: string) {
  if (id === "shield_front" && shieldLayout(snapshot) === "bubble") return t("field.shield_bubble");
  return fieldLabel(id);
}

function live() {
  if (!snapshot) return false;
  if (snapshot.demo) return true;
  return snapshot.status === "connected" || snapshot.status === "stale" || snapshot.status === "connecting";
}

function picked(ids: string[]) {
  return ids.filter((id) => fields.includes(id));
}

function leftover() {
  const known = new Set([...PRIMARY, ...BARS, ...FACES, ...QUANTUM, ...CHIPS]);
  return fields.filter((id) => !known.has(id));
}

function raw(id: string) {
  return fieldText(snapshot, id).trim().toUpperCase();
}

function splitReading(text: string) {
  const match = text.trim().match(/^(-?[\d.]+)(.*)$/);
  if (!match) return { num: text, unit: "" };
  return { num: match[1], unit: match[2].trim() };
}

function barText(id: string) {
  const text = fieldText(snapshot, id);
  const ratio = fieldRatio(snapshot, id);
  if (ratio != null && /^[\d.]+$/.test(text.trim())) return `${Math.round(ratio * 100)}%`;
  return valueLabel(text);
}

function tone(id: string) {
  const ratio = fieldRatio(snapshot, id);
  if (ratio == null) return "";
  if ((id === "shields" || FACES.includes(id)) && shieldsQuiet(snapshot)) return "";
  if (ratio <= 0.15) return "bad";
  if (ratio <= 0.3) return "warn";
  return "";
}

function modeTone() {
  const text = raw("master_mode");
  if (text.includes("SCM") || text.includes("COMBAT")) return "scm";
  if (text.includes("STEALTH")) return "stealth";
  if (text.includes("NAV")) return "nav";
  return "";
}

function chipTone(id: string) {
  const text = raw(id);
  if (id === "master_mode") return modeTone();
  if (id === "crime_stat") {
    const level = snapshot?.by_id?.[id]?.number ?? Number(text);
    return Number.isFinite(level) && level > 0 ? "bad" : "";
  }
  if (id === "g_current") {
    const g = snapshot?.by_id?.[id]?.number;
    return g != null && g >= 4 ? "warn" : "";
  }
  if (id === "qt_state") return /IDLE|INACTIVE|—/.test(text) ? "" : "on";
  if (/DEPLOYED|OPENED|OPEN|UNLOCKED|ON|TRUE|YES|ACTIVE/.test(text)) return "on";
  return "";
}

function quantumIdle() {
  const state = raw("qt_state");
  return !state || state === "—" || state === "IDLE" || state === "INACTIVE";
}

function render() {
  const dead = snapshot?.dead ? "dead" : "";
  const drag = locked ? "" : "data-tauri-drag-region";
  const primary = picked(PRIMARY);
  const bars = picked(BARS);
  const faces = visibleFaces();
  const quantum = picked(QUANTUM);
  const chips = [...picked(CHIPS).filter((id) => id !== "master_mode"), ...leftover()];
  const mode = fields.includes("master_mode") && live() ? modeTone() : "";
  root.innerHTML = `
    <div class="hud ${locked ? "locked" : "editing"} ${live() ? "" : "offline"}" ${drag}>
      <div class="top" ${drag}>
        <div class="brand">
          <div class="title">SCT</div>
          ${mode ? `<div class="mode ${mode}" data-live="mode">${valueLabel(fieldText(snapshot, "master_mode"))}</div>` : ""}
        </div>
        <div class="meta ${dead}" data-live="status">${locked ? t("overlay.locked") : t("overlay.drag")} · ${statusLabel(snapshot?.status)}</div>
      </div>
      ${
        live()
          ? `
        ${primary.length ? `<div class="flight">${primary.map((id) => primaryCell(id)).join("")}</div>` : ""}
        ${bars.length ? `<div class="bars">${bars.map((id) => barRow(id)).join("")}</div>` : ""}
        ${faces.length ? `<div class="faces n${faces.length}">${faces.map((id) => faceCell(id)).join("")}</div>` : ""}
        ${quantum.length ? `<div class="quantum ${quantumIdle() ? "idle" : ""}">${quantum.map((id) => quantumCell(id)).join("")}</div>` : ""}
        ${chips.length ? `<div class="chips">${chips.map((id) => chip(id)).join("")}</div>` : ""}
      `
          : `<div class="offline-note">${t("overlay.offline")}</div>`
      }
      <div class="path" data-live="path">${snapshot?.vehicle_name ?? "—"} · ${snapshot?.location_path ?? snapshot?.location ?? "—"}</div>
    </div>
  `;
  shellKey = overlayKey();
  fitWindowTo(".hud").catch(() => undefined);
}

function paint() {
  if (!root.querySelector(".hud") || overlayKey() !== shellKey) {
    render();
    return;
  }
  const status = root.querySelector("[data-live='status']");
  if (status) status.textContent = `${locked ? t("overlay.locked") : t("overlay.drag")} · ${statusLabel(snapshot?.status)}`;
  const mode = root.querySelector<HTMLElement>("[data-live='mode']");
  if (mode) {
    mode.textContent = valueLabel(fieldText(snapshot, "master_mode"));
    mode.className = `mode ${modeTone()}`;
  }
  const quantum = root.querySelector(".quantum");
  if (quantum) quantum.classList.toggle("idle", quantumIdle());
  root.querySelectorAll<HTMLElement>("[data-field]").forEach((node) => {
    const id = node.dataset.field ?? "";
    if (node.classList.contains("primary")) {
      const reading = splitReading(valueLabel(fieldText(snapshot, id)));
      const num = node.querySelector("[data-live='num']");
      const unit = node.querySelector("[data-live='unit']");
      if (num) num.textContent = reading.num;
      if (unit) unit.textContent = reading.unit;
      return;
    }
    const value = node.querySelector("[data-live='value']");
    if (value) value.textContent = node.classList.contains("bar") || node.classList.contains("face") ? barText(id) : valueLabel(fieldText(snapshot, id));
    const fill = node.querySelector<HTMLElement>("[data-live='bar']");
    if (fill) fill.style.width = `${Math.round((fieldRatio(snapshot, id) ?? 0) * 100)}%`;
    node.classList.remove("warn", "bad", "on", "nav", "scm", "stealth");
    const next = node.classList.contains("bar") || node.classList.contains("face") ? tone(id) : node.classList.contains("chip") ? chipTone(id) : "";
    if (next) node.classList.add(next);
  });
  const path = root.querySelector("[data-live='path']");
  if (path) path.textContent = `${snapshot?.vehicle_name ?? "—"} · ${snapshot?.location_path ?? snapshot?.location ?? "—"}`;
}

function primaryCell(id: string) {
  const reading = splitReading(valueLabel(fieldText(snapshot, id)));
  return `<div class="primary" data-field="${id}">
    <div class="k">${fieldLabel(id)}</div>
    <div class="v"><b data-live="num">${reading.num}</b><small data-live="unit">${reading.unit}</small></div>
  </div>`;
}

function barRow(id: string) {
  const ratio = fieldRatio(snapshot, id);
  const width = Math.round((ratio ?? 0) * 100);
  return `<div class="bar ${tone(id)}" data-field="${id}">
    <div class="k">${fieldLabel(id)}</div>
    <div class="track"><i data-live="bar" style="width:${width}%"></i></div>
    <div class="v" data-live="value">${barText(id)}</div>
  </div>`;
}

function faceCell(id: string) {
  const ratio = fieldRatio(snapshot, id);
  const width = Math.round((ratio ?? 0) * 100);
  return `<div class="face ${tone(id)}" data-field="${id}">
    <div class="k">${faceLabel(id)}</div>
    <div class="track"><i data-live="bar" style="width:${width}%"></i></div>
    <div class="v" data-live="value">${barText(id)}</div>
  </div>`;
}

function quantumCell(id: string) {
  return `<div class="quantum-cell" data-field="${id}"><div class="k">${fieldLabel(id)}</div><div class="v" data-live="value">${valueLabel(fieldText(snapshot, id))}</div></div>`;
}

function chip(id: string) {
  return `<div class="chip ${chipTone(id)}" data-field="${id}"><span class="k">${fieldLabel(id)}</span><span class="v" data-live="value">${valueLabel(fieldText(snapshot, id))}</span></div>`;
}

async function syncLock() {
  const settings = await api.getSettings().catch(() => null);
  const nextLocked = settings?.overlay_locked ?? true;
  const nextFields = settings?.overlay_fields?.length ? settings.overlay_fields : fields;
  const nextLang = normalizeLang(settings?.ui_language);
  const nextTheme = settings?.ui_theme;
  applyTheme(nextTheme);
  const changed = nextLocked !== locked || nextFields.join(",") !== fields.join(",") || nextLang !== getLang();
  locked = nextLocked;
  fields = nextFields;
  setLang(nextLang);
  if (changed) render();
  else fitWindowTo(".hud").catch(() => undefined);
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
  paint();
}).catch(() => undefined);
onTelemetry((next) => {
  snapshot = next;
  paint();
});
onOverlayConfig((config) => {
  locked = config.locked;
  render();
}).catch(() => undefined);
getCurrentWindow().setAlwaysOnTop(true).catch(() => undefined);
window.setInterval(() => {
  syncLock().catch(() => undefined);
}, 1500);
