import { listen } from "@tauri-apps/api/event";
import { api } from "./api";
import { getLang, normalizeLang, setLang, t } from "./i18n";
import { applyTheme, getTheme } from "./theme";
import type { ThreatAlert } from "./types";
import { blockBrowserContextMenu } from "./context-menu";
import { startPanelFx } from "./alert-fx";
import { fitWindowTo } from "./fit-window";
import { bindHudChrome } from "./hud-chrome";

blockBrowserContextMenu();
bindHudChrome();

const root = document.querySelector("#threat")!;
let latest: ThreatAlert[] = [];
let lastKey = "";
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

function render(alerts: ThreatAlert[]) {
  latest = alerts;
  const key = `${getLang()}|${alerts.map((item) => `${item.id}:${item.level}:${item.detail}`).join("|")}`;
  if (key === lastKey) return;
  lastKey = key;
  if (!alerts.length) {
    stopFx();
    root.innerHTML = "";
    return;
  }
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

const preview = new URLSearchParams(location.search).get("preview");
if (preview) {
  document.body.style.background = "#071018";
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
    setLang(normalizeLang(settings.ui_language));
    applyTheme(settings.ui_theme);
  }).catch(() => undefined);
  render([]);
  listen<ThreatAlert[]>("threat-state", (event) => render(event.payload)).catch(() => undefined);
  window.setInterval(() => {
    api.getSettings().then((settings) => {
      const next = normalizeLang(settings.ui_language);
      const theme = settings.ui_theme;
      const themeChanged = theme !== getTheme();
      applyTheme(theme);
      if (next === getLang() && !themeChanged) return;
      setLang(next);
      lastKey = "";
      render(latest);
    }).catch(() => undefined);
  }, 1500);
}
