import { listen } from "@tauri-apps/api/event";
import { api } from "./api";
import { normalizeLang, setLang, t } from "./i18n";
import { applyTheme } from "./theme";
import type { DoorAlert } from "./types";
import { blockBrowserContextMenu } from "./context-menu";
import { startPanelFx } from "./alert-fx";
import { bindHudChrome, hudEditing } from "./hud-chrome";

blockBrowserContextMenu();
bindHudChrome();

const root = document.querySelector("#door")!;
let hideTimer = 0;
let stopFx = () => {};

function render(alerts: DoorAlert[]) {
  window.clearTimeout(hideTimer);
  if (!alerts.length) {
    stopFx();
    root.innerHTML = "";
    return;
  }
  const warn = alerts.some((alert) => alert.state === "opened" || alert.state === "unlocked");
  root.innerHTML = `
    <div class="panel ${warn ? "warn" : ""}">
      <div class="scan" aria-hidden="true"></div>
      <div class="kicker">${t("door.title")}</div>
      ${alerts.map((alert) => `<div class="line">${t(`door.${alert.state}`)}</div>`).join("")}
    </div>
  `;
  const host = root.querySelector<HTMLElement>(".panel");
  stopFx();
  if (host) stopFx = startPanelFx(host, warn ? "warn" : "cyan");
  if (!preview && !hudEditing()) {
    hideTimer = window.setTimeout(() => {
      stopFx();
      root.innerHTML = "";
    }, 3200);
  }
}

const preview = new URLSearchParams(location.search).get("preview");
if (preview) {
  document.body.style.background = "#071018";
  api.getSettings().then((settings) => {
    setLang(normalizeLang(settings.ui_language));
    applyTheme(settings.ui_theme);
  }).catch(() => undefined);
  render([{ kind: "open", state: "opened", title_zh: "", title_en: "", detail_zh: "舱门已打开", detail_en: "Doors opened" }]);
} else {
  api.getSettings().then((settings) => {
    setLang(normalizeLang(settings.ui_language));
    applyTheme(settings.ui_theme);
  }).catch(() => undefined);
  listen<DoorAlert[]>("door-alert", (event) => render(event.payload)).catch(() => undefined);
}
