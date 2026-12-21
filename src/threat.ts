import { listen } from "@tauri-apps/api/event";
import { api } from "./api";
import { getLang, normalizeLang, setLang, t } from "./i18n";
import { applyTheme, getTheme } from "./theme";
import type { SettingsView, ThreatAlert } from "./types";
import { blockBrowserContextMenu } from "./context-menu";
import { startPanelFx } from "./alert-fx";
import { fitWindowTo } from "./fit-window";
import { bindHudChrome } from "./hud-chrome";

blockBrowserContextMenu();
bindHudChrome();

const root = document.querySelector("#threat")!;
let latest: ThreatAlert[] = [];
let lastKey = "";
let style: SettingsView["threat_alert_style"] = "panel";
let stopFx = () => {};

function threatTitle(item: ThreatAlert) {
  if (item.id === "ann_radr" && item.level !== "major") return t("threat.ann_radr.minor");
  return t(`threat.${item.id}`);
}

function threatDetail(item: ThreatAlert) {
  const match = item.detail.match(/(\d+)\s*$/);
  if (item.id === "crime_stat" && match) return t("threat.detail.crime_stat", { value: match[1] });
  if (item.id.startsWith("shield_") && match) return t(`threat.detail.${item.id}`, { value: match[1] });
  const key = item.id === "ann_radr" && item.level !== "major" ? "threat.detail.ann_radr.minor" : `threat.detail.${item.id}`;
  const text = t(key);
  return text === key ? item.detail : text;
}

function threatRank(item: ThreatAlert) {
  const base: Record<string, number> = {
    ann_misl: 100,
    ann_hit: 90,
    ann_radr: item.level === "major" ? 85 : 40,
    ann_prox: 80,
    hull: 70,
    shields: 65,
    shield_front: 64,
    shield_back: 64,
    shield_left: 64,
    shield_right: 64,
    ann_shld: 60,
    ann_pwr: 55,
    ann_wpn: 54,
    ann_thr: 53,
    ann_cool: 52,
    ann_qdrv: 51,
    crime_stat: 20,
  };
  return (base[item.id] ?? 30) + (item.level === "major" ? 10 : 0);
}

function orderedThreats(alerts: ThreatAlert[]) {
  return [...alerts].sort((a, b) => threatRank(b) - threatRank(a) || a.id.localeCompare(b.id));
}

function holoGlyph(id: string) {
  if (id === "ann_misl" || id === "ann_hit") {
    return `<svg class="glyph" viewBox="0 0 42 42" aria-hidden="true"><path d="M21 4 L36 21 L21 38 L6 21 Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M21 12 L28 21 L21 30 L14 21 Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M21 16 L21 24" stroke="currentColor" stroke-width="1.6"/><path d="M17 22 L21 26 L25 22" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
  }
  if (id === "ann_radr") {
    return `<svg class="glyph" viewBox="0 0 42 42" aria-hidden="true"><path d="M8 14 V8 H14 M28 8 H34 V14 M34 28 V34 H28 M14 34 H8 V28" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="21" cy="21" r="5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`;
  }
  if (id === "crime_stat") {
    return `<svg class="glyph" viewBox="0 0 42 42" aria-hidden="true"><path d="M21 6 L36 34 H6 Z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M21 16 V24" stroke="currentColor" stroke-width="1.6"/><circle cx="21" cy="29" r="1.4" fill="currentColor"/></svg>`;
  }
  return `<svg class="glyph" viewBox="0 0 42 42" aria-hidden="true"><path d="M21 5 L37 21 L21 37 L5 21 Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M21 14 V23" stroke="currentColor" stroke-width="1.6"/><circle cx="21" cy="28" r="1.4" fill="currentColor"/></svg>`;
}

function renderPanel(alerts: ThreatAlert[]) {
  const major = alerts.some((item) => item.level === "major");
  root.innerHTML = `
    <div class="hull ${major ? "major" : "minor"}">
      <div class="stripes" aria-hidden="true"></div>
      <div class="sweep" aria-hidden="true"></div>
      <header class="head">
        <span class="beacon" aria-hidden="true"></span>
        <span class="rail">${t("threat.rail")}</span>
        <span class="rule" aria-hidden="true"></span>
        <span class="level">${major ? t("threat.major") : t("threat.minor")}</span>
      </header>
      <div class="list">
        ${alerts
          .map(
            (item) => `
          <article class="card ${item.level}" data-id="${item.id}">
            <span class="glyph" aria-hidden="true"></span>
            <div class="copy">
              <div class="zh">${threatTitle(item)}</div>
              <div class="detail">${threatDetail(item)}</div>
            </div>
            <span class="tag">${item.level === "major" ? t("threat.major") : t("threat.minor")}</span>
          </article>`,
          )
          .join("")}
      </div>
    </div>
  `;
  const host = root.querySelector<HTMLElement>(".hull");
  stopFx();
  if (host) stopFx = startPanelFx(host, major ? "threat" : "warn");
  fitWindowTo(".hull").catch(() => undefined);
}

function renderHolo(alerts: ThreatAlert[]) {
  const ordered = orderedThreats(alerts);
  const primary = ordered[0];
  const rest = ordered.slice(1);
  root.innerHTML = `
    <div class="holo ${primary.level}" data-id="${primary.id}">
      ${holoGlyph(primary.id)}
      <div class="kicker">${t("threat.holo.kicker")}</div>
      <div class="title">${threatTitle(primary)}</div>
      <div class="hint">${threatDetail(primary)}</div>
      ${
        rest.length
          ? `<div class="rest">${rest
              .map((item) => `<span class="${item.level}">${threatTitle(item)}</span>`)
              .join("")}</div>`
          : ""
      }
    </div>
  `;
  stopFx();
  fitWindowTo(".holo", 20).catch(() => undefined);
}

function render(alerts: ThreatAlert[]) {
  latest = alerts;
  const key = `${getLang()}|${getTheme()}|${style}|${alerts.map((item) => `${item.id}:${item.level}:${item.detail}`).join("|")}`;
  if (key === lastKey) return;
  lastKey = key;
  document.body.dataset.threatStyle = style;
  if (!alerts.length) {
    stopFx();
    root.innerHTML = "";
    return;
  }
  if (style === "holo") renderHolo(alerts);
  else renderPanel(alerts);
}

function applySettings(settings: SettingsView) {
  const next = normalizeLang(settings.ui_language);
  const theme = settings.ui_theme;
  const nextStyle = settings.threat_alert_style === "holo" ? "holo" : "panel";
  const changed = next !== getLang() || theme !== getTheme() || nextStyle !== style;
  applyTheme(theme);
  setLang(next);
  style = nextStyle;
  if (!changed) return;
  lastKey = "";
  render(latest);
}

const preview = new URLSearchParams(location.search).get("preview");
const previewStyle = new URLSearchParams(location.search).get("style");
if (preview) {
  document.body.classList.add("preview");
  style = previewStyle === "holo" ? "holo" : "panel";
  const sample: ThreatAlert[] = preview === "multi"
    ? [
        { id: "ann_misl", level: "major", title_zh: "", title_en: "", detail: "", voice_zh: "", voice_en: "" },
        { id: "ann_prox", level: "minor", title_zh: "", title_en: "", detail: "", voice_zh: "", voice_en: "" },
        { id: "shields", level: "minor", title_zh: "", title_en: "", detail: "", voice_zh: "", voice_en: "" },
      ]
    : preview === "lock"
      ? [{ id: "ann_radr", level: "major", title_zh: "", title_en: "", detail: "", voice_zh: "", voice_en: "" }]
      : [{ id: "ann_prox", level: "minor", title_zh: "", title_en: "", detail: "", voice_zh: "", voice_en: "" }];
  render(sample);
} else {
  api.getSettings().then((settings) => {
    applySettings(settings);
  }).catch(() => undefined);
  render([]);
  listen<ThreatAlert[]>("threat-state", (event) => render(event.payload)).catch(() => undefined);
  window.setInterval(() => {
    api.getSettings().then(applySettings).catch(() => undefined);
  }, 1500);
}
