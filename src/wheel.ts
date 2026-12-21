import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, onTelemetry } from "./api";
import { actionLabel, normalizeLang, setLang, t } from "./i18n";
import { actionHint } from "./action-hints";
import { applyTheme } from "./theme";
import { blockBrowserContextMenu } from "./context-menu";
import type { SettingsView, Snapshot } from "./types";

blockBrowserContextMenu();

const root = document.querySelector("#wheel")!;
let settings: SettingsView | null = null;
let snapshot: Snapshot | null = null;
let selected = 0;
let offset = 0;

function favorites() {
  const names = settings?.quick_actions ?? [];
  const live = new Set((snapshot?.actions ?? []).map((action) => action.action_name));
  if (snapshot?.demo) return names;
  return names.filter((name) => live.has(name));
}

function style() {
  return settings?.favorites_menu_style ?? "wheel";
}

function visibleCount() {
  return style() === "dial" ? 7 : 8;
}

function shown() {
  const items = favorites();
  if (style() === "popup" || items.length <= visibleCount()) return items;
  const count = visibleCount();
  return Array.from({ length: count }, (_, index) => items[(offset + index) % items.length]);
}

function render() {
  const items = favorites();
  const view = shown();
  if (!items.length) {
    root.innerHTML = `<div class="menu"><div class="popup"><div class="empty">${t("wheel.empty")}</div></div></div>`;
    return;
  }
  selected = Math.max(0, Math.min(selected, view.length - 1));
  const current = view[selected] ?? view[0];
  if (style() === "popup") {
    root.innerHTML = `<div class="menu"><div class="popup"><h2>${t("panel.quick")}</h2><div class="popup-grid">${view
      .map((name) => `<button data-action="${name}" title="${actionHint(name)}">${actionLabel(name)}</button>`)
      .join("")}</div><p class="muted">${t("wheel.close")}</p></div></div>`;
  } else {
    const radius = style() === "dial" ? 188 : 196;
    root.innerHTML = `<div class="menu"><div class="${style() === "dial" ? "dial" : "ring"}">
      ${view
        .map((name, index) => {
          const angle = style() === "dial"
            ? -Math.PI / 2 + ((index - (view.length - 1) / 2) * Math.PI) / Math.max(view.length, 1)
            : -Math.PI / 2 + (index * 2 * Math.PI) / view.length;
          const x = 260 + Math.cos(angle) * radius;
          const y = 260 + Math.sin(angle) * radius;
          return `<button class="${style() === "dial" ? "dial-item" : "slice"}${index === selected ? " on" : ""}" data-action="${name}" data-index="${index}" title="${actionHint(name)}" style="left:${x}px;top:${y}px">${actionLabel(name)}</button>`;
        })
        .join("")}
      <div class="hub"><div><b>${actionLabel(current)}</b><span>${actionHint(current)}</span></div></div>
      <div class="hint">${t("wheel.help")}</div>
    </div></div>`;
  }
  root.querySelectorAll<HTMLButtonElement>("[data-action]").forEach((btn) => {
    btn.onclick = () => fire(btn.dataset.action ?? "");
    btn.onmouseenter = () => {
      selected = Number(btn.dataset.index ?? selected);
      const hub = root.querySelector(".hub b");
      const detail = root.querySelector(".hub span");
      if (hub) hub.textContent = actionLabel(btn.dataset.action ?? "");
      if (detail) detail.textContent = actionHint(btn.dataset.action ?? "");
      root.querySelectorAll(".slice, .dial-item").forEach((node) => node.classList.toggle("on", node === btn));
    };
  });
}

async function fire(name: string) {
  if (!name) return;
  try {
    await api.triggerAction(name);
  } catch {
    // Keep the menu open so the pilot can try another favorite.
    return;
  }
  await api.hideFavoritesMenu();
}

async function refresh() {
  settings = await api.getSettings().catch(() => settings);
  snapshot = await api.getSnapshot().catch(() => snapshot);
  applyTheme(settings?.ui_theme);
  setLang(normalizeLang(settings?.ui_language));
  render();
}

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") void api.hideFavoritesMenu();
  if (event.key === "Enter") void fire(shown()[selected] ?? "");
  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    selected = (selected + 1) % Math.max(shown().length, 1);
    render();
  }
  if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    selected = (selected - 1 + Math.max(shown().length, 1)) % Math.max(shown().length, 1);
    render();
  }
});

window.addEventListener("wheel", (event) => {
  const items = favorites();
  if (style() === "popup" || items.length <= visibleCount()) return;
  event.preventDefault();
  offset = (offset + (event.deltaY > 0 ? 1 : -1) + items.length) % items.length;
  selected = 0;
  render();
}, { passive: false });

void refresh();
onTelemetry((next) => {
  snapshot = next;
  render();
});
getCurrentWindow().setAlwaysOnTop(true).catch(() => undefined);
window.setInterval(() => {
  void refresh();
}, 1500);
