import { listen } from "@tauri-apps/api/event";
import { api } from "./api";
import { getLang, normalizeLang, setLang, t } from "./i18n";
import { applyTheme, getTheme } from "./theme";
import type { DietAlert } from "./types";
import { blockBrowserContextMenu } from "./context-menu";
import { startPanelFx } from "./alert-fx";
import { fitWindowTo } from "./fit-window";
import { bindHudChrome } from "./hud-chrome";

blockBrowserContextMenu();
bindHudChrome();

const root = document.querySelector("#diet")!;
let latest: DietAlert[] = [];
let lastKey = "";
let stopFx = () => {};

function worst(alerts: DietAlert[]) {
  if (alerts.some((item) => item.level === "critical")) return "critical";
  if (alerts.some((item) => item.level === "warn")) return "warn";
  return "notice";
}

function fxTone(level: string) {
  if (level === "critical") return "threat" as const;
  if (level === "warn") return "warn" as const;
  return "cyan" as const;
}

function render(alerts: DietAlert[]) {
  latest = alerts;
  const key = `${getLang()}|${alerts.map((item) => `${item.id}:${item.level}:${item.ratio.toFixed(3)}`).join("|")}`;
  if (key === lastKey) return;
  lastKey = key;
  if (!alerts.length) {
    stopFx();
    root.innerHTML = "";
    return;
  }
  const level = worst(alerts);
  root.innerHTML = `
    <div class="panel ${level}">
      <div class="scan" aria-hidden="true"></div>
      <div class="kicker">${t("diet.title")}</div>
      <div class="level">${t(`diet.${level}`)}</div>
      ${alerts
        .map((item) => {
          const pct = Math.round(item.ratio * 100);
          return `<div class="line">${t(`diet.${item.id}`)} ${pct}%</div><div class="meta">${t(`diet.${item.level}`)}</div>`;
        })
        .join("")}
    </div>
  `;
  const host = root.querySelector<HTMLElement>(".panel");
  stopFx();
  if (host) stopFx = startPanelFx(host, fxTone(level));
  fitWindowTo(".panel").catch(() => undefined);
}

const preview = new URLSearchParams(location.search).get("preview");
if (preview) {
  document.body.style.background = "#071018";
  const level = preview === "warn" || preview === "critical" ? preview : "notice";
  const ratio = level === "critical" ? 0.08 : level === "warn" ? 0.22 : 0.46;
  render([
    { id: "hunger", level, ratio, zh: "", en: "", voice_zh: "", voice_en: "" },
    { id: "thirst", level: "notice", ratio: 0.48, zh: "", en: "", voice_zh: "", voice_en: "" },
  ]);
} else {
  api.getSettings().then((settings) => {
    setLang(normalizeLang(settings.ui_language));
    applyTheme(settings.ui_theme);
  }).catch(() => undefined);
  render([]);
  listen<DietAlert[]>("diet-state", (event) => render(event.payload)).catch(() => undefined);
  window.setInterval(() => {
    api.getSettings().then((settings) => {
      const next = normalizeLang(settings.ui_language);
      const themeChanged = settings.ui_theme !== getTheme();
      applyTheme(settings.ui_theme);
      if (next === getLang() && !themeChanged) return;
      setLang(next);
      lastKey = "";
      render(latest);
    }).catch(() => undefined);
  }, 1500);
}
