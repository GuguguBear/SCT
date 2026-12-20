import { listen } from "@tauri-apps/api/event";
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
      <div class="rail">THREAT BUS · 舰体告警</div>
      <div class="list">
        ${alerts
          .map(
            (item) => `
          <div class="card ${item.level}">
            <div class="zh">${item.title_zh}</div>
            <div class="en">${item.title_en}</div>
            <div class="detail">${item.detail}</div>
          </div>`,
          )
          .join("")}
      </div>
    </div>
  `;
}

render([]);
listen<ThreatAlert[]>("threat-state", (event) => render(event.payload)).catch(() => undefined);
