import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { api, onPending, onTelemetry } from "./api";
import { blockBrowserContextMenu } from "./context-menu";
import { actionLabel, categoryLabel, errorLabel, fieldLabel, getLang, LANGS, normalizeLang, providerLabel, setLang, speechLang, stateLabel, statusLabel, t, valueLabel, zoneLabel } from "./i18n";
import { applyTheme, normalizeTheme, THEMES } from "./theme";
import {
  fieldRatio,
  fieldText,
  quantumPrep,
  presentShieldFaces,
  shieldLayout,
  shieldsQuiet,
  shieldsNominal,
  weaponsMinorQuiet,
  type PendingAction,
  type AiProvider,
  type FlightEvent,
  type FlightSummary,
  type SettingsView,
  type Snapshot,
  type VoiceInfo,
  type DietAlert,
  type ThresholdAlert,
} from "./types";
import { onDiet, onThreshold } from "./api";
import { CALLOUTS, DEFAULT_CALLOUT_ITEMS, calloutLine, type CalloutGroup } from "./callouts";
import { actionHint } from "./action-hints";

type Page = "dash" | "actions" | "ai" | "tablet" | "settings";
type SettingsTab = "link" | "overlay" | "callouts" | "voice" | "ai" | "update" | "about";

const OVERLAY_FIELD_GROUPS = [
  { id: "flight", fields: ["speed", "alt", "radar_alt", "heading"] },
  { id: "resources", fields: ["h2_fuel", "qt_fuel", "shields", "hull", "health", "oxygen"] },
  { id: "faces", fields: ["shield_front", "shield_back", "shield_left", "shield_right"] },
  { id: "quantum", fields: ["qt_state", "qt_dest", "qt_eta"] },
  { id: "status", fields: ["master_mode", "gear", "vtol", "doors_open", "doors_lock", "lights", "crime_stat", "g_current"] },
] as const;
const DEFAULT_OVERLAY_FIELDS = ["speed", "alt", "heading", "h2_fuel", "qt_fuel", "shields", "hull", "master_mode"];
const ABOUT_SITES = [
  { id: "clt", href: "https://spacexmod.com" },
  { id: "rescue", href: "https://cz.cltbbs.com" },
  { id: "index", href: "https://sci.cltbbs.com" },
  { id: "livemap", href: "https://sclmw.cltbbs.com" },
  { id: "board", href: "https://cltbbs.com/b/starcitizen" },
] as const;

function makerContactHtml(linkClass = "", linkId = "") {
  const maker = t("settings.maker");
  if (getLang() === "zh-CN") return maker;
  const classAttr = linkClass ? ` class="${linkClass}"` : "";
  const idAttr = linkId ? ` id="${linkId}"` : "";
  return `${maker} <a href="https://discord.com/invite/nK3shTrhx4"${classAttr}${idAttr} data-url="https://discord.com/invite/nK3shTrhx4" target="_blank" rel="noreferrer">${t("settings.discord")}</a>`;
}

const app = document.querySelector("#app")!;
const win = getCurrentWindow();
let page: Page = "dash";
let snapshot: Snapshot | null = null;
let settings: SettingsView | null = null;
let pending: PendingAction | null = null;
let chatLog: { role: "user" | "assistant"; content: string }[] = [];
let chatBusy = false;
let notice = "";
let noticeKey = "";
let noticeVars: Record<string, string | number> | undefined;
let actionFilter = "";
let voices: VoiceInfo[] = [];
let voiceFilterZh = "";
let voiceFilterEn = "";
let voiceStatus = "";
let aiProviders: AiProvider[] = [];
let localModels: string[] = [];
let cloudModels: string[] = [];
let localModelStatus = "";
let cloudModelStatus = "";
let appVersion = "0.1.25";
let pendingUpdate: Update | null = null;
let updateStatus = "";
let updateBusy = false;
let modelRefreshTimer = 0;
let settingsSaveTimer = 0;
let settingsSaveStatus = "";
let overlayLockBusy = false;
let overlayGeometryDirty = false;
let maximized = false;
let pointerHeld = false;
let renderPending = false;
let pointerTimer = 0;
let stopBusy = false;
let awaitingConnect = false;
let linkWanted = false;
let shellKey = "";
let settingsTab: SettingsTab = "link";
let calloutFilter = "";
let flightLog: FlightSummary | null = null;
let flightLogKey = "";
let thresholdAlert: ThresholdAlert | null = null;
let dietAlerts: DietAlert[] = [];

const ANN = ["ann_pwr", "ann_wpn", "ann_thr", "ann_shld", "ann_cool", "ann_qdrv", "ann_radr", "ann_prox", "ann_hit", "ann_misl"];
const DEFAULT_STATE_VOICE_ITEMS = [
  "gear", "vtol", "transformation", "doors_open", "doors_lock", "lights", "light_amp", "master_mode", "master_spooled",
  "qt_state", "is_landed", "pwr_all", "pwr_engines", "pwr_weapons", "pwr_shields", "pwr_coolers", "pwr_life_support",
  "pwr_gravity_gen", "pwr_sensors", "ifcs_coupled", "ifcs_esp", "ifcs_gravity_comp", "ifcs_speed_limiter",
  "ifcs_cruise", "ifcs_prox_assist", "ifcs_stability", "armistice_zone", "wpn_gimbal",
];
const ARRIVAL_KINDS = ["system", "star", "planet", "moon", "city", "station", "jump", "poi"] as const;

function statusClass(status?: string) {
  if (status === "connected") return "ok";
  if (status === "unauthenticated") return "bad";
  return "";
}

function linkActive() {
  const status = snapshot?.status;
  return linkWanted || Boolean(snapshot?.demo) || status === "connected" || status === "connecting" || status === "stale";
}

function shipReady() {
  const name = snapshot?.vehicle_name?.trim() ?? "";
  return snapshot?.game_state !== "menu" && Boolean(name) && name !== "—";
}

function thresholdStillLow() {
  if (!settings || snapshot?.status !== "connected") return false;
  const checks: Array<[string, number, boolean]> = [
    ["h2_fuel", settings.alert_h2, true],
    ["qt_fuel", settings.alert_qt, true],
    ["shields", settings.alert_shields, true],
    ["hull", settings.alert_hull, true],
    ["oxygen", settings.alert_oxygen, false],
  ];
  return checks.some(([id, limit, shipOnly]) => {
    if (shipOnly && !shipReady()) return false;
    if (id === "shields" && shieldsQuiet(snapshot)) return false;
    if ((id === "h2_fuel" || id === "qt_fuel") && (snapshot?.by_id?.pwr_engines?.text ?? "").toUpperCase() === "OFF") return false;
    const ratio = fieldRatio(snapshot, id);
    return ratio != null && ratio <= limit;
  });
}

function dietLevel() {
  if (dietAlerts.some((item) => item.level === "critical")) return "critical";
  if (dietAlerts.some((item) => item.level === "warn")) return "warn";
  if (dietAlerts.length) return "notice";
  return "";
}

function dietBannerText() {
  if (!dietAlerts.length) return "";
  return dietAlerts
    .map((item) =>
      t("diet.banner", {
        name: t(`diet.${item.id}`),
        level: t(`diet.${item.level}`),
        pct: Math.round(item.ratio * 100),
      }),
    )
    .join(" · ");
}

function setNoticeKey(key: string, vars?: Record<string, string | number>) {
  noticeKey = key;
  noticeVars = vars;
  notice = "";
}

function setNoticeRaw(text: string) {
  noticeKey = "";
  noticeVars = undefined;
  notice = text;
}

function noticeText() {
  return noticeKey ? t(noticeKey, noticeVars) : notice;
}

function noticeIs(...keys: string[]) {
  return keys.includes(noticeKey);
}

function thresholdNoticeText() {
  if (!thresholdAlert) return "";
  const match = thresholdAlert.en.match(/(\d+)\s*%/) || thresholdAlert.zh.match(/(\d+)\s*%/);
  return t("threshold.low", {
    name: fieldLabel(thresholdAlert.id),
    pct: match?.[1] ?? "",
  });
}

function dietTone(id: string) {
  if (id !== "hunger" && id !== "thirst") return "";
  const ratio = fieldRatio(snapshot, id);
  if (ratio == null || !settings?.diet_alert_enabled) return "";
  if (ratio <= (settings.diet_critical ?? 0.1)) return "critical";
  if (ratio <= (settings.diet_warn ?? 0.25)) return "warn";
  if (ratio <= (settings.diet_notice ?? 0.5)) return "notice";
  return "";
}

function bannerHtml() {
  const parts: string[] = [];
  const noticeLine = noticeText();
  if (noticeLine) parts.push(`<div class="banner">${noticeLine}</div>`);
  const thresholdLine = thresholdNoticeText();
  if (thresholdLine && (snapshot?.status === "connected" || snapshot?.demo || page === "settings")) parts.push(`<div class="banner">${thresholdLine}</div>`);
  const dietText = dietBannerText();
  if (dietText && snapshot?.status === "connected") {
    parts.push(`<div class="banner ${dietLevel()}">${dietText}</div>`);
  }
  if (snapshot?.last_error && snapshot.status !== "connected") parts.push(`<div class="banner">${errorLabel(snapshot.last_error)}</div>`);
  return parts.join("");
}

function zh(id: string) {
  return fieldLabel(id, snapshot?.by_id?.[id]?.long_label ?? id);
}

function gaugeTone(id: string, ratio: number | null) {
  if (ratio == null) return "";
  if ((id === "shields" || id.startsWith("shield_")) && shieldsQuiet(snapshot)) return "";
  return ratio <= 0.25 ? "crit" : ratio <= 0.5 ? "low" : "";
}

function gauge(id: string) {
  const value = valueLabel(fieldText(snapshot, id));
  const ratio = fieldRatio(snapshot, id);
  const filled = ratio == null ? 0 : Math.round(ratio * 16);
  const tone = gaugeTone(id, ratio);
  const segs = Array.from({ length: 16 }, (_, i) => `<i class="${i < filled ? "on" : ""}"></i>`).join("");
  return `<div class="panel gauge" data-gauge="${id}"><div class="label">${zh(id)}</div><div class="value">${value}</div>${
    ratio != null ? `<div class="seg ${tone}">${segs}</div>` : `<div class="rule"></div>`
  }</div>`;
}

function kv(id: string, label = zh(id)) {
  const tone = dietTone(id);
  return `<div class="kv ${tone}" data-kv="${id}"><span class="k">${label}</span><span class="v">${valueLabel(fieldText(snapshot, id))}</span></div>`;
}

function shieldFaceRows() {
  const layout = shieldLayout(snapshot);
  return presentShieldFaces(snapshot)
    .map((id) => kv(id, layout === "bubble" && id === "shield_front" ? t("field.shield_bubble") : zh(id)))
    .join("");
}

function lampClass(id: string, text: string) {
  if (id === "ann_thr" && /MAJOR/i.test(text) && quantumPrep(snapshot)) return "";
  if (id === "ann_wpn" && /MINOR/i.test(text) && !/MAJOR/i.test(text) && weaponsMinorQuiet(snapshot)) return "";
  if (id === "ann_shld" && /MINOR/i.test(text) && !/MAJOR/i.test(text) && shieldsNominal(snapshot) && !shieldsQuiet(snapshot)) return "";
  return /MAJOR|HIT|MISL|CRIT/i.test(text) ? "bad" : /MINOR|FLASH/i.test(text) ? "warn" : /NOMINAL|ON|READY/i.test(text) ? "on" : "";
}

function lamp(id: string) {
  const text = fieldText(snapshot, id);
  const cls = lampClass(id, text);
  return `<div class="lamp ${cls}" data-lamp="${id}"><i class="pip"></i><div class="n">${t(`ann.${id}`)}</div><div class="s">${valueLabel(text)}</div></div>`;
}

function syncAnnRail() {
  const rail = app.querySelector("[data-ann-rail]");
  if (!rail) return;
  const lamps = [...rail.querySelectorAll(".lamp")];
  const critical = lamps.some((node) => node.classList.contains("bad"));
  rail.classList.toggle("critical", critical);
  rail.classList.toggle("caution", !critical && lamps.some((node) => node.classList.contains("warn")));
}

function currentShellKey() {
  const actions = page === "actions" ? (snapshot?.actions ?? []).map((action) => `${action.action_name}:${action.holdable ? 1 : 0}`).join(",") : "";
  const gauges = ["speed", "alt", "heading", "h2_fuel", "qt_fuel", "shields", "hull", "health"]
    .map((id) => (fieldRatio(snapshot, id) == null ? "0" : "1"))
    .join("");
  return [
    page,
    getLang(),
    snapshot?.demo ? "1" : "0",
    linkActive() ? "1" : "0",
    settings?.overlay_enabled ? "1" : "0",
    pendingUpdate?.version ?? "",
    snapshot?.contract ? "1" : "0",
    maximized ? "1" : "0",
    gauges,
    actions,
    presentShieldFaces(snapshot).join(","),
    shieldLayout(snapshot),
  ].join("|");
}

function setLive(selector: string, value: string) {
  const node = app.querySelector(selector);
  if (node && node.textContent !== value) node.textContent = value;
}

function paintLive() {
  setLive("[data-live='pilot']", snapshot?.player_name ?? "—");
  setLive("[data-live='ship']", snapshot?.vehicle_name ?? "—");
  setLive("[data-live='loc']", snapshot?.location_path ?? "—");
  setLive("[data-live='rail']", `${stateLabel(snapshot?.game_state)} · ${zoneLabel(snapshot?.armistice)} · ${valueLabel(snapshot?.locomotion ?? "—")}`);
  setLive("[data-live='crew']", `${valueLabel(snapshot?.crew_role ?? "—")} / ${valueLabel(snapshot?.operator_mode ?? "—")}`);
  setLive("[data-live='ship-meta']", snapshot?.vehicle_name ?? t("dash.noShip"));
  setLive("[data-live='seat']", `${valueLabel(snapshot?.crew_role ?? "—")} / ${valueLabel(snapshot?.operator_mode ?? "—")}`);
  const pill = app.querySelector(".status-pill");
  if (pill) {
    pill.className = `status-pill ${statusClass(snapshot?.status)}`;
    pill.textContent = `${snapshot?.demo ? `${t("chrome.demo")} · ` : ""}${statusLabel(snapshot?.status)}`;
  }
  app.querySelectorAll<HTMLElement>("[data-gauge]").forEach((panel) => {
    const id = panel.dataset.gauge ?? "";
    const value = panel.querySelector(".value");
    if (value) value.textContent = valueLabel(fieldText(snapshot, id));
    const ratio = fieldRatio(snapshot, id);
    const filled = ratio == null ? 0 : Math.round(ratio * 16);
    const tone = gaugeTone(id, ratio);
    const seg = panel.querySelector(".seg");
    if (seg) {
      seg.className = `seg ${tone}`.trim();
      seg.querySelectorAll("i").forEach((bar, index) => {
        bar.classList.toggle("on", index < filled);
      });
    }
  });
  app.querySelectorAll<HTMLElement>("[data-kv]").forEach((row) => {
    const id = row.dataset.kv ?? "";
    const value = row.querySelector(".v");
    if (value) value.textContent = valueLabel(fieldText(snapshot, id));
    if (id === "hunger" || id === "thirst") row.className = `kv ${dietTone(id)}`.trim();
  });
  app.querySelectorAll<HTMLElement>("[data-lamp]").forEach((lampNode) => {
    const id = lampNode.dataset.lamp ?? "";
    const text = fieldText(snapshot, id);
    const cls = lampClass(id, text);
    const next = `lamp ${cls}`.trim();
    const prev = [...lampNode.classList].filter((name) => name !== "kick").join(" ");
    lampNode.className = next;
    if (prev && prev !== next) {
      lampNode.classList.add("kick");
      window.setTimeout(() => lampNode.classList.remove("kick"), 420);
    }
    const state = lampNode.querySelector(".s");
    if (state) state.textContent = valueLabel(text);
  });
  syncAnnRail();
  if (snapshot?.contract) {
    setLive("[data-live='contract-title']", snapshot.contract.title);
    setLive("[data-live='contract-detail']", `${snapshot.contract.objective} · ${snapshot.contract.completed}/${snapshot.contract.total}`);
  }
  const banners = app.querySelector("[data-live='banners']");
  if (banners) {
    const html = bannerHtml();
    if (banners.innerHTML !== html) banners.innerHTML = html;
  }
  const link = app.querySelector("#link");
  if (link) {
    link.className = `btn ${linkActive() ? "" : "primary"}`.trim();
    link.textContent = linkActive() ? t("dash.disconnect") : t("dash.connect");
  }
}

function refreshTelemetryView() {
  if ((page === "dash" || page === "actions") && app.querySelector(".shell") && currentShellKey() === shellKey) {
    paintLive();
    return;
  }
  render();
}

function panel(title: string, body: string, extra = "") {
  return `<section class="panel"><div class="panel-h"><h2>${title}</h2>${extra}</div><div class="panel-b">${body}</div></section>`;
}

function overlayFieldPicker(selected: string[]) {
  const chosen = new Set(selected);
  return `<div class="overlay-fields">
    <div class="overlay-field-bar">
      <span class="muted" id="overlay-field-count">${t("overlay.selected", { n: selected.length })}</span>
      <div class="toolbar">
        <button class="btn" type="button" id="overlay-fields-default">${t("overlay.default")}</button>
        <button class="btn" type="button" id="overlay-fields-all">${t("overlay.all")}</button>
      </div>
    </div>
    ${OVERLAY_FIELD_GROUPS.map((group) => {
      const on = group.fields.filter((id) => chosen.has(id)).length;
      return `<section class="overlay-group" data-overlay-group="${group.id}">
        <div class="overlay-group-h">
          <label class="check"><input type="checkbox" data-overlay-group-all="${group.id}" ${on === group.fields.length ? "checked" : ""} />${t(`overlay.group.${group.id}`)}</label>
          <span class="muted">${on}/${group.fields.length}</span>
        </div>
        <div class="overlay-chip-grid ${group.id === "faces" ? "faces" : group.id === "quantum" ? "quantum" : ""}">
          ${group.fields.map((id) => `<label class="overlay-chip"><input type="checkbox" data-overlay-field="${id}" ${chosen.has(id) ? "checked" : ""} /><span>${fieldLabel(id)}</span></label>`).join("")}
        </div>
        ${group.id === "faces" ? `<p class="muted">${t("overlay.facesHelp")}</p>` : ""}
      </section>`;
    }).join("")}
  </div>`;
}

function overlayFieldInputs() {
  return [...app.querySelectorAll<HTMLInputElement>("[data-overlay-field]")];
}

function syncOverlayFieldPicker() {
  const inputs = overlayFieldInputs();
  if (!inputs.length) return;
  const selected = inputs.filter((item) => item.checked).length;
  const count = app.querySelector("#overlay-field-count");
  if (count) count.textContent = t("overlay.selected", { n: selected });
  app.querySelectorAll<HTMLElement>("[data-overlay-group]").forEach((group) => {
    const boxes = [...group.querySelectorAll<HTMLInputElement>("[data-overlay-field]")];
    const on = boxes.filter((item) => item.checked).length;
    const all = group.querySelector<HTMLInputElement>("[data-overlay-group-all]");
    if (all) {
      all.checked = on === boxes.length && boxes.length > 0;
      all.indeterminate = on > 0 && on < boxes.length;
    }
    const meta = group.querySelector(".overlay-group-h .muted");
    if (meta) meta.textContent = `${on}/${boxes.length}`;
  });
}

function setOverlayFields(ids: string[]) {
  const chosen = new Set(ids);
  overlayFieldInputs().forEach((input) => {
    input.checked = chosen.has(input.dataset.overlayField ?? "");
  });
  syncOverlayFieldPicker();
  scheduleSettingsSave(true);
}

function render() {
  if (pointerHeld) {
    renderPending = true;
    return;
  }
  renderPending = false;
  app.innerHTML = `
    <div class="shell">
      <header class="titlebar" data-tauri-drag-region>
        <div class="tb-brand" data-tauri-drag-region>
          <span class="mark">SCT</span>
          <span class="sub">STAR CITIZEN TOOLS</span>
        </div>
        <div class="tb-readouts" data-tauri-drag-region>
          <div class="tb-item"><span class="k">${t("chrome.pilot")}</span><span class="v" data-live="pilot">${snapshot?.player_name ?? "—"}</span></div>
          <div class="tb-item"><span class="k">${t("chrome.ship")}</span><span class="v" data-live="ship">${snapshot?.vehicle_name ?? "—"}</span></div>
          <div class="tb-item"><span class="k">${t("chrome.loc")}</span><span class="v" data-live="loc">${snapshot?.location_path ?? "—"}</span></div>
        </div>
        <div class="tb-prefs">
          <select id="ui-language" title="${t("settings.language")}" aria-label="${t("settings.language")}">${LANGS.map((item) => `<option value="${item.id}" ${getLang() === item.id ? "selected" : ""}>${item.name}</option>`).join("")}</select>
          <select id="ui-theme" title="${t("settings.theme")}" aria-label="${t("settings.theme")}">${THEMES.map((item) => `<option value="${item}" ${normalizeTheme(settings?.ui_theme) === item ? "selected" : ""}>${t(`theme.${item}`)}</option>`).join("")}</select>
        </div>
        <div class="tb-status" data-tauri-drag-region>
          <div class="status-pill ${statusClass(snapshot?.status)}">${snapshot?.demo ? `${t("chrome.demo")} · ` : ""}${statusLabel(snapshot?.status)}</div>
        </div>
        <div class="win-controls">
          <button id="win-min" title="${t("win.min")}">─</button>
          <button id="win-max" class="${maximized ? "restore" : ""}" title="${t("win.max")}">${maximized ? "❐" : "□"}</button>
          <button id="win-close" class="close" title="${t("win.close")}">×</button>
        </div>
      </header>
      <nav class="rail">
        <button data-page="dash" class="${page === "dash" ? "active" : ""}"><span class="idx">01</span>${t("nav.dash")}</button>
        <button data-page="actions" class="${page === "actions" ? "active" : ""}"><span class="idx">02</span>${t("nav.actions")}</button>
        <button data-page="ai" class="${page === "ai" ? "active" : ""}"><span class="idx">03</span>${t("nav.ai")}</button>
        <button data-page="tablet" class="${page === "tablet" ? "active" : ""}"><span class="idx">04</span>${t("nav.tablet")}</button>
        <button data-page="settings" class="${page === "settings" ? "active" : ""}"><span class="idx">05</span>${t("nav.settings")}</button>
        <div class="grow"></div>
        <div class="rail-meta" data-tauri-drag-region data-live="rail">${stateLabel(snapshot?.game_state)} · ${zoneLabel(snapshot?.armistice)} · ${valueLabel(snapshot?.locomotion ?? "—")}</div>
      </nav>
      <main class="main">${pageBody()}</main>
      <footer class="foot">
        <span>${t("chrome.footer")} · <button class="foot-link" id="about-link" type="button">${t("chrome.maker")}</button></span>
        <span data-live="crew">${valueLabel(snapshot?.crew_role ?? "—")} / ${valueLabel(snapshot?.operator_mode ?? "—")}</span>
      </footer>
    </div>
  `;
  shellKey = currentShellKey();
  bind();
}

function pageBody() {
  if (page === "dash") return dashPage();
  if (page === "actions") return actionsPage();
  if (page === "ai") return aiPage();
  if (page === "tablet") return tabletPage();
  return settingsPage();
}

function dashPage() {
  return `
    <div class="dash">
    ${guideBanner()}
    <div data-live="banners">${bannerHtml()}</div>
    <div class="cmd-block">
    <div class="cmd">
      <button class="btn ${linkActive() ? "" : "primary"}" id="link">${linkActive() ? t("dash.disconnect") : t("dash.connect")}</button>
      ${snapshot?.demo ? `<button class="btn danger" id="demo-stop">${t("dash.stopDemo")}</button>` : `<button class="btn" id="demo">${t("dash.demo")}</button>`}
      <button class="btn" id="overlay">${settings?.overlay_enabled ? t("dash.hudOff") : t("dash.hudOn")}</button>
      ${pendingUpdate ? `<button class="btn primary" id="install-update">${t("dash.install", { version: pendingUpdate.version })}</button>` : ""}
      <span class="meta" data-live="ship-meta">${snapshot?.vehicle_name ?? t("dash.noShip")}</span>
    </div>
    <div class="grid cols-4">
      ${gauge("speed")}${gauge("alt")}${gauge("heading")}${gauge("h2_fuel")}
      ${gauge("qt_fuel")}${gauge("shields")}${gauge("hull")}${gauge("health")}
    </div>
    </div>
    <div class="sys">
      ${panel(t("panel.nav"), `${kv("master_mode")}${kv("qt_state")}${kv("qt_dest")}${kv("qt_eta")}${kv("qt_dist")}${kv("radar_alt")}${kv("gear")}${kv("vtol")}${kv("g_current")}${kv("boost_reserves")}`)}
      ${panel(t("panel.ship"), `${kv("lights")}${kv("doors_open")}${kv("doors_lock")}${kv("pwr_engines")}${kv("pwr_shields")}${kv("pwr_weapons")}${shieldFaceRows()}${kv("wpn_ready_count")}${kv("wpn_decoys")}`)}
      ${panel(
        t("panel.pilot"),
        `${kv("oxygen")}${kv("heart_rate")}${kv("body_temp")}${kv("crime_stat")}${kv("hunger")}${kv("thirst")}
        <div class="kv"><span class="k">${t("dash.seat")}</span><span class="v" data-live="seat">${valueLabel(snapshot?.crew_role ?? "—")} / ${valueLabel(snapshot?.operator_mode ?? "—")}</span></div>
        ${
          snapshot?.contract
            ? `<div class="kv"><span class="k">${t("dash.contract")}</span><span class="v" data-live="contract-title">${snapshot.contract.title}</span></div>
               <div class="muted" data-live="contract-detail">${snapshot.contract.objective} · ${snapshot.contract.completed}/${snapshot.contract.total}</div>`
            : `<div class="muted">${t("dash.noContract")}</div>`
        }`,
      )}
    </div>
    ${panel(t("panel.ann"), `<div class="ann-rail" data-ann-rail>${ANN.map(lamp).join("")}</div>`)}
    ${panel(t("panel.log"), flightPanel())}
    </div>
  `;
}

function guideBanner() {
  if (settings?.setup_done) return "";
  const step = !settings?.passphrase_set
    ? t("guide.passphrase")
    : snapshot?.status !== "connected"
      ? t("guide.connect")
      : snapshot?.game_state === "menu" || !snapshot?.vehicle_name || snapshot.vehicle_name === "—"
        ? t("guide.ship")
        : t("guide.ready");
  return `<div class="banner guide"><b>${t("guide.title")}</b><div>${step}</div><button class="btn" id="guide-done">${t("guide.done")}</button></div>`;
}

function flightEventText(event: FlightEvent) {
  if (event.kind === "start") return t("log.start");
  if (event.kind === "location") return t("log.location", { name: event.en.replace(/^Arrived at /, "") });
  if (event.kind === "quantum") return t("log.quantum", { state: valueLabel(event.en.replace(/^Quantum state /, "")) });
  if (event.kind === "board") return t("log.board", { name: event.en.replace(/^Boarded /, "") });
  if (event.kind === "landed") return t("log.landed", { state: valueLabel(event.en.replace(/^Landing state /, "")) });
  if (event.kind === "contract") {
    const match = event.en.match(/^Contract (\d+)\/(\d+) · (.*)$/);
    if (match) return t("log.contract", { done: match[1], total: match[2], title: match[3] });
  }
  return getLang().startsWith("zh") ? event.zh : event.en;
}

function flightPanel() {
  const events = flightLog?.events ?? [];
  const rows = events.slice(-6).reverse().map((event) => `<div class="kv"><span class="k">${new Date(event.at_ms).toLocaleTimeString()}</span><span class="v">${flightEventText(event)}</span></div>`).join("");
  return `<div data-live="log">${rows || `<div class="muted">${t("log.empty")}</div>`}</div>
    <div class="toolbar" style="margin-top:8px;">
      <button class="btn" id="log-export">${t("log.export")}</button>
      <button class="btn" id="log-clear">${t("log.clear")}</button>
    </div>`;
}

function paintFlightLog() {
  const host = app.querySelector("[data-live='log']");
  if (!host) return;
  const events = flightLog?.events ?? [];
  const key = `${getLang()}|${events.slice(-6).map((event) => `${event.at_ms}:${event.zh}:${event.en}`).join("|")}`;
  if (key === flightLogKey && host.childElementCount) return;
  flightLogKey = key;
  const rows = events.slice(-6).reverse().map((event) => `<div class="kv"><span class="k">${new Date(event.at_ms).toLocaleTimeString()}</span><span class="v">${flightEventText(event)}</span></div>`).join("");
  host.innerHTML = rows || `<div class="muted">${t("log.empty")}</div>`;
}

const LIGHT_EXTRAS = new Set(["v_lights_on", "v_lights_off"]);

function shipActions() {
  return snapshot?.actions ?? [];
}

function lightsToggleAvailable() {
  return shipActions().some((action) => action.action_name === "v_lights");
}

function canonicalAction(name: string) {
  return LIGHT_EXTRAS.has(name) && lightsToggleAvailable() ? "v_lights" : name;
}

function visibleActions() {
  const actions = shipActions();
  if (!lightsToggleAvailable()) return actions;
  return actions.filter((action) => !LIGHT_EXTRAS.has(action.action_name));
}

function pinnedActions() {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const name of settings?.quick_actions ?? []) {
    const canonical = canonicalAction(name);
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    names.push(canonical);
  }
  return names;
}

function actionAvailable(name: string) {
  return shipActions().some((action) => action.action_name === name);
}

function actionCategory(name: string) {
  return shipActions().find((action) => action.action_name === name)?.category ?? "";
}

function actionCard(name: string, options: { holdable?: boolean; pinned?: boolean; available?: boolean } = {}) {
  const available = options.available ?? true;
  const pinned = options.pinned ?? false;
  const hint = actionHint(name, { holdable: options.holdable, category: actionCategory(name) });
  const hold = options.holdable ? `<span class="hold">${t("actions.hold")}</span>` : available ? "" : `<span class="hold">${t("actions.unavailable")}</span>`;
  return `<div class="action-card${pinned ? " pinned" : ""}" draggable="true" data-drag-action="${name}" title="${escapeHtml(hint)}"><button class="btn action-key" data-action="${name}" ${available ? "" : "disabled"} title="${escapeHtml(hint)}"><span class="name">${actionLabel(name)}</span>${hold}</button><button class="btn pin${pinned ? " on" : ""}" data-pin="${name}" title="${pinned ? t("actions.unpin") : t("actions.pin")}">${pinned ? "★" : "☆"}</button></div>`;
}

function actionsPage() {
  const actions = visibleActions().filter((action) => {
    const q = actionFilter.trim().toLowerCase();
    if (!q) return true;
    return `${action.action_name} ${actionLabel(action.action_name)} ${action.category} ${categoryLabel(action.category)}`.toLowerCase().includes(q);
  });
  const groups = new Map<string, typeof actions>();
  for (const action of actions) {
    const key = action.category || "other";
    groups.set(key, [...(groups.get(key) ?? []), action]);
  }
  const pinned = pinnedActions();
  return `
    ${panel(t("panel.quick"), `<p class="muted">${t("actions.quickHelp")}</p><div class="favorites-drop" data-favorites-drop>${pinned.length ? `<div class="actions">${pinned.map((name) => actionCard(name, { pinned: true, available: actionAvailable(name), holdable: shipActions().find((action) => action.action_name === name)?.holdable })).join("")}</div>` : `<div class="muted">${t("actions.favoriteEmpty")}</div>`}</div>`)}
    ${panel(
    t("panel.actions"),
    `<p class="muted">${t("actions.note")}</p>
     <div class="toolbar" style="margin:8px 0;"><input id="action-filter" placeholder="${t("actions.filter")}" value="${actionFilter}" /></div>
     ${
       actions.length
         ? [...groups.entries()]
             .map(
               ([category, list]) => `
           <div class="group-title">${categoryLabel(category)}</div>
           <div class="actions">
             ${list
               .map((action) => actionCard(action.action_name, {
                 holdable: action.holdable,
                 pinned: pinned.includes(action.action_name),
               }))
               .join("")}
           </div>`,
             )
             .join("")
         : `<div class="muted">${t("actions.empty")}</div>`
     }`,
    )}
  `;
}

function aiPage() {
  return `
    <div class="chat">
      <div class="toolbar">
        <h2 style="margin:0;color:var(--accent);letter-spacing:.16em;font-size:12px;">${t("panel.comms")}</h2>
        <button class="btn" id="clear-chat">${t("ai.clear")}</button>
      </div>
      <div class="chat-body">
        ${
          pending
            ? `<div class="panel pending"><div class="panel-b"><div>${t("ai.pending")}: <b>${pending.action_name}</b></div><div class="muted">${pending.reason}</div><div class="toolbar" style="margin-top:8px;"><button class="btn primary" id="confirm-action">${t("ai.confirm")}</button><button class="btn" id="cancel-action">${t("ai.cancel")}</button></div></div></div>`
            : ""
        }
        <div class="messages" id="messages">
          ${chatLog.map((m) => `<div class="msg ${m.role}">${escapeHtml(m.content)}</div>`).join("") || `<div class="muted">${t("ai.hint")}</div>`}
        </div>
      </div>
      <div class="composer">
        <input id="chat-input" placeholder="${t("ai.input")}" />
        <button class="btn" id="voice">${t("ai.voice")}</button>
        <button class="btn primary" id="send">${chatBusy ? t("ai.busy") : t("ai.send")}</button>
      </div>
    </div>
  `;
}

function tabletPage() {
  const s = settings;
  const enabled = s?.lan_enabled !== false;
  const urls = s?.lan_urls ?? [];
  return `
    <div class="tablet-page">
      <div class="tablet-head">
        <div>
          <h2>${t("tablet.title")}</h2>
          <p class="muted">${t("settings.lanHelp")}</p>
        </div>
        <div class="tablet-head-meta">
          <span class="status-pill ${enabled ? "ok" : ""}">${enabled ? t("tablet.on") : t("tablet.off")}</span>
          <span class="muted settings-save" id="settings-save-status">${settingsSaveStatus || t("settings.autosave")}</span>
        </div>
      </div>
      <div class="tablet-grid">
        ${panel(
          t("tablet.connect"),
          `<div class="form">
            <label class="check"><input id="lan-enabled" type="checkbox" ${enabled ? "checked" : ""} />${t("settings.lanEnable")}</label>
            <label>${t("settings.lanPort")}<input id="lan-port" type="number" min="1024" max="65000" value="${s?.lan_port ?? 29420}" /></label>
            <label>${t("settings.lanPin")}
              <div class="copy-row">
                <input id="lan-pin" inputmode="numeric" maxlength="6" value="${s?.lan_pin ?? ""}" />
                <button class="btn" type="button" id="copy-pin" data-copy="${escapeHtml(s?.lan_pin ?? "")}">${t("tablet.copy")}</button>
              </div>
            </label>
            <p class="muted">${t("tablet.pinHelp")}</p>
          </div>`,
        )}
        ${panel(
          t("tablet.addresses"),
          `<div class="tablet-urls" id="tablet-urls">${tabletUrlList(urls)}</div>
           <p class="muted">${t("tablet.urlHelp")}</p>`,
        )}
      </div>
    </div>
  `;
}

function tabletUrlList(urls: string[]) {
  if (!urls.length) return `<p class="muted">${t("settings.lanWait")}</p>`;
  return urls
    .map(
      (url) => `
        <div class="copy-row">
          <code>${escapeHtml(url)}</code>
          <button class="btn" type="button" data-copy="${escapeHtml(url)}">${t("tablet.copy")}</button>
        </div>`,
    )
    .join("");
}

const SETTINGS_TABS: SettingsTab[] = ["link", "overlay", "callouts", "voice", "ai", "update", "about"];

function setCard(title: string, lead: string, body: string, extra: { id?: string; badge?: string } = {}) {
  return `<section class="panel set-card"${extra.id ? ` id="${extra.id}"` : ""}>
    <div class="panel-h set-card-h">
      <div>
        <h2>${title}</h2>
        ${lead ? `<p>${lead}</p>` : ""}
      </div>
      ${extra.badge ? `<span class="set-badge">${extra.badge}</span>` : ""}
    </div>
    <div class="panel-b">${body}</div>
  </section>`;
}

function hudStyleBadge(count: number) {
  return count > 0 ? t("settings.hud.stylesN", { n: count }) : t("settings.hud.oneLookShort");
}

function previewBtn(kind: string) {
  return `<div class="toolbar"><button class="btn" type="button" data-hud-preview="${kind}">${t("settings.hud.preview")}</button></div>`;
}

function previewKindForChoice(id: string) {
  if (id === "overlay-style") return "overlay";
  if (id === "favorite-style") return "favorites";
  if (id === "arrival-style") return "arrival";
  if (id === "threat-style") return "threat";
  if (id === "board-style") return "board";
  return "";
}

async function runHudPreview(kind: string) {
  window.clearTimeout(settingsSaveTimer);
  await saveSettingsQuiet().catch(() => undefined);
  await api.previewHud(kind);
  setNoticeKey("settings.hud.previewing");
  render();
}

function hudIndex() {
  const items: { id: string; title: string; styles: number }[] = [
    { id: "hud-flight", title: t("settings.sec.flight"), styles: 4 },
    { id: "hud-favorites", title: t("settings.sec.favorites"), styles: 3 },
    { id: "hud-arrival", title: t("settings.sec.arrival"), styles: 4 },
    { id: "hud-threat", title: t("settings.sec.threat"), styles: 2 },
    { id: "hud-board", title: t("settings.sec.board"), styles: 4 },
    { id: "hud-door", title: t("settings.sec.door"), styles: 0 },
    { id: "hud-threshold", title: t("settings.sec.threshold"), styles: 0 },
    { id: "hud-diet", title: t("settings.sec.diet"), styles: 0 },
  ];
  return `<div class="hud-index">${items.map((item) => `
    <button type="button" class="hud-index-btn" data-hud-jump="${item.id}">
      <b>${item.title}</b>
      <small>${hudStyleBadge(item.styles)}</small>
    </button>`).join("")}</div>`;
}

function toggleField(id: string, checked: boolean, title: string, hint = "") {
  return `<label class="set-toggle">
    <input id="${id}" type="checkbox" ${checked ? "checked" : ""} />
    <span>
      <b>${title}</b>
      ${hint ? `<small>${hint}</small>` : ""}
    </span>
  </label>`;
}

function choiceField(id: string, value: string, options: { value: string; label: string; hint?: string }[], cols = "") {
  return `<div class="set-choice ${cols}" data-choice="${id}">
    <input type="hidden" id="${id}" value="${escapeHtml(value)}" />
    ${options
      .map(
        (opt) => `<button type="button" class="set-choice-btn${opt.value === value ? " on" : ""}" data-choice-value="${escapeHtml(opt.value)}">
          <b>${opt.label}</b>
          ${opt.hint ? `<small>${opt.hint}</small>` : ""}
        </button>`,
      )
      .join("")}
  </div>`;
}

function pctSlider(id: string, label: string, min: number, max: number, step: number, value: number) {
  return `<label class="set-slider">
    <span>${label}</span>
    <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-range-pct />
    <b data-range-value>${pctText(value)}</b>
  </label>`;
}

function settingsPage() {
  return `
    <div class="settings-layout">
      <aside class="settings-nav" aria-label="${t("settings.navAria")}">
        ${SETTINGS_TABS.map((tab) => `<button class="settings-nav-btn ${settingsTab === tab ? "on" : ""}" type="button" data-settings-tab="${tab}">
          <b>${t(`settings.tab.${tab}`)}</b>
          <small>${t(`settings.tabLead.${tab}`)}</small>
        </button>`).join("")}
        ${settingsTab === "about" ? "" : `<span class="muted settings-save" id="settings-save-status">${settingsSaveStatus || t("settings.autosave")}</span>`}
      </aside>
      <div class="settings-scroll">
        <header class="settings-head">
          <h2>${t(`settings.tab.${settingsTab}`)}</h2>
          <p>${t(`settings.tabLead.${settingsTab}`)}</p>
        </header>
        <div data-live="banners">${bannerHtml()}</div>
        ${settingsPane()}
      </div>
    </div>
  `;
}

function calloutsPane(s: SettingsView | null) {
  const enabled = new Set(s?.callout_items ?? DEFAULT_CALLOUT_ITEMS);
  const lang = s?.callout_lang ?? "ui";
  const groups: CalloutGroup[] = ["arrival", "board", "threat", "threshold", "diet", "state"];
  return `<div class="settings-pane callout-settings">
    ${setCard(
      t("settings.sec.calloutLang"),
      t("settings.sec.calloutLangLead"),
      `<div class="form">
        ${choiceField("callout-lang", lang, [
          { value: "ui", label: t("settings.calloutLangUi") },
          { value: "zh", label: t("settings.voiceZh") },
          { value: "en", label: t("settings.voiceEn") },
          { value: "both", label: t("settings.voiceBoth") },
        ], "cols-4")}
        <p class="muted">${t("settings.calloutLangHelp")}</p>
        <p class="muted">${t("settings.calloutHelp")}</p>
        <label>${t("settings.calloutSearch")}<input id="callout-search" value="${escapeHtml(calloutFilter)}" placeholder="${t("settings.calloutSearch")}" /></label>
      </div>`,
    )}
    <p class="muted" id="callout-empty" hidden>${t("settings.calloutEmpty")}</p>
    ${groups.map((group) => {
      const items = CALLOUTS.filter((item) => item.group === group);
      const on = items.filter((item) => enabled.has(item.id)).length;
      return `<section class="panel set-card" data-callout-group="${group}">
        <div class="panel-h set-card-h callout-group-h">
          <div>
            <h2>${t(`settings.calloutGroup.${group}`)}</h2>
            <p data-callout-count>${t("settings.calloutCount", { on, total: items.length })}</p>
          </div>
          <div class="toolbar">
            <button class="btn" type="button" data-callout-all="${group}">${t("settings.calloutAll")}</button>
            <button class="btn" type="button" data-callout-none="${group}">${t("settings.calloutNone")}</button>
          </div>
        </div>
        <div class="panel-b">
          <div class="callout-grid">
            ${items.map((item) => {
              const line = calloutLine(getLang(), item.id);
              return `<label class="callout-card" data-callout-card data-callout-text="${escapeHtml(`${line.say} ${line.meaning}`)}">
                <input type="checkbox" data-callout="${item.id}" ${enabled.has(item.id) ? "checked" : ""} />
                <span>
                  <b>${escapeHtml(line.say)}</b>
                  <small>${escapeHtml(line.meaning)}</small>
                </span>
              </label>`;
            }).join("")}
          </div>
        </div>
      </section>`;
    }).join("")}
  </div>`;
}

function settingsPane() {
  const s = settings;
  if (settingsTab === "overlay") {
    const overlayStyle = s?.overlay_style ?? "panel";
    const favoriteStyle = s?.favorites_menu_style ?? "wheel";
    const arrivalKindsLocked = s?.arrival_alert_enabled === false;
    const thresholdOn = s?.threshold_alert_enabled !== false;
    const dietOn = s?.diet_alert_enabled !== false;
    return `<div class="settings-pane hud-catalog">
      <p class="hud-guide">${t("settings.hud.guide")}</p>
      ${hudIndex()}
      ${setCard(
        t("settings.sec.flight"),
        t("settings.sec.flightLead"),
        `<div class="form">
          ${previewBtn("overlay")}
          ${toggleField("overlay-enabled", Boolean(s?.overlay_enabled), t("settings.overlay"))}
          ${toggleField("overlay-locked", s?.overlay_locked !== false, t("settings.overlayLock"), t("settings.overlayHelp"))}
          <div class="set-label">${t("settings.hud.styles")}</div>
          ${choiceField("overlay-style", overlayStyle, [
            { value: "panel", label: t("settings.overlayStyle.panel"), hint: t("settings.overlayStyle.panelHint") },
            { value: "compact", label: t("settings.overlayStyle.compact"), hint: t("settings.overlayStyle.compactHint") },
            { value: "holo", label: t("settings.overlayStyle.holo"), hint: t("settings.overlayStyle.holoHint") },
            { value: "strip", label: t("settings.overlayStyle.strip"), hint: t("settings.overlayStyle.stripHint") },
          ], "cols-4")}
          ${pctSlider("hud-opacity", t("settings.hudOpacity"), 0.25, 1, 0.05, s?.hud_opacity ?? 1)}
          <div class="set-label">${t("settings.sec.place")}</div>
          <div class="set-geo">
            <label>${t("settings.overlayX")}<input id="overlay-x" type="number" value="${s?.overlay_x ?? 24}" /></label>
            <label>${t("settings.overlayY")}<input id="overlay-y" type="number" value="${s?.overlay_y ?? 24}" /></label>
            <label>${t("settings.overlayW")}<input id="overlay-width" type="number" min="280" max="900" value="${s?.overlay_width ?? 460}" /></label>
            <label>${t("settings.overlayH")}<input id="overlay-height" type="number" min="160" max="640" value="${s?.overlay_height ?? 280}" /></label>
          </div>
          <div class="set-label">${t("settings.sec.fields")}</div>
          ${overlayFieldPicker(s?.overlay_fields ?? DEFAULT_OVERLAY_FIELDS)}
        </div>`,
        { id: "hud-flight", badge: hudStyleBadge(4) },
      )}
      ${setCard(
        t("settings.sec.favorites"),
        t("settings.sec.favoritesLead"),
        `<div class="form">
          ${previewBtn("favorites")}
          <label>${t("settings.favoriteHotkey")}<button class="btn hotkey-btn" type="button" id="favorite-hotkey" data-hotkey="${escapeHtml(s?.favorites_hotkey ?? "Alt+Q")}">${escapeHtml(s?.favorites_hotkey ?? "Alt+Q")}</button></label>
          <p class="muted" id="favorite-hotkey-hint" hidden>${t("settings.favoriteHotkeyWait")}</p>
          <div class="set-label">${t("settings.hud.styles")}</div>
          ${choiceField("favorite-style", favoriteStyle, [
            { value: "wheel", label: t("settings.favoriteStyle.wheel"), hint: t("settings.favoriteStyle.wheelHint") },
            { value: "dial", label: t("settings.favoriteStyle.dial"), hint: t("settings.favoriteStyle.dialHint") },
            { value: "popup", label: t("settings.favoriteStyle.popup"), hint: t("settings.favoriteStyle.popupHint") },
          ], "cols-3")}
          <p class="muted">${t("settings.favoriteHelp")}</p>
          ${(s?.favorites_hotkey ?? "").toLowerCase().includes("alt") && (s?.favorites_hotkey ?? "").toLowerCase().includes("shift") ? `<p class="muted">${t("settings.favoriteHotkeyAltShift")}</p>` : ""}
        </div>`,
        { id: "hud-favorites", badge: hudStyleBadge(3) },
      )}
      ${setCard(
        t("settings.sec.arrival"),
        t("settings.sec.arrivalLead"),
        `<div class="form">
          ${previewBtn("arrival")}
          ${toggleField("arrival-alert", Boolean(s?.arrival_alert_enabled), t("settings.arrival"), t("settings.arrivalKindsHelp"))}
          <div class="set-deps ${arrivalKindsLocked ? "is-off" : ""}" data-deps="arrival-alert">
            <div class="set-chip-grid">
              ${ARRIVAL_KINDS.map((id) => `<label class="overlay-chip"><input type="checkbox" data-arrival-kind="${id}" ${(s?.arrival_kinds ?? ARRIVAL_KINDS).includes(id) ? "checked" : ""} ${arrivalKindsLocked ? "disabled" : ""} /><span>${t(`settings.arrivalKind.${id}`)}</span></label>`).join("")}
            </div>
            <div class="set-label">${t("settings.hud.styles")}</div>
            ${choiceField("arrival-style", s?.arrival_alert_style ?? "panel", [
              { value: "panel", label: t("settings.arrivalStyle.panel"), hint: t("settings.arrivalStyle.panelHint") },
              { value: "holo", label: t("settings.arrivalStyle.holo"), hint: t("settings.arrivalStyle.holoHint") },
              { value: "banner", label: t("settings.arrivalStyle.banner"), hint: t("settings.arrivalStyle.bannerHint") },
              { value: "nav", label: t("settings.arrivalStyle.nav"), hint: t("settings.arrivalStyle.navHint") },
            ], "cols-4")}
            ${arrivalSizeSlider("arrival-width", t("settings.arrivalW"), 480, 1400, 20, s?.arrival_panel_width ?? 920)}
            ${arrivalSizeSlider("arrival-height", t("settings.arrivalH"), 160, 480, 10, s?.arrival_panel_height ?? 280)}
            <p class="muted">${t("settings.arrivalSizeHelp")}</p>
          </div>
        </div>`,
        { id: "hud-arrival", badge: hudStyleBadge(4) },
      )}
      ${setCard(
        t("settings.sec.threat"),
        t("settings.sec.threatLead"),
        `<div class="form">
          ${previewBtn("threat")}
          ${toggleField("threat-alert", Boolean(s?.threat_alert_enabled), t("settings.threat"))}
          <div class="set-label">${t("settings.hud.styles")}</div>
          ${choiceField("threat-style", s?.threat_alert_style ?? "panel", [
            { value: "panel", label: t("settings.threatStyle.panel"), hint: t("settings.threatStyle.panelHint") },
            { value: "holo", label: t("settings.threatStyle.holo"), hint: t("settings.threatStyle.holoHint") },
          ], "cols-2")}
          <p class="muted">${t("settings.threatHelp")}</p>
        </div>`,
        { id: "hud-threat", badge: hudStyleBadge(2) },
      )}
      ${setCard(
        t("settings.sec.board"),
        t("settings.sec.boardLead"),
        `<div class="form">
          ${previewBtn("board")}
          ${toggleField("board-alert", s?.board_alert_enabled !== false, t("settings.board"))}
          <div class="set-deps ${s?.board_alert_enabled === false ? "is-off" : ""}" data-deps="board-alert">
            <div class="set-label">${t("settings.hud.styles")}</div>
            ${choiceField("board-style", s?.board_alert_style ?? "panel", [
              { value: "panel", label: t("settings.boardStyle.panel"), hint: t("settings.boardStyle.panelHint") },
              { value: "holo", label: t("settings.boardStyle.holo"), hint: t("settings.boardStyle.holoHint") },
              { value: "banner", label: t("settings.boardStyle.banner"), hint: t("settings.boardStyle.bannerHint") },
              { value: "nav", label: t("settings.boardStyle.nav"), hint: t("settings.boardStyle.navHint") },
            ], "cols-4")}
          </div>
        </div>`,
        { id: "hud-board", badge: hudStyleBadge(4) },
      )}
      ${setCard(
        t("settings.sec.door"),
        t("settings.sec.doorLead"),
        `<div class="form">
          ${previewBtn("door")}
          ${toggleField("door-alert", s?.door_alert_enabled !== false, t("settings.doorAlert"))}
          <p class="muted set-onelook">${t("settings.hud.oneLook")}</p>
        </div>`,
        { id: "hud-door", badge: hudStyleBadge(0) },
      )}
      ${setCard(
        t("settings.sec.threshold"),
        t("settings.sec.thresholdLead"),
        `<div class="form">
          ${previewBtn("threshold")}
          ${toggleField("threshold-alert", thresholdOn, t("settings.threshold"))}
          <p class="muted set-onelook">${t("settings.hud.oneLook")}</p>
          <div class="set-deps ${thresholdOn ? "" : "is-off"}" data-deps="threshold-alert">
            ${pctSlider("alert-h2", t("settings.alertH2"), 0.05, 0.8, 0.05, s?.alert_h2 ?? 0.25)}
            ${pctSlider("alert-qt", t("settings.alertQt"), 0.05, 0.8, 0.05, s?.alert_qt ?? 0.2)}
            ${pctSlider("alert-shields", t("settings.alertShields"), 0.05, 0.8, 0.05, s?.alert_shields ?? 0.25)}
            ${pctSlider("alert-hull", t("settings.alertHull"), 0.05, 0.8, 0.05, s?.alert_hull ?? 0.3)}
            ${pctSlider("alert-oxygen", t("settings.alertOxygen"), 0.05, 0.8, 0.05, s?.alert_oxygen ?? 0.25)}
          </div>
        </div>`,
        { id: "hud-threshold", badge: hudStyleBadge(0) },
      )}
      ${setCard(
        t("settings.sec.diet"),
        t("settings.sec.dietLead"),
        `<div class="form">
          ${previewBtn("diet")}
          ${toggleField("diet-alert", dietOn, t("settings.diet"))}
          <p class="muted set-onelook">${t("settings.hud.oneLook")}</p>
          <div class="set-deps ${dietOn ? "" : "is-off"}" data-deps="diet-alert">
            ${pctSlider("diet-notice", t("settings.dietNotice"), 0.2, 0.9, 0.05, s?.diet_notice ?? 0.5)}
            ${pctSlider("diet-warn", t("settings.dietWarn"), 0.1, 0.7, 0.05, s?.diet_warn ?? 0.25)}
            ${pctSlider("diet-critical", t("settings.dietCritical"), 0.05, 0.4, 0.05, s?.diet_critical ?? 0.1)}
            <p class="muted">${t("settings.dietHelp")}</p>
          </div>
        </div>`,
        { id: "hud-diet", badge: hudStyleBadge(0) },
      )}
      ${setCard(
        t("settings.sec.placeAll"),
        t("settings.sec.placeAllLead"),
        `<div class="form">
          ${toggleField("hud-snap", Boolean(s?.hud_snap_enabled), t("settings.hudSnap"), t("settings.hudSnapHelp"))}
          <div class="set-deps ${s?.hud_snap_enabled ? "" : "is-off"}" data-deps="hud-snap">
            <div class="set-label">${t("settings.hudSnapMode")}</div>
            ${choiceField("hud-snap-mode", s?.hud_snap_mode ?? "both", [
              { value: "edge", label: t("settings.hudSnapMode.edge"), hint: t("settings.hudSnapMode.edgeHint") },
              { value: "mutual", label: t("settings.hudSnapMode.mutual"), hint: t("settings.hudSnapMode.mutualHint") },
              { value: "both", label: t("settings.hudSnapMode.both"), hint: t("settings.hudSnapMode.bothHint") },
            ], "cols-3")}
          </div>
          <div class="toolbar">
            <button class="btn" id="overlay-unlock">${t("settings.unlock")}</button>
            <button class="btn primary" id="overlay-lock">${t("settings.lock")}</button>
            <button class="btn" id="hud-layout-start">${t("settings.hudLayout")}</button>
            <button class="btn" id="hud-layout-reset">${t("settings.hudLayoutReset")}</button>
            <button class="btn primary" id="hud-layout-done">${t("settings.hudLayoutDone")}</button>
          </div>
          <p class="muted">${t("settings.hudLayoutHelp")}</p>
          <p class="muted">${t("settings.voiceOnVoiceTab")}</p>
        </div>`,
        { id: "hud-place" },
      )}
    </div>`;
  }
  if (settingsTab === "callouts") {
    return calloutsPane(s);
  }
  if (settingsTab === "voice") {
    const rawVoice = s?.voice_profile === "raw";
    const blendOff = !s?.voice_blend_zh && !s?.voice_blend_en;
    return `<div class="settings-pane voice-settings">
      ${setCard(
        t("settings.sec.voiceSpeak"),
        t("settings.sec.voiceSpeakLead"),
        `<div class="form">
          ${toggleField("speak-replies", Boolean(s?.speak_replies), t("settings.speak"))}
          <p class="muted">${t("settings.calloutsMoved")}</p>
        </div>`,
      )}
      ${setCard(
        t("settings.sec.voicePick"),
        t("settings.sec.voicePickLead"),
        `<div class="voice-board">
          <div class="toolbar">
            <button class="btn" id="refresh-voices">${t("settings.refreshVoices")}</button>
            <span class="muted" id="voice-status">${voiceStatus || t("settings.voiceCount", { count: voices.length })}</span>
            <button class="btn" id="preview-zh">${t("settings.previewZh")}</button>
            <button class="btn" id="preview-en">${t("settings.previewEn")}</button>
          </div>
          <p class="muted">${t("settings.calloutLangOnCallouts")}</p>
          <div class="voice-picks">
            <div class="voice-card">
              <label>${t("settings.voiceZhLabel")}<select id="voice-zh">${voiceOptions("zh", s?.arrival_voice_zh, voiceFilterZh)}</select></label>
              <input id="voice-filter-zh" value="${voiceFilterZh}" placeholder="${t("settings.searchZh")}" aria-label="${t("settings.searchZh")}" />
            </div>
            <div class="voice-card">
              <label>${t("settings.voiceEnLabel")}<select id="voice-en">${voiceOptions("en", s?.arrival_voice_en, voiceFilterEn)}</select></label>
              <input id="voice-filter-en" value="${voiceFilterEn}" placeholder="${t("settings.searchEn")}" aria-label="${t("settings.searchEn")}" />
            </div>
          </div>
        </div>`,
      )}
      ${setCard(
        t("settings.voiceTone"),
        "",
        `<div class="form">
          <div class="set-label">${t("settings.voiceProfile")}</div>
          ${choiceField("voice-profile", rawVoice ? "raw" : "ai", [
            { value: "ai", label: t("settings.voiceAi") },
            { value: "raw", label: t("settings.voiceRaw") },
          ], "cols-2")}
          <label>${t("settings.emotion")}<select id="voice-style">${styleOptions(s?.arrival_voice_zh, s?.arrival_voice_en, s?.voice_style)}</select></label>
          ${voiceSlider("voice-pitch", t("settings.pitch"), -20, 20, 1, s?.voice_pitch ?? 0, "pitch")}
        </div>`,
      )}
      ${setCard(
        t("settings.voiceMix"),
        "",
        `<div class="form">
          <div class="voice-pair">
            <label>${t("settings.blendZh")}<select id="voice-blend-zh">${blendOptions("zh", s?.voice_blend_zh)}</select></label>
            <label>${t("settings.blendEn")}<select id="voice-blend-en">${blendOptions("en", s?.voice_blend_en)}</select></label>
          </div>
          ${voiceSlider("voice-blend", t("settings.blend"), 0, 0.85, 0.05, s?.voice_blend ?? 0, "pct", blendOff)}
        </div>`,
      )}
      ${setCard(
        t("settings.voicePlay"),
        "",
        `<div class="voice-sliders">
          ${voiceSlider("voice-rate", t("settings.rate"), 0.6, 1.6, 0.1, s?.arrival_voice_rate ?? 1, "rate")}
          ${voiceSlider("voice-volume", t("settings.volume"), 0.2, 1, 0.05, s?.arrival_voice_volume ?? 1, "pct")}
        </div>`,
      )}
      ${setCard(
        t("settings.voiceFxGroup"),
        "",
        `<div class="voice-block ${rawVoice ? "is-raw" : ""}" id="voice-fx-block">
          <p class="muted voice-fx-note">${t("settings.voiceFxRaw")}</p>
          <div class="voice-sliders">
            ${voiceSlider("voice-fx", t("settings.fx"), 0, 1, 0.05, s?.voice_fx ?? 0.62, "pct")}
            ${voiceSlider("voice-chorus", t("settings.chorus"), 0, 2, 0.05, s?.voice_chorus ?? 1, "level")}
            ${voiceSlider("voice-metal", t("settings.metal"), 0, 2, 0.05, s?.voice_metal ?? 1, "level")}
            ${voiceSlider("voice-cabin", t("settings.cabin"), 0, 2, 0.05, s?.voice_cabin ?? 1, "level")}
            ${voiceSlider("voice-bright", t("settings.bright"), 0, 1, 0.05, s?.voice_bright ?? 0.55, "pct")}
          </div>
          <p class="muted">${t("settings.voiceHelp")}</p>
        </div>`,
      )}
    </div>`;
  }
  if (settingsTab === "ai") {
    const cloud = s?.ai_mode === "cloud";
    return `<div class="settings-pane">
      ${setCard(
        t("settings.sec.aiMode"),
        t("settings.sec.aiModeLead"),
        choiceField("ai-mode", cloud ? "cloud" : "local", [
          { value: "local", label: t("settings.local"), hint: t("settings.localHint") },
          { value: "cloud", label: t("settings.cloud"), hint: t("settings.cloudHint") },
        ], "cols-2"),
      )}
      ${setCard(
        t("settings.sec.aiConn"),
        t("settings.sec.aiConnLead"),
        `<div class="form">
          ${cloud ? `
          <label>${t("settings.cloudProvider")}
            <select id="cloud-provider">${providerOptions(false, s?.cloud_provider ?? "openai")}</select>
          </label>
          <label>${t("settings.cloudUrl")}<input id="cloud-url" value="${s?.cloud_base_url ?? ""}" /></label>
          <label>${t("settings.cloudModel")}
            <select id="cloud-model">${modelOptions(cloudModels, s?.cloud_model)}</select>
          </label>
          <div class="toolbar">
            <button class="btn" id="refresh-cloud-models">${t("settings.refreshCloud")}</button>
            <span class="muted" id="cloud-model-status">${cloudModelStatus}</span>
          </div>
          ` : `
          <label>${t("settings.localProvider")}
            <select id="local-provider">${providerOptions(true, detectLocalProvider(s?.local_base_url))}</select>
          </label>
          <label>${t("settings.localUrl")}<input id="local-url" value="${s?.local_base_url ?? ""}" /></label>
          <label>${t("settings.localModel")}
            <select id="local-model">${modelOptions(localModels, s?.local_model)}</select>
          </label>
          <div class="toolbar">
            <button class="btn" id="refresh-local-models">${t("settings.refreshLocal")}</button>
            <span class="muted" id="local-model-status">${localModelStatus}</span>
          </div>
          `}
          <p class="muted">${cloud ? t("settings.cloudOnly") : t("settings.localOnly")}</p>
        </div>`,
      )}
      ${cloud ? setCard(
        t("settings.sec.aiShare"),
        t("settings.sec.aiShareLead"),
        `<div class="form">
          <label>${t("settings.apiKey")}<input id="cloud-key" type="password" placeholder="${s?.cloud_api_key_set ? t("settings.keySaved") : "sk-..."}" /></label>
          ${toggleField("share-cloud", Boolean(s?.share_telemetry_with_cloud), t("settings.share"))}
        </div>`,
      ) : ""}
      ${setCard(
        t("settings.tab.voice"),
        t("settings.voiceOnVoiceTab"),
        `<div class="form">${toggleField("voice-enabled", Boolean(s?.voice_enabled), t("settings.voiceMaster"))}</div>`,
      )}
    </div>`;
  }
  if (settingsTab === "about") {
    return `<div class="settings-pane cols">
      ${setCard(
        t("panel.about"),
        t("about.lead"),
        `<div class="form">
          <p class="muted">${makerContactHtml("about-link")}</p>
          <p class="muted">${t("about.sitesLead")}</p>
          <div class="about-fankit">
            <img class="about-mark about-mark-light" src="/fankit/MadeByTheCommunity_White.png" alt="${t("about.communityAlt")}" />
            <img class="about-mark about-mark-dark" src="/fankit/MadeByTheCommunity_Black.png" alt="${t("about.communityAlt")}" />
            <p class="about-notice">${t("about.unofficial")}</p>
            <p class="about-notice">${t("about.trademark")}</p>
            <p class="about-notice"><a href="https://robertsspaceindustries.com" class="about-link" data-url="https://robertsspaceindustries.com" target="_blank" rel="noreferrer">${t("about.official")}</a></p>
          </div>
        </div>`,
      )}
      ${setCard(
        t("about.sitesTitle"),
        "",
        `<div class="about-sites">${ABOUT_SITES.map((site) => `<a class="about-site about-link" href="${site.href}" data-url="${site.href}" target="_blank" rel="noreferrer"><b>${t(`about.site.${site.id}`)}</b><span>${t(`about.site.${site.id}Body`)}</span><small>${site.href.replace(/^https:\/\//, "")}</small></a>`).join("")}</div>`,
      )}
    </div>`;
  }
  if (settingsTab === "update") {
    return `<div class="settings-pane">${setCard(
      t("settings.sec.update"),
      t("settings.sec.updateLead"),
      `<div class="form">
        <p class="set-version">${t("settings.updateNow", { version: appVersion })}</p>
        ${toggleField("auto-update", s?.auto_update_enabled !== false, t("settings.autoUpdate"))}
        <div class="toolbar">
          <button class="btn" id="check-update">${t("settings.checkUpdate")}</button>
          <button class="btn primary" id="install-update" ${pendingUpdate ? "" : "disabled"}>${t("settings.installUpdate")}</button>
          <span class="muted" id="update-status">${updateStatus || (pendingUpdate ? t("update.found", { version: pendingUpdate.version }) : t("settings.notChecked"))}</span>
        </div>
      </div>`,
    )}</div>`;
  }
  return `<div class="settings-pane">
    ${setCard(
      t("settings.sec.link"),
      t("settings.sec.linkLead"),
      `<div class="form">
        <label>${t("settings.endpoint")}<input id="endpoint" value="${s?.endpoint ?? "127.0.0.1:2942"}" /></label>
        <label>${t("settings.passphrase")}<input id="passphrase" type="password" placeholder="${s?.passphrase_set ? t("settings.passSaved") : t("settings.passCopy")}" /></label>
        ${toggleField("auto-reconnect", s?.auto_reconnect !== false, t("settings.autoReconnect"))}
      </div>`,
    )}
    <div class="set-note">
      <p class="muted">${t("settings.disclaimer")}</p>
      <p class="muted">${makerContactHtml("", "discord-link")}</p>
    </div>
  </div>`;
}

function pctText(value: number) {
  return `${Math.round(value * 100)}%`;
}

function pxText(value: number) {
  return `${Math.round(value)} px`;
}

function arrivalSizeSlider(id: string, label: string, min: number, max: number, step: number, value: number) {
  return `<label>${label}
    <span class="range-line">
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-range-px />
      <span data-range-value>${pxText(value)}</span>
    </span>
    <span class="range-scale"><span>${min} px</span><span>${max} px</span></span>
  </label>`;
}

function rangeText(kind: string, value: number) {
  if (kind === "pitch") return `${value > 0 ? "+" : ""}${Math.round(value)}`;
  if (kind === "rate") return `${value.toFixed(1)}×`;
  if (kind === "level") return value.toFixed(2);
  return pctText(value);
}

function voiceSlider(id: string, label: string, min: number, max: number, step: number, value: number, kind: string, disabled = false) {
  return `<label class="voice-slider"><span>${label}</span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-range-show="${kind}" ${disabled ? "disabled" : ""} /><b data-range-value>${rangeText(kind, value)}</b></label>`;
}

function syncRanges() {
  app.querySelectorAll<HTMLInputElement>('input[type="range"]').forEach((input) => {
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const span = max - min || 1;
    const pct = ((Number(input.value) - min) / span) * 100;
    input.style.setProperty("--pct", `${pct}%`);
    const valueNode = input.parentElement?.querySelector("[data-range-value]");
    if (!valueNode) return;
    if (input.hasAttribute("data-range-pct")) valueNode.textContent = pctText(Number(input.value));
    else if (input.hasAttribute("data-range-px")) valueNode.textContent = pxText(Number(input.value));
    else if (input.dataset.rangeShow) valueNode.textContent = rangeText(input.dataset.rangeShow, Number(input.value));
  });
}

function syncVoiceUi() {
  const raw = app.querySelector<HTMLSelectElement>("#voice-profile")?.value === "raw";
  app.querySelector("#voice-fx-block")?.classList.toggle("is-raw", raw);
  const blendOff = !app.querySelector<HTMLSelectElement>("#voice-blend-zh")?.value && !app.querySelector<HTMLSelectElement>("#voice-blend-en")?.value;
  const blend = app.querySelector<HTMLInputElement>("#voice-blend");
  if (blend) blend.disabled = blendOff;
}

async function saveFavorites(names: string[]) {
  settings = await api.saveSettings({ quick_actions: names });
  render();
}

function bindActionBoard() {
  if (page !== "actions") return;
  let dragName = "";
  app.querySelectorAll<HTMLElement>("[data-drag-action]").forEach((card) => {
    card.addEventListener("dragstart", (event) => {
      dragName = card.dataset.dragAction ?? "";
      card.classList.add("dragging");
      event.dataTransfer?.setData("text/plain", dragName);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    });
    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      dragName = "";
      app.querySelector("[data-favorites-drop]")?.classList.remove("over");
    });
  });
  const drop = app.querySelector<HTMLElement>("[data-favorites-drop]");
  drop?.addEventListener("dragover", (event) => {
    event.preventDefault();
    drop.classList.add("over");
  });
  drop?.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop?.addEventListener("drop", async (event) => {
    event.preventDefault();
    drop.classList.remove("over");
    const name = canonicalAction(event.dataTransfer?.getData("text/plain") || dragName);
    if (!name) return;
    const current = pinnedActions();
    if (current.includes(name)) return;
    if (current.length >= 16) {
      setNoticeRaw(t("actions.quickFull"));
      return;
    }
    await saveFavorites([...current, name]);
  });
  drop?.querySelectorAll<HTMLElement>("[data-drag-action]").forEach((card) => {
    card.addEventListener("dragover", (event) => event.preventDefault());
    card.addEventListener("drop", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const from = canonicalAction(event.dataTransfer?.getData("text/plain") || dragName);
      const to = canonicalAction(card.dataset.dragAction ?? "");
      if (!from || !to || from === to) return;
      const current = pinnedActions().filter((name) => name !== from);
      const index = current.indexOf(to);
      current.splice(index < 0 ? current.length : index, 0, from);
      await saveFavorites(current.slice(0, 16));
    });
  });
}

function bind() {
  syncAnnRail();
  syncRanges();
  app.querySelectorAll<HTMLInputElement>('input[type="range"]').forEach((input) => {
    input.addEventListener("input", () => syncRanges());
  });
  app.querySelector("#win-min")?.addEventListener("click", () => win.minimize());
  app.querySelector("#win-max")?.addEventListener("click", async () => {
    await win.toggleMaximize();
    maximized = await win.isMaximized();
    render();
  });
  app.querySelector("#win-close")?.addEventListener("click", () => win.close());
  app.querySelector(".titlebar")?.addEventListener("dblclick", async (event) => {
    if ((event.target as HTMLElement).closest(".win-controls")) return;
    await win.toggleMaximize();
    maximized = await win.isMaximized();
    render();
  });
  app.querySelectorAll<HTMLButtonElement>("[data-settings-tab]").forEach((btn) => {
    btn.onclick = () => {
      settingsTab = (btn.dataset.settingsTab as SettingsTab) || "link";
      render();
    };
  });
  app.querySelectorAll<HTMLButtonElement>("[data-hud-jump]").forEach((btn) => {
    btn.onclick = () => {
      document.getElementById(btn.dataset.hudJump ?? "")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  });
  app.querySelectorAll<HTMLButtonElement>("[data-hud-preview]").forEach((btn) => {
    btn.onclick = () => {
      void runHudPreview(btn.dataset.hudPreview ?? "");
    };
  });
  app.querySelector("#guide-done")?.addEventListener("click", async () => {
    settings = await api.saveSettings({ setup_done: true });
    render();
  });
  app.querySelector("#log-export")?.addEventListener("click", async () => {
    try {
      const path = await api.exportFlightLog();
      setNoticeKey("log.exported", { path });
    } catch (err) {
      setNoticeRaw(errorLabel(String(err)));
    }
    render();
  });
  app.querySelector("#log-clear")?.addEventListener("click", async () => {
    await api.clearFlightLog();
    flightLog = await api.getFlightLog();
    render();
  });
  app.querySelectorAll<HTMLButtonElement>("[data-pin]").forEach((btn) => {
    btn.onclick = async () => {
      const name = canonicalAction(btn.dataset.pin ?? "");
      const current = pinnedActions();
      const index = current.indexOf(name);
      if (index >= 0) current.splice(index, 1);
      else if (current.length >= 16) {
        setNoticeRaw(t("actions.quickFull"));
        return;
      } else current.push(name);
      settings = await api.saveSettings({ quick_actions: current });
      render();
    };
  });
  bindActionBoard();
  app.querySelectorAll<HTMLButtonElement>("[data-page]").forEach((btn) => {
    btn.onclick = () => {
      page = btn.dataset.page as Page;
      render();
    };
  });
  app.querySelector("#link")?.addEventListener("pointerdown", (event) => {
    if ((event as PointerEvent).button !== 0) return;
    event.preventDefault();
    void toggleLink();
  });
  app.querySelector("#demo")?.addEventListener("click", async () => {
    try {
      await api.startDemo();
      linkWanted = true;
      setNoticeKey("dash.demoStarted");
    } catch (err) {
      setNoticeRaw(errorLabel(String(err)));
    }
    render();
  });
  app.querySelector("#demo-stop")?.addEventListener("pointerdown", (event) => {
    if ((event as PointerEvent).button !== 0 || stopBusy) return;
    event.preventDefault();
    void stopDemo();
  });
  app.querySelector("#overlay")?.addEventListener("click", async () => {
    const next = !(settings?.overlay_enabled ?? false);
    await api.setOverlayVisible(next);
    settings = await api.getSettings();
    render();
  });
  app.querySelectorAll<HTMLButtonElement>("[data-action]").forEach((btn) => {
    btn.onclick = async () => {
      try {
        setNoticeRaw(errorLabel(await api.triggerAction(btn.dataset.action!)));
      } catch (err) {
        setNoticeRaw(errorLabel(String(err)));
      }
      page = "dash";
      render();
    };
  });
  app.querySelector("#action-filter")?.addEventListener("input", (event) => {
    actionFilter = (event.target as HTMLInputElement).value;
    render();
    const input = app.querySelector<HTMLInputElement>("#action-filter");
    input?.focus();
    input?.setSelectionRange(actionFilter.length, actionFilter.length);
  });
  app.querySelector("#send")?.addEventListener("click", sendChat);
  app.querySelector("#chat-input")?.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Enter") sendChat();
  });
  app.querySelector("#voice")?.addEventListener("click", startVoice);
  app.querySelector("#clear-chat")?.addEventListener("click", async () => {
    await api.clearChat();
    chatLog = [];
    render();
  });
  app.querySelector("#confirm-action")?.addEventListener("click", async () => {
    try {
      setNoticeRaw(errorLabel(await api.confirmPending()));
      chatLog.push({ role: "assistant", content: t("ai.executed", { result: noticeText() }) });
    } catch (err) {
      setNoticeRaw(errorLabel(String(err)));
    }
    pending = null;
    render();
  });
  app.querySelector("#cancel-action")?.addEventListener("click", async () => {
    await api.cancelPending();
    pending = null;
    render();
  });
  app.querySelector("#check-update")?.addEventListener("click", () => checkForUpdate(true));
  app.querySelector("#install-update")?.addEventListener("click", () => installUpdate());
  app.querySelector("#ai-mode")?.addEventListener("change", () => switchAiMode());
  app.querySelector("#refresh-local-models")?.addEventListener("click", () => refreshLocalModels());
  app.querySelector("#refresh-cloud-models")?.addEventListener("click", () => refreshCloudModels());
  app.querySelector("#cloud-provider")?.addEventListener("change", () => {
    const id = app.querySelector<HTMLSelectElement>("#cloud-provider")?.value ?? "openai";
    const provider = aiProviders.find((item) => item.id === id);
    const url = app.querySelector<HTMLInputElement>("#cloud-url");
    if (provider && provider.base_url && url) url.value = provider.base_url;
    scheduleSettingsSave(true);
    refreshCloudModels();
  });
  app.querySelector("#local-provider")?.addEventListener("change", () => {
    const id = app.querySelector<HTMLSelectElement>("#local-provider")?.value ?? "ollama";
    const provider = aiProviders.find((item) => item.id === id);
    const url = app.querySelector<HTMLInputElement>("#local-url");
    if (provider && provider.base_url && url) url.value = provider.base_url;
    scheduleSettingsSave(true);
    refreshLocalModels();
  });
  app.querySelector("#discord-link")?.addEventListener("click", (event) => {
    event.preventDefault();
    openUrl("https://discord.com/invite/nK3shTrhx4").catch(() => undefined);
  });
  app.querySelector("#about-link")?.addEventListener("click", () => {
    page = "settings";
    settingsTab = "about";
    render();
  });
  app.querySelectorAll<HTMLAnchorElement>(".about-link").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const url = link.dataset.url;
      if (url) openUrl(url).catch(() => undefined);
    });
  });
  app.querySelector(".tb-prefs")?.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  app.querySelector("#ui-language")?.addEventListener("change", () => {
    const lang = normalizeLang(app.querySelector<HTMLSelectElement>("#ui-language")?.value);
    setLang(lang);
    settingsSaveStatus = "";
    voiceStatus = "";
    localModelStatus = "";
    cloudModelStatus = "";
    if (pendingUpdate) updateStatus = t("update.found", { version: pendingUpdate.version });
    else if (updateStatus) updateStatus = "";
    scheduleSettingsSave(true);
    render();
  });
  app.querySelector("#ui-theme")?.addEventListener("change", () => {
    const theme = normalizeTheme(app.querySelector<HTMLSelectElement>("#ui-theme")?.value);
    applyTheme(theme);
    if (settings) settings.ui_theme = theme;
    scheduleSettingsSave(true);
  });
  app.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
    btn.onclick = async () => {
      const value = btn.id === "copy-pin" ? (app.querySelector<HTMLInputElement>("#lan-pin")?.value ?? "") : (btn.dataset.copy ?? "");
      const ok = await copyText(value);
      btn.textContent = ok ? t("tablet.copied") : t("tablet.copyFail");
      window.setTimeout(() => {
        btn.textContent = t("tablet.copy");
      }, 1200);
    };
  });
  bindFavoriteHotkey();
  bindSettingsChoices();
  bindCalloutSettings();
  if (page === "settings" || page === "tablet") {
    bindSettingsAutosave();
    refreshAiCatalog().catch(() => undefined);
    window.clearTimeout(modelRefreshTimer);
    modelRefreshTimer = window.setTimeout(() => {
      if (page === "settings") refreshAiCatalog().catch(() => undefined);
    }, 5 * 60 * 1000);
  }
  app.querySelector("#overlay-fields-default")?.addEventListener("click", () => setOverlayFields(DEFAULT_OVERLAY_FIELDS));
  app.querySelector("#overlay-fields-all")?.addEventListener("click", () => {
    setOverlayFields(OVERLAY_FIELD_GROUPS.flatMap((group) => [...group.fields]));
  });
  app.querySelectorAll<HTMLInputElement>("[data-overlay-group-all]").forEach((input) => {
    input.addEventListener("change", () => {
      const group = input.closest("[data-overlay-group]");
      group?.querySelectorAll<HTMLInputElement>("[data-overlay-field]").forEach((box) => {
        box.checked = input.checked;
      });
      syncOverlayFieldPicker();
    });
  });
  app.querySelectorAll<HTMLInputElement>("[data-overlay-field]").forEach((input) => {
    input.addEventListener("change", () => syncOverlayFieldPicker());
  });
  syncOverlayFieldPicker();
  app.querySelector("#overlay-unlock")?.addEventListener("click", async () => {
    window.clearTimeout(settingsSaveTimer);
    overlayLockBusy = true;
    try {
      settings = await api.unlockOverlay();
      overlayGeometryDirty = false;
      setNoticeKey("notice.unlocked");
      render();
    } finally {
      overlayLockBusy = false;
    }
  });
  app.querySelector("#hud-layout-start")?.addEventListener("click", async () => {
    window.clearTimeout(settingsSaveTimer);
    await saveSettingsQuiet().catch(() => undefined);
    await api.startHudLayout();
    setNoticeKey("settings.hudLayoutHelp");
    render();
  });
  app.querySelector("#hud-layout-reset")?.addEventListener("click", async () => {
    window.clearTimeout(settingsSaveTimer);
    await saveSettingsQuiet().catch(() => undefined);
    await api.resetHudLayout();
    settings = await api.getSettings();
    setNoticeKey("settings.hudLayoutResetDone");
    render();
  });
  app.querySelector("#hud-layout-done")?.addEventListener("click", async () => {
    await api.finishHudLayout();
    settings = await api.getSettings();
    setNoticeKey("settings.hudLayoutSaved");
    render();
  });
  app.querySelector("#overlay-lock")?.addEventListener("click", async () => {
    window.clearTimeout(settingsSaveTimer);
    overlayLockBusy = true;
    try {
      settings = await api.lockOverlay();
      overlayGeometryDirty = false;
      setNoticeKey("notice.locked");
      page = "dash";
      render();
    } finally {
      overlayLockBusy = false;
    }
  });
  app.querySelector("#preview-zh")?.addEventListener("click", async () => {
    await saveSettingsQuiet();
    await api.previewVoice("zh");
  });
  app.querySelector("#preview-en")?.addEventListener("click", async () => {
    await saveSettingsQuiet();
    await api.previewVoice("en");
  });
  app.querySelector("#refresh-voices")?.addEventListener("click", () => refreshVoices());
  app.querySelector("#voice-filter-zh")?.addEventListener("input", (event) => {
    voiceFilterZh = (event.target as HTMLInputElement).value;
    refreshVoiceSelects();
  });
  app.querySelector("#voice-filter-en")?.addEventListener("input", (event) => {
    voiceFilterEn = (event.target as HTMLInputElement).value;
    refreshVoiceSelects();
  });
  app.querySelector("#voice-zh")?.addEventListener("change", () => refreshStyleSelect());
  app.querySelector("#voice-en")?.addEventListener("change", () => refreshStyleSelect());
  app.querySelector("#voice-profile")?.addEventListener("change", () => syncVoiceUi());
  app.querySelector("#voice-blend-zh")?.addEventListener("change", () => syncVoiceUi());
  app.querySelector("#voice-blend-en")?.addEventListener("change", () => syncVoiceUi());
  syncVoiceUi();
}

async function refreshVoices() {
  voiceStatus = t("voice.refreshing");
  render();
  try {
    voices = await api.listVoices();
    voiceStatus = t("voice.updated", { count: voices.length });
  } catch (err) {
    voiceStatus = t("voice.refreshFail", { error: String(err) });
  }
  render();
}

function refreshVoiceSelects() {
  const zh = app.querySelector<HTMLSelectElement>("#voice-zh");
  const en = app.querySelector<HTMLSelectElement>("#voice-en");
  const blendZh = app.querySelector<HTMLSelectElement>("#voice-blend-zh");
  const blendEn = app.querySelector<HTMLSelectElement>("#voice-blend-en");
  if (zh) zh.innerHTML = voiceOptions("zh", zh.value || settings?.arrival_voice_zh, voiceFilterZh);
  if (en) en.innerHTML = voiceOptions("en", en.value || settings?.arrival_voice_en, voiceFilterEn);
  if (blendZh) blendZh.innerHTML = blendOptions("zh", blendZh.value || settings?.voice_blend_zh);
  if (blendEn) blendEn.innerHTML = blendOptions("en", blendEn.value || settings?.voice_blend_en);
}

function refreshStyleSelect() {
  const style = app.querySelector<HTMLSelectElement>("#voice-style");
  const zh = app.querySelector<HTMLSelectElement>("#voice-zh")?.value;
  const en = app.querySelector<HTMLSelectElement>("#voice-en")?.value;
  if (style) style.innerHTML = styleOptions(zh, en, style.value || settings?.voice_style);
}

function detectLocalProvider(url?: string) {
  const value = (url ?? "").toLowerCase();
  if (value.includes("1234")) return "lmstudio";
  return "ollama";
}

function providerOptions(local: boolean, selected?: string) {
  const list = aiProviders.filter((item) => (local ? item.local || item.id === "custom" : !item.local));
  if (!list.length) return `<option value="${selected ?? ""}">${selected ?? t("models.loading")}</option>`;
  return list
    .map((item) => `<option value="${item.id}" ${item.id === selected ? "selected" : ""}>${providerLabel(item.id, item.name)}</option>`)
    .join("");
}

function modelOptions(models: string[], selected?: string) {
  const list = [...models];
  if (selected && !list.includes(selected)) list.unshift(selected);
  if (!list.length) return `<option value="${selected ?? ""}">${selected || t("models.fetching")}</option>`;
  return list
    .map((item) => `<option value="${item}" ${item === selected ? "selected" : ""}>${item}</option>`)
    .join("");
}

function fillSelect(id: string, html: string, selected?: string) {
  const select = app.querySelector<HTMLSelectElement>(`#${id}`);
  if (!select) return;
  select.innerHTML = html;
  if (selected) select.value = selected;
}

async function refreshLocalModels() {
  const url = app.querySelector<HTMLInputElement>("#local-url")?.value ?? settings?.local_base_url ?? "";
  const provider = app.querySelector<HTMLSelectElement>("#local-provider")?.value ?? "ollama";
  localModelStatus = t("models.local");
  const status = app.querySelector("#local-model-status");
  if (status) status.textContent = localModelStatus;
  try {
    const result = await api.listAiModels(provider, url);
    localModels = result.models;
    localModelStatus = errorLabel(result.message);
    fillSelect("local-model", modelOptions(localModels, settings?.local_model), app.querySelector<HTMLSelectElement>("#local-model")?.value || settings?.local_model);
  } catch (err) {
    localModelStatus = errorLabel(String(err));
  }
  const next = app.querySelector("#local-model-status");
  if (next) next.textContent = localModelStatus;
}

async function refreshCloudModels() {
  const url = app.querySelector<HTMLInputElement>("#cloud-url")?.value ?? settings?.cloud_base_url ?? "";
  const provider = app.querySelector<HTMLSelectElement>("#cloud-provider")?.value ?? settings?.cloud_provider ?? "openai";
  const key = app.querySelector<HTMLInputElement>("#cloud-key")?.value ?? "";
  cloudModelStatus = t("models.cloud");
  const status = app.querySelector("#cloud-model-status");
  if (status) status.textContent = cloudModelStatus;
  try {
    const result = await api.listAiModels(provider, url, key);
    cloudModels = result.models;
    cloudModelStatus = errorLabel(result.message);
    fillSelect("cloud-model", modelOptions(cloudModels, settings?.cloud_model), app.querySelector<HTMLSelectElement>("#cloud-model")?.value || settings?.cloud_model);
  } catch (err) {
    cloudModelStatus = errorLabel(String(err));
  }
  const next = app.querySelector("#cloud-model-status");
  if (next) next.textContent = cloudModelStatus;
}

async function refreshAiCatalog() {
  if (!aiProviders.length) {
    aiProviders = await api.listAiProviders().catch(() => []);
    fillSelect("local-provider", providerOptions(true, detectLocalProvider(settings?.local_base_url)));
    fillSelect("cloud-provider", providerOptions(false, settings?.cloud_provider ?? "openai"), settings?.cloud_provider);
  }
  if (settings?.ai_mode === "cloud") {
    await refreshCloudModels();
  } else {
    await refreshLocalModels();
  }
}

function switchAiMode() {
  if (!settings) return;
  const next = settingsPatch();
  settings = {
    ...settings,
    ai_mode: next.ai_mode === "cloud" ? "cloud" : "local",
    local_base_url: next.local_base_url || settings.local_base_url,
    local_model: next.local_model || settings.local_model,
    cloud_provider: next.cloud_provider || settings.cloud_provider,
    cloud_base_url: next.cloud_base_url || settings.cloud_base_url,
    cloud_model: next.cloud_model || settings.cloud_model,
    share_telemetry_with_cloud: next.share_telemetry_with_cloud,
    voice_enabled: next.voice_enabled,
    speak_replies: next.speak_replies,
    cloud_api_key_set: settings.cloud_api_key_set || Boolean(next.cloud_api_key),
  };
  render();
  scheduleSettingsSave(true);
}

function voiceOptions(lang: "zh" | "en", selected?: string, filter = "") {
  const list = filteredVoices(lang, filter);
  if (!list.length) return `<option value="">${t("voice.none", { lang: lang === "zh" ? t("voice.zh") : t("voice.en") })}</option>`;
  const groups = new Map<string, VoiceInfo[]>();
  for (const voice of list) {
    const key = voice.engine === "neural" ? t("voice.neural", { lang: voice.lang }) : voice.engine === "onecore" ? t("voice.onecore") : t("voice.desktop");
    const bucket = groups.get(key) ?? [];
    bucket.push(voice);
    groups.set(key, bucket);
  }
  return [...groups.entries()]
    .map(([label, items]) => {
      const options = items
        .map((voice) => {
          const mark = voice.id === selected ? "selected" : "";
          return `<option value="${voice.id}" ${mark}>${voice.name}</option>`;
        })
        .join("");
      return `<optgroup label="${label}">${options}</optgroup>`;
    })
    .join("");
}

function filteredVoices(lang: "zh" | "en", filter: string) {
  const needle = filter.trim().toLowerCase();
  return voices.filter((voice) => {
    if (!voice.lang.toLowerCase().startsWith(lang)) return false;
    if (!needle) return true;
    return `${voice.name} ${voice.lang} ${voice.id}`.toLowerCase().includes(needle);
  });
}

function blendOptions(lang: "zh" | "en", selected?: string) {
  const none = `<option value="" ${!selected ? "selected" : ""}>${t("voice.noBlend")}</option>`;
  return none + voiceOptions(lang, selected, lang === "zh" ? voiceFilterZh : voiceFilterEn);
}

function styleOptions(zhId?: string, enId?: string, selected?: string) {
  const styles = new Set<string>();
  for (const id of [zhId, enId]) {
    const voice = voices.find((item) => item.id === id);
    for (const style of voice?.styles ?? []) styles.add(style);
  }
  const current = selected || "auto";
  return ["auto", ...styles]
    .map((style) => `<option value="${style}" ${style === current ? "selected" : ""}>${t(`style.${style}`) === `style.${style}` ? style : t(`style.${style}`)}</option>`)
    .join("");
}

function settingsPatch() {
  const val = (id: string) => app.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)?.value ?? "";
  const checked = (id: string) => app.querySelector<HTMLInputElement>(`#${id}`)?.checked ?? false;
  const present = (id: string) => Boolean(app.querySelector(`#${id}`));
  const text = (id: string, fallback: string) => (present(id) ? val(id) : fallback);
  const flag = (id: string, fallback: boolean) => (present(id) ? checked(id) : fallback);
  const num = (id: string, fallback: number) => {
    if (!present(id)) return fallback;
    const parsed = Number(val(id));
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    endpoint: text("endpoint", settings?.endpoint ?? "127.0.0.1:2942"),
    passphrase: present("passphrase") ? val("passphrase") : "",
    ai_mode: text("ai-mode", settings?.ai_mode ?? "local") || "local",
    local_base_url: text("local-url", settings?.local_base_url ?? ""),
    local_model: text("local-model", settings?.local_model ?? ""),
    cloud_provider: text("cloud-provider", settings?.cloud_provider ?? "openai") || "openai",
    cloud_base_url: text("cloud-url", settings?.cloud_base_url ?? ""),
    cloud_model: text("cloud-model", settings?.cloud_model ?? ""),
    cloud_api_key: present("cloud-key") ? val("cloud-key") : "",
    share_telemetry_with_cloud: flag("share-cloud", settings?.share_telemetry_with_cloud ?? false),
    voice_enabled: flag("voice-enabled", settings?.voice_enabled ?? false),
    speak_replies: flag("speak-replies", settings?.speak_replies ?? false),
    overlay_enabled: flag("overlay-enabled", settings?.overlay_enabled ?? false),
    overlay_locked: flag("overlay-locked", settings?.overlay_locked ?? true),
    overlay_click_through: flag("overlay-locked", settings?.overlay_locked ?? true),
    ...(overlayGeometryDirty
      ? {
          overlay_x: num("overlay-x", settings?.overlay_x ?? 24),
          overlay_y: num("overlay-y", settings?.overlay_y ?? 24),
          overlay_width: num("overlay-width", settings?.overlay_width ?? 460),
          overlay_height: num("overlay-height", settings?.overlay_height ?? 280),
        }
      : {}),
    hud_opacity: num("hud-opacity", settings?.hud_opacity ?? 1),
    hud_snap_enabled: flag("hud-snap", settings?.hud_snap_enabled ?? false),
    hud_snap_mode: (text("hud-snap-mode", settings?.hud_snap_mode ?? "both") || "both") as SettingsView["hud_snap_mode"],
    overlay_style: (text("overlay-style", settings?.overlay_style ?? "panel") || "panel") as SettingsView["overlay_style"],
    arrival_alert_enabled: flag("arrival-alert", settings?.arrival_alert_enabled ?? false),
    arrival_kinds: app.querySelector("[data-arrival-kind]")
      ? [...app.querySelectorAll<HTMLInputElement>("[data-arrival-kind]")].filter((item) => item.checked).map((item) => item.dataset.arrivalKind ?? "")
      : settings?.arrival_kinds ?? [...ARRIVAL_KINDS],
    arrival_voice_enabled: settings?.arrival_voice_enabled ?? true,
    arrival_voice_mode: settings?.arrival_voice_mode ?? "both",
    callout_lang: (text("callout-lang", settings?.callout_lang ?? "ui") || "ui") as SettingsView["callout_lang"],
    callout_items: app.querySelector("[data-callout]")
      ? [...app.querySelectorAll<HTMLInputElement>("[data-callout]")].filter((item) => item.checked).map((item) => item.dataset.callout ?? "")
      : settings?.callout_items ?? DEFAULT_CALLOUT_ITEMS,
    arrival_voice_zh: text("voice-zh", settings?.arrival_voice_zh ?? ""),
    arrival_voice_en: text("voice-en", settings?.arrival_voice_en ?? ""),
    arrival_voice_rate: num("voice-rate", settings?.arrival_voice_rate ?? 1),
    arrival_voice_volume: num("voice-volume", settings?.arrival_voice_volume ?? 1),
    voice_profile: text("voice-profile", settings?.voice_profile ?? "ai") || "ai",
    voice_fx: num("voice-fx", settings?.voice_fx ?? 0.62),
    voice_pitch: num("voice-pitch", settings?.voice_pitch ?? 0),
    voice_style: text("voice-style", settings?.voice_style ?? "auto") || "auto",
    voice_blend_zh: text("voice-blend-zh", settings?.voice_blend_zh ?? ""),
    voice_blend_en: text("voice-blend-en", settings?.voice_blend_en ?? ""),
    voice_blend: num("voice-blend", settings?.voice_blend ?? 0),
    voice_chorus: num("voice-chorus", settings?.voice_chorus ?? 1),
    voice_metal: num("voice-metal", settings?.voice_metal ?? 1),
    voice_cabin: num("voice-cabin", settings?.voice_cabin ?? 1),
    voice_bright: num("voice-bright", settings?.voice_bright ?? 0.55),
    arrival_panel_width: num("arrival-width", settings?.arrival_panel_width ?? 920),
    arrival_panel_height: num("arrival-height", settings?.arrival_panel_height ?? 280),
    arrival_alert_style: (text("arrival-style", settings?.arrival_alert_style ?? "panel") || "panel") as SettingsView["arrival_alert_style"],
    threat_alert_enabled: flag("threat-alert", settings?.threat_alert_enabled ?? false),
    threat_alert_style: (text("threat-style", settings?.threat_alert_style ?? "panel") || "panel") as SettingsView["threat_alert_style"],
    threat_voice_enabled: settings?.threat_voice_enabled ?? true,
    state_voice_enabled: settings?.state_voice_enabled ?? true,
    state_voice_items: settings?.state_voice_items ?? DEFAULT_STATE_VOICE_ITEMS,
    board_alert_enabled: flag("board-alert", settings?.board_alert_enabled ?? true),
    board_alert_style: (text("board-style", settings?.board_alert_style ?? "panel") || "panel") as SettingsView["board_alert_style"],
    board_voice_enabled: settings?.board_voice_enabled ?? true,
    door_alert_enabled: flag("door-alert", settings?.door_alert_enabled ?? true),
    auto_update_enabled: flag("auto-update", settings?.auto_update_enabled ?? true),
    lan_enabled: flag("lan-enabled", settings?.lan_enabled ?? false),
    lan_port: num("lan-port", settings?.lan_port ?? 29420),
    lan_pin: text("lan-pin", settings?.lan_pin ?? ""),
    ui_language: text("ui-language", settings?.ui_language ?? getLang()),
    ui_theme: text("ui-theme", settings?.ui_theme ?? "bridge"),
    auto_reconnect: flag("auto-reconnect", settings?.auto_reconnect ?? true),
    favorites_hotkey: app.querySelector<HTMLButtonElement>("#favorite-hotkey")?.dataset.hotkey || settings?.favorites_hotkey || "Alt+Q",
    favorites_menu_style: (text("favorite-style", settings?.favorites_menu_style ?? "wheel") || "wheel") as SettingsView["favorites_menu_style"],
    overlay_fields: app.querySelector("[data-overlay-field]")
      ? [...app.querySelectorAll<HTMLInputElement>("[data-overlay-field]")].filter((item) => item.checked).map((item) => item.dataset.overlayField ?? "")
      : settings?.overlay_fields ?? [],
    threshold_alert_enabled: flag("threshold-alert", settings?.threshold_alert_enabled ?? true),
    threshold_voice_enabled: settings?.threshold_voice_enabled ?? true,
    alert_h2: num("alert-h2", settings?.alert_h2 ?? 0.25),
    alert_qt: num("alert-qt", settings?.alert_qt ?? 0.2),
    alert_shields: num("alert-shields", settings?.alert_shields ?? 0.25),
    alert_hull: num("alert-hull", settings?.alert_hull ?? 0.3),
    alert_oxygen: num("alert-oxygen", settings?.alert_oxygen ?? 0.25),
    diet_alert_enabled: flag("diet-alert", settings?.diet_alert_enabled ?? true),
    diet_voice_enabled: settings?.diet_voice_enabled ?? true,
    diet_notice: num("diet-notice", settings?.diet_notice ?? 0.5),
    diet_warn: num("diet-warn", settings?.diet_warn ?? 0.25),
    diet_critical: num("diet-critical", settings?.diet_critical ?? 0.1),
  };
}

function hotkeyFromEvent(event: KeyboardEvent) {
  if (["Control", "Shift", "Alt", "Meta"].includes(event.key)) return "";
  const parts: string[] = [];
  if (event.ctrlKey) parts.push("Ctrl");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  if (event.metaKey) parts.push("Super");
  const code = event.code;
  let key = "";
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3);
  else if (/^Digit[0-9]$/.test(code)) key = code.slice(5);
  else if (/^F([1-9]|1[0-2])$/.test(code)) key = code;
  else if (code === "Space") key = "Space";
  else if (code.startsWith("Arrow")) key = code;
  if (!key) return "";
  if (!parts.length && !/^F([1-9]|1[0-2])$/.test(key)) return "";
  parts.push(key);
  return parts.join("+");
}

function bindFavoriteHotkey() {
  const button = app.querySelector<HTMLButtonElement>("#favorite-hotkey");
  const hint = app.querySelector<HTMLElement>("#favorite-hotkey-hint");
  if (!button) return;
  let listening = false;
  const stop = () => {
    listening = false;
    button.classList.remove("listening");
    button.textContent = button.dataset.hotkey ?? "Alt+Q";
    if (hint) hint.hidden = true;
    window.removeEventListener("keydown", onKey, true);
  };
  const onKey = (event: KeyboardEvent) => {
    if (!listening) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") {
      stop();
      return;
    }
    const next = hotkeyFromEvent(event);
    if (!next) return;
    button.dataset.hotkey = next;
    stop();
    scheduleSettingsSave(true);
  };
  button.onclick = () => {
    if (listening) {
      stop();
      return;
    }
    listening = true;
    button.classList.add("listening");
    button.textContent = t("settings.favoriteHotkeyWait");
    if (hint) hint.hidden = false;
    window.addEventListener("keydown", onKey, true);
  };
}

function bindSettingsChoices() {
  app.querySelectorAll<HTMLElement>("[data-choice]").forEach((group) => {
    const input = group.querySelector<HTMLInputElement>("input[type='hidden']");
    if (!input) return;
    group.querySelectorAll<HTMLButtonElement>("[data-choice-value]").forEach((btn) => {
      btn.onclick = () => {
        const next = btn.dataset.choiceValue ?? "";
        if (!next || input.value === next) return;
        input.value = next;
        group.querySelectorAll(".set-choice-btn").forEach((item) => item.classList.toggle("on", item === btn));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      };
      const previewKind = previewKindForChoice(group.dataset.choice ?? "");
      if (previewKind) {
        const previous = btn.onclick;
        btn.onclick = (event) => {
          previous?.call(btn, event);
          void runHudPreview(previewKind);
        };
      }
    });
  });
}

function syncCalloutCounts() {
  app.querySelectorAll<HTMLElement>("[data-callout-group]").forEach((group) => {
    const boxes = [...group.querySelectorAll<HTMLInputElement>("[data-callout]")];
    const on = boxes.filter((item) => item.checked).length;
    const count = group.querySelector("[data-callout-count]");
    if (count) count.textContent = t("settings.calloutCount", { on, total: boxes.length });
  });
}

function applyCalloutFilter() {
  const query = calloutFilter.trim().toLowerCase();
  let visible = 0;
  app.querySelectorAll<HTMLElement>("[data-callout-group]").forEach((group) => {
    let groupVisible = 0;
    group.querySelectorAll<HTMLElement>("[data-callout-card]").forEach((card) => {
      const hay = (card.dataset.calloutText ?? "").toLowerCase();
      const show = !query || hay.includes(query);
      card.hidden = !show;
      if (show) groupVisible += 1;
    });
    group.hidden = groupVisible === 0;
    visible += groupVisible;
  });
  const empty = app.querySelector<HTMLElement>("#callout-empty");
  if (empty) empty.hidden = visible > 0 || !app.querySelector("[data-callout-group]");
}

function setCalloutGroup(group: string, on: boolean) {
  const root = app.querySelector(`[data-callout-group="${group}"]`);
  root?.querySelectorAll<HTMLInputElement>("[data-callout]").forEach((box) => {
    if (!box.closest<HTMLElement>("[data-callout-card]")?.hidden) box.checked = on;
  });
  syncCalloutCounts();
  scheduleSettingsSave(true);
}

function bindCalloutSettings() {
  const search = app.querySelector<HTMLInputElement>("#callout-search");
  if (search) {
    search.addEventListener("input", () => {
      calloutFilter = search.value;
      applyCalloutFilter();
    });
  }
  app.querySelectorAll<HTMLButtonElement>("[data-callout-all]").forEach((btn) => {
    btn.onclick = () => setCalloutGroup(btn.dataset.calloutAll ?? "", true);
  });
  app.querySelectorAll<HTMLButtonElement>("[data-callout-none]").forEach((btn) => {
    btn.onclick = () => setCalloutGroup(btn.dataset.calloutNone ?? "", false);
  });
  app.querySelectorAll<HTMLInputElement>("[data-callout]").forEach((input) => {
    input.addEventListener("change", () => syncCalloutCounts());
  });
  applyCalloutFilter();
}

function syncSettingsDeps(id: string, on: boolean) {
  app.querySelectorAll<HTMLElement>(`[data-deps="${id}"]`).forEach((block) => {
    block.classList.toggle("is-off", !on);
    block.querySelectorAll<HTMLInputElement>("input").forEach((input) => {
      input.disabled = !on;
    });
  });
}

function bindSettingsAutosave() {
  const root = app.querySelector(".settings-scroll") ?? app.querySelector(".tablet-page");
  if (!root) return;
  overlayGeometryDirty = false;
  root.addEventListener("change", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || target.id.startsWith("voice-filter") || target.id === "callout-search") return;
    if (target.id === "ai-mode") return;
    if (target.id === "arrival-alert" || target.id === "board-alert" || target.id === "threshold-alert" || target.id === "diet-alert" || target.id === "hud-snap") {
      syncSettingsDeps(target.id, (target as HTMLInputElement).checked);
    }
    if (target.id === "overlay-locked") {
      const locked = (target as HTMLInputElement).checked;
      window.clearTimeout(settingsSaveTimer);
      overlayLockBusy = true;
      void (locked ? api.lockOverlay() : api.unlockOverlay())
        .then((next) => {
          settings = next;
          overlayGeometryDirty = false;
          setNoticeKey(locked ? "notice.locked" : "notice.unlocked");
          render();
        })
        .finally(() => {
          overlayLockBusy = false;
        });
      return;
    }
    if (target.id === "overlay-x" || target.id === "overlay-y" || target.id === "overlay-width" || target.id === "overlay-height") {
      overlayGeometryDirty = true;
    }
    if (target.id === "state-voice") {
      const on = (target as HTMLInputElement).checked;
      root.querySelectorAll<HTMLInputElement>("[data-state-voice]").forEach((input) => {
        input.disabled = !on;
      });
    }
    scheduleSettingsSave(true);
  });
  root.addEventListener("input", (event) => {
    const target = event.target as HTMLInputElement | null;
    if (!target || target.tagName !== "INPUT") return;
    if (target.type === "checkbox") return;
    if (target.id.startsWith("voice-filter") || target.id === "callout-search") return;
    if (target.id === "overlay-x" || target.id === "overlay-y" || target.id === "overlay-width" || target.id === "overlay-height") {
      overlayGeometryDirty = true;
    }
    scheduleSettingsSave(target.type === "range" ? true : false);
  });
}

function scheduleSettingsSave(immediate: boolean) {
  if (page !== "settings" && page !== "tablet") return;
  window.clearTimeout(settingsSaveTimer);
  settingsSaveStatus = t("settings.saving");
  updateSettingsSaveStatus();
  settingsSaveTimer = window.setTimeout(() => {
    saveSettingsQuiet().catch((err) => {
      settingsSaveStatus = t("settings.saveFail", { error: String(err) });
      updateSettingsSaveStatus();
    });
  }, immediate ? 120 : 450);
}

function updateSettingsSaveStatus() {
  const status = app.querySelector("#settings-save-status");
  if (status) status.textContent = settingsSaveStatus;
}

async function saveSettingsQuiet() {
  if (overlayLockBusy) return;
  if (page !== "settings" && page !== "tablet") return;
  settings = await api.saveSettings(settingsPatch());
  overlayGeometryDirty = false;
  const overlayX = app.querySelector<HTMLInputElement>("#overlay-x");
  const overlayY = app.querySelector<HTMLInputElement>("#overlay-y");
  const overlayW = app.querySelector<HTMLInputElement>("#overlay-width");
  const overlayH = app.querySelector<HTMLInputElement>("#overlay-height");
  if (overlayX) overlayX.value = String(settings.overlay_x);
  if (overlayY) overlayY.value = String(settings.overlay_y);
  if (overlayW) overlayW.value = String(settings.overlay_width);
  if (overlayH) overlayH.value = String(settings.overlay_height);
  settingsSaveStatus = t("settings.saved");
  updateSettingsSaveStatus();
  if (page === "tablet") {
    const list = app.querySelector("#tablet-urls");
    if (list) list.innerHTML = tabletUrlList(settings.lan_urls ?? []);
    app.querySelectorAll<HTMLButtonElement>("#tablet-urls [data-copy]").forEach((btn) => {
      btn.onclick = async () => {
        const value = btn.dataset.copy ?? "";
        const ok = await copyText(value);
        btn.textContent = ok ? t("tablet.copied") : t("tablet.copyFail");
        window.setTimeout(() => {
          btn.textContent = t("tablet.copy");
        }, 1200);
      };
    });
    const pinBtn = app.querySelector<HTMLButtonElement>("#copy-pin");
    if (pinBtn) pinBtn.dataset.copy = settings.lan_pin ?? "";
    const pill = app.querySelector(".tablet-head .status-pill");
    if (pill) {
      const enabled = settings.lan_enabled !== false;
      pill.className = `status-pill ${enabled ? "ok" : ""}`;
      pill.textContent = enabled ? t("tablet.on") : t("tablet.off");
    }
  }
}

async function copyText(value: string) {
  if (!value) return false;
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      await api.copyClipboard(value);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "true");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    }
  }
}

async function sendChat() {
  const input = app.querySelector<HTMLInputElement>("#chat-input");
  const text = input?.value.trim();
  if (!text || chatBusy) return;
  chatBusy = true;
    chatLog.push({ role: "user", content: text });
  if (input) input.value = "";
  render();
  try {
    const result = await api.aiChat(text);
    chatLog.push({ role: "assistant", content: errorLabel(result.reply) });
    pending = result.pending_action;
    if (settings?.speak_replies) speak(result.spoken || errorLabel(result.reply));
  } catch (err) {
    chatLog.push({ role: "assistant", content: errorLabel(String(err)) });
  }
  chatBusy = false;
  render();
}

function startVoice() {
  if (!settings?.voice_enabled) {
    setNoticeKey("ai.needVoice");
    page = "settings";
    render();
    return;
  }
  const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Speech) {
    chatLog.push({ role: "assistant", content: t("ai.noSpeech") });
    render();
    return;
  }
  const rec = new Speech();
  rec.lang = speechLang();
  rec.onresult = (event: any) => {
    const text = event.results[0][0].transcript as string;
    const input = app.querySelector<HTMLInputElement>("#chat-input");
    if (input) input.value = text;
    sendChat();
  };
  rec.onerror = () => {
    chatLog.push({ role: "assistant", content: t("ai.speechFail") });
    render();
  };
  rec.start();
}

function speak(text: string) {
  api.speakText(text).catch(() => {
    if (!("speechSynthesis" in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = /[\u4e00-\u9fff]/.test(text) ? "zh-CN" : "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  });
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));
}

async function checkForUpdate(manual: boolean) {
  if (updateBusy) return;
  updateBusy = true;
  updateStatus = t("update.checking");
  if (page === "settings" || manual) render();
  try {
    const update = await check();
    pendingUpdate = update;
    if (update) {
      updateStatus = t("update.found", { version: update.version });
      setNoticeKey("notice.update", { version: update.version });
    } else {
      updateStatus = t("update.latest");
      if (manual) setNoticeKey("notice.latest");
    }
  } catch (err) {
    pendingUpdate = null;
    updateStatus = t("update.fail", { error: String(err) });
    if (manual) setNoticeRaw(updateStatus);
  }
  updateBusy = false;
  render();
}

async function installUpdate() {
  if (!pendingUpdate || updateBusy) return;
  updateBusy = true;
  updateStatus = t("update.installing");
  setNoticeRaw(updateStatus);
  render();
  try {
    await pendingUpdate.downloadAndInstall();
    updateStatus = t("update.restart");
    render();
    await relaunch();
  } catch (err) {
    updateBusy = false;
    updateStatus = t("update.installFail", { error: String(err) });
    setNoticeRaw(updateStatus);
    render();
  }
}

async function stopDemo() {
  if (stopBusy) return;
  stopBusy = true;
  linkWanted = false;
  thresholdAlert = null;
  pointerHeld = false;
  renderPending = false;
  try {
    await api.disconnect();
    setNoticeKey("dash.demoStopped");
  } catch (err) {
    setNoticeRaw(errorLabel(String(err)));
  } finally {
    stopBusy = false;
    render();
  }
}

async function toggleLink() {
  if (linkActive()) {
    awaitingConnect = false;
    linkWanted = false;
    thresholdAlert = null;
    pointerHeld = false;
    renderPending = false;
    try {
      await api.disconnect();
      setNoticeKey("dash.disconnected");
    } catch (err) {
      setNoticeRaw(errorLabel(String(err)));
    }
    render();
    return;
  }
  try {
    await api.connectGame();
    awaitingConnect = true;
    linkWanted = true;
    setNoticeKey("dash.connecting");
  } catch (err) {
    awaitingConnect = false;
    linkWanted = false;
    setNoticeRaw(errorLabel(String(err)));
    if (/口令|passphrase|Passwort|암호|パスフレーズ/i.test(String(err))) page = "settings";
  }
  pointerHeld = false;
  renderPending = false;
  render();
}

function holdPointer() {
  pointerHeld = true;
  window.clearTimeout(pointerTimer);
  pointerTimer = window.setTimeout(releasePointer, 700);
}

function releasePointer() {
  window.clearTimeout(pointerTimer);
  if (!pointerHeld) return;
  pointerHeld = false;
  if (renderPending) render();
}

async function boot() {
  blockBrowserContextMenu();
  settings = await api.getSettings();
  setLang(normalizeLang(settings.ui_language));
  applyTheme(settings.ui_theme);
  voices = await api.listVoices();
  aiProviders = await api.listAiProviders().catch(() => []);
  snapshot = await api.getSnapshot();
  maximized = await win.isMaximized().catch(() => false);
  appVersion = await getVersion().catch(() => "0.1.25");
  app.addEventListener("pointerdown", holdPointer);
  window.addEventListener("pointerup", releasePointer, true);
  window.addEventListener("pointercancel", releasePointer, true);
  window.addEventListener("blur", releasePointer);
  await onTelemetry((next) => {
    snapshot = next;
    if (next.status === "connected" && (linkWanted || next.demo)) {
      linkWanted = true;
      if (thresholdAlert && !thresholdStillLow()) thresholdAlert = null;
      if (awaitingConnect || noticeIs("dash.connecting", "dash.disconnected")) {
        awaitingConnect = false;
        const inMenu = next.game_state === "menu" || next.vehicle_name === "—" || !next.vehicle_name;
        setNoticeKey(inMenu ? "dash.connectedMenu" : "dash.connected");
      } else if (noticeIs("dash.connectedMenu") && next.vehicle_name && next.vehicle_name !== "—") {
        setNoticeKey("dash.connected");
      }
    } else if (next.status !== "connected") {
      thresholdAlert = null;
      if (next.status === "unauthenticated") {
        awaitingConnect = false;
        setNoticeKey("err.passphrase");
      } else if (next.last_error && (noticeIs("dash.connecting") || awaitingConnect)) {
        setNoticeRaw(errorLabel(next.last_error));
      }
    }
    if (page === "dash" || page === "actions") refreshTelemetryView();
    if (page === "dash") {
      api.getFlightLog().then((next) => {
        flightLog = next;
        paintFlightLog();
      }).catch(() => undefined);
    }
  });
  await onThreshold((alerts) => {
    const first = alerts[0];
    if (!first) {
      thresholdAlert = null;
      if (page === "dash") paintLive();
      return;
    }
    thresholdAlert = first;
    if (page === "dash") paintLive();
    else {
      setNoticeRaw(thresholdNoticeText());
      render();
    }
  });
  await onDiet((alerts) => {
    dietAlerts = alerts;
    if (page === "dash") paintLive();
  });
  await onPending((next) => {
    pending = next;
    if (page === "ai") render();
  });
  render();
  if (settings.auto_update_enabled !== false) {
    checkForUpdate(false).catch(() => undefined);
  }
}

boot().catch((err) => {
  app.textContent = t("boot.fail", { error: errorLabel(String(err)) });
});
