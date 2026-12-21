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
let lastRenderKey = "";
let firing = false;

const LIGHT_EXTRAS = new Set(["v_lights_on", "v_lights_off"]);

function liveActions() {
  return new Set((snapshot?.actions ?? []).map((action) => action.action_name));
}

function canonicalAction(name: string) {
  return LIGHT_EXTRAS.has(name) && liveActions().has("v_lights") ? "v_lights" : name;
}

function favorites() {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const name of settings?.quick_actions ?? []) {
    const canonical = canonicalAction(name);
    if (!canonical || seen.has(canonical)) continue;
    seen.add(canonical);
    names.push(canonical);
  }
  return names;
}

function actionAvailable(name: string) {
  if (snapshot?.demo) return true;
  return liveActions().has(name);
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

function renderKey() {
  const view = shown();
  return [
    style(),
    settings?.ui_language ?? "",
    settings?.ui_theme ?? "",
    String(offset),
    favorites().join(","),
    view.map((name) => `${name}:${actionAvailable(name) ? 1 : 0}`).join(","),
  ].join("|");
}

function highlight(name: string, index: number) {
  selected = index;
  const hub = root.querySelector(".hub b");
  const detail = root.querySelector(".hub span");
  if (hub) hub.textContent = actionLabel(name);
  if (detail) detail.textContent = actionAvailable(name) ? actionHint(name) : t("actions.unavailable");
  root.querySelectorAll<HTMLElement>(".slice, .dial-item").forEach((node) => {
    node.classList.toggle("on", node.dataset.action === name && Number(node.dataset.index ?? index) === index);
  });
}

function render() {
  const items = favorites();
  const view = shown();
  const key = renderKey();
  if (key === lastRenderKey && root.childElementCount) return;
  lastRenderKey = key;
  if (!items.length) {
    root.innerHTML = `<div class="menu"><div class="popup"><div class="empty">${t("wheel.empty")}</div></div></div>`;
    return;
  }
  selected = Math.max(0, Math.min(selected, view.length - 1));
  const current = view[selected] ?? view[0];
  if (style() === "popup") {
    root.innerHTML = `<div class="menu"><div class="popup"><h2>${t("panel.quick")}</h2><div class="popup-grid">${view
      .map((name) => {
        const available = actionAvailable(name);
        return `<button data-action="${name}" title="${actionHint(name)}" ${available ? "" : "disabled"}><span>${actionLabel(name)}</span>${available ? "" : `<small>${t("actions.unavailable")}</small>`}</button>`;
      })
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
          const available = actionAvailable(name);
          return `<button class="${style() === "dial" ? "dial-item" : "slice"}${index === selected ? " on" : ""}${available ? "" : " unavailable"}" data-action="${name}" data-index="${index}" title="${actionHint(name)}" style="left:${x}px;top:${y}px" ${available ? "" : "disabled"}>${actionLabel(name)}</button>`;
        })
        .join("")}
      <div class="hub"><div><b>${actionLabel(current)}</b><span>${actionAvailable(current) ? actionHint(current) : t("actions.unavailable")}</span></div></div>
      <div class="hint">${t("wheel.help")}</div>
    </div></div>`;
  }
}

async function fire(name: string) {
  if (!name || firing || !actionAvailable(name)) return;
  firing = true;
  try {
    await api.triggerAction(name);
  } catch {
    // Keep the menu open so the pilot can try another favorite.
    firing = false;
    return;
  }
  firing = false;
  await api.hideFavoritesMenu();
}

async function refresh() {
  settings = await api.getSettings().catch(() => settings);
  snapshot = await api.getSnapshot().catch(() => snapshot);
  applyTheme(settings?.ui_theme);
  setLang(normalizeLang(settings?.ui_language));
  render();
}

root.addEventListener("click", (event) => {
  const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-action]");
  if (!btn || btn.disabled) return;
  void fire(btn.dataset.action ?? "");
});

root.addEventListener("mouseover", (event) => {
  const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-action]");
  if (!btn) return;
  highlight(btn.dataset.action ?? "", Number(btn.dataset.index ?? selected));
});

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

const preview = new URLSearchParams(location.search).get("preview");
if (preview) {
  document.body.classList.add("preview");
  settings = {
    ui_theme: "lime",
    ui_language: "zh-CN",
    favorites_menu_style: preview === "wheel" || preview === "dial" ? preview : "popup",
    quick_actions: ["emote_agree", "emote_chicken", "emote_flex", "emote_salute", "emote_gloat", "emote_sit", "emote_bow", "emote_dance", "emote_sleep"],
  } as SettingsView;
  snapshot = {
    demo: true,
    actions: ["emote_agree", "emote_chicken", "emote_flex", "emote_salute", "emote_gloat", "emote_sit", "emote_bow", "emote_dance", "emote_sleep"].map((action_name) => ({
      action_name,
      category: "player_emotes",
      holdable: false,
    })),
  } as unknown as Snapshot;
  applyTheme(settings.ui_theme);
  setLang(normalizeLang(settings.ui_language));
  render();
} else {
  void refresh();
  onTelemetry((next) => {
    snapshot = next;
    render();
  });
  getCurrentWindow().setAlwaysOnTop(true).catch(() => undefined);
  window.setInterval(() => {
    void refresh();
  }, 1500);
}
