import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";

type HudStyle = {
  editing: boolean;
  opacity: number;
};

let editing = false;

function apply(style: HudStyle) {
  editing = style.editing;
  const opacity = Math.min(1, Math.max(0.25, style.opacity || 1));
  document.documentElement.style.opacity = String(opacity);
  document.body.classList.toggle("hud-editing", editing);
  if (editing) document.body.style.pointerEvents = "auto";
}

export function hudEditing() {
  return editing;
}

export function bindHudChrome() {
  const refresh = () => invoke<HudStyle>("hud_layout_state").then(apply).catch(() => undefined);
  refresh();
  listen<HudStyle>("hud-style", (event) => apply(event.payload)).catch(() => undefined);
  window.setInterval(refresh, 1500);
  document.addEventListener("pointerdown", (event) => {
    const pointer = event as PointerEvent;
    if (!editing || pointer.button !== 0) return;
    getCurrentWindow().startDragging().catch(() => undefined);
  });
}
