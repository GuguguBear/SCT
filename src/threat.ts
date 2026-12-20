import { listen } from "@tauri-apps/api/event";
import { api } from "./api";
import { getLang, normalizeLang, setLang, t } from "./i18n";
import type { ThreatAlert } from "./types";

const root = document.querySelector("#threat")!;

function render(alerts: ThreatAlert[]) {
  if (!alerts.length) {
    root.innerHTML = "";
    return;
  }
  const major = alerts.some((item) => item.level === "major");
  root.innerHTML = `
    <div class="hull ${major ? "major" : "minor"}">
      <div class="rail">${t("threat.rail")}</div>
      <div class="list">
        ${alerts
          .map(
            (item) => `
          <div class="card ${item.level}">
            <div class="zh">${getLang().startsWith("zh") ? item.title_zh : item.title_en}</div>
            <div class="en">${item.title_en}</div>
            <div class="detail">${item.detail}</div>
          </div>`,
          )
          .join("")}
      </div>
    </div>
  `;
}

api.getSettings().then((settings) => setLang(normalizeLang(settings.ui_language))).catch(() => undefined);
render([]);
listen<ThreatAlert[]>("threat-state", (event) => render(event.payload)).catch(() => undefined);
window.setInterval(() => {
  api.getSettings().then((settings) => {
    setLang(normalizeLang(settings.ui_language));
  }).catch(() => undefined);
}, 1500);
