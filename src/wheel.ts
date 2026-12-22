import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, onFavoritesRefresh, onSettingsChanged, onTelemetry } from "./api";
import { actionLabel, categoryLabel, normalizeLang, setLang, t } from "./i18n";
import { actionHint } from "./action-hints";
import { applyTheme } from "./theme";
import { blockBrowserContextMenu } from "./context-menu";
import type { SettingsView, Snapshot } from "./types";

blockBrowserContextMenu();

const preview = new URLSearchParams(location.search).get("preview");
const root = document.querySelector("#wheel")!;
let settings: SettingsView | null = null;
let snapshot: Snapshot | null = null;
let selected = 0;
let lastRenderKey = "";
let firing = false;
let lastFavoritesKey = "";
let layer: "root" | "emotes" = "root";
let page = 0;
let popupTrim = 0;
let styleOverride: "wheel" | "dial" | "popup" | null = null;
const compareNav = {
  wheel: { layer: "root" as "root" | "emotes", page: 0, selected: 0 },
  dial: { layer: "root" as "root" | "emotes", page: 0, selected: 0 },
  popup: { layer: "root" as "root" | "emotes", page: 0, selected: 0 },
};

const LIGHT_EXTRAS = new Set(["v_lights_on", "v_lights_off"]);
const WHEEL_MAX = 8;
const EMOTE_CATALOG = [
  "emote_agree", "emote_angry", "emote_atease", "emote_attention", "emote_blah", "emote_bored",
  "emote_bow", "emote_burp", "emote_cheer", "emote_chicken", "emote_clap", "emote_come",
  "emote_cry", "emote_dance", "emote_disagree", "emote_failure", "emote_flex", "emote_flirt",
  "emote_gasp", "emote_gloat", "emote_greet", "emote_laugh", "emote_launch", "emote_point",
  "emote_rude", "emote_salute", "emote_sit", "emote_sleep", "emote_smell", "emote_taunt",
  "emote_threaten", "emote_wait", "emote_wave", "emote_whistle",
];
const DEMO_SHIP_ACTIONS = [
  { action_name: "v_toggle_landing_system", category: "flight", holdable: false },
  { action_name: "v_vtol_toggle", category: "flight", holdable: false },
  { action_name: "v_master_mode_set_scm", category: "flight", holdable: false },
  { action_name: "v_master_mode_set_stealth", category: "flight", holdable: false },
  { action_name: "v_lights", category: "vehicle", holdable: false },
  { action_name: "v_toggle_all_doors", category: "vehicle", holdable: false },
  { action_name: "v_toggle_all_doorlocks", category: "vehicle", holdable: false },
  { action_name: "v_light_amplification_toggle", category: "vehicle", holdable: false },
  { action_name: "v_power_toggle", category: "power", holdable: false },
  { action_name: "v_power_toggle_thrusters", category: "power", holdable: false },
  { action_name: "v_power_toggle_weapons", category: "power", holdable: false },
  { action_name: "v_power_toggle_shields", category: "power", holdable: false },
  { action_name: "v_ifcs_vector_decoupling_toggle", category: "ifcs", holdable: false },
  { action_name: "v_ifcs_toggle_esp", category: "ifcs", holdable: false },
  { action_name: "v_ifcs_speed_limiter_toggle", category: "ifcs", holdable: false },
  { action_name: "v_invoke_ping", category: "scanning", holdable: false },
];

type PopupGroup = { id: string; title: string; slots: WheelSlot[] };

type WheelSlot = {
  id: string;
  label: string;
  action?: string;
  available: boolean;
};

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
  return styleOverride ?? settings?.favorites_menu_style ?? "wheel";
}

function applyCompareNav(menuStyle: "wheel" | "dial" | "popup") {
  styleOverride = menuStyle;
  layer = compareNav[menuStyle].layer;
  page = compareNav[menuStyle].page;
  selected = compareNav[menuStyle].selected;
}

function saveCompareNav(menuStyle: "wheel" | "dial" | "popup") {
  compareNav[menuStyle] = { layer, page, selected };
  styleOverride = null;
}

function renderCompare() {
  root.innerHTML = `<div class="compare">
    <nav class="compare-nav">
      <a href="#wheel-preview">滚轮</a>
      <a href="#dial-preview">转盘</a>
      <a href="#popup-preview">弹窗</a>
    </nav>
    <section id="wheel-preview" data-style="wheel"><h3>滚轮</h3><div class="compare-stage"></div></section>
    <section id="dial-preview" data-style="dial"><h3>转盘</h3><div class="compare-stage"></div></section>
    <section id="popup-preview" data-style="popup"><h3>弹窗</h3><div class="compare-stage"></div></section>
  </div>`;
  (["wheel", "dial", "popup"] as const).forEach((menuStyle) => {
    applyCompareNav(menuStyle);
    const stage = root.querySelector(`[data-style="${menuStyle}"] .compare-stage`);
    if (stage) stage.innerHTML = menuHtml(menuStyle);
    saveCompareNav(menuStyle);
  });
  paintSkins();
  fitPopupBoard();
}

function emoteCatalog() {
  const live = [...liveActions()].filter((name) => name.startsWith("emote_"));
  if (live.length) return live;
  if (snapshot?.demo || preview) return EMOTE_CATALOG;
  return [];
}

function actionSlot(name: string): WheelSlot {
  return { id: name, label: actionLabel(name), action: name, available: actionAvailable(name) };
}

function navSlot(id: "__emotes" | "__next" | "__prev" | "__back"): WheelSlot {
  const label = id === "__emotes"
    ? categoryLabel("player_emotes")
    : id === "__next"
      ? t("wheel.next")
      : id === "__prev"
        ? t("wheel.prev")
        : t("wheel.back");
  return { id, label, available: true };
}

function pageSlots(items: WheelSlot[], back: boolean) {
  const backSlots = back ? [navSlot("__back")] : [];
  const baseCap = WHEEL_MAX - backSlots.length;
  if (items.length <= baseCap) {
    page = 0;
    return [...backSlots, ...items];
  }
  const cap = Math.max(1, baseCap - 1);
  const pages = Math.ceil(items.length / cap);
  page = Math.max(0, Math.min(page, pages - 1));
  const slice = items.slice(page * cap, page * cap + cap);
  const turn = page < pages - 1 ? navSlot("__next") : navSlot("__prev");
  return [...backSlots, ...slice, turn];
}

function wheelSlots() {
  if (layer === "emotes") return pageSlots(emoteCatalog().map(actionSlot), true);
  const items = favorites().map(actionSlot);
  if (emoteCatalog().length) items.push(navSlot("__emotes"));
  return pageSlots(items, false);
}

function previewActions() {
  return [
    ...DEMO_SHIP_ACTIONS,
    ...EMOTE_CATALOG.map((action_name) => ({ action_name, category: "player_emotes", holdable: false })),
  ];
}

function popupActions() {
  const actions = [...(snapshot?.actions ?? [])];
  const lights = actions.some((action) => action.action_name === "v_lights");
  const list = lights ? actions.filter((action) => !LIGHT_EXTRAS.has(action.action_name)) : actions;
  if (!list.some((action) => action.action_name.startsWith("emote_"))) {
    for (const name of emoteCatalog()) {
      if (!list.some((action) => action.action_name === name)) {
        list.push({ action_name: name, category: "player_emotes", holdable: false });
      }
    }
  }
  return list;
}

function popupGroups(): PopupGroup[] {
  const groups: PopupGroup[] = [];
  const favs = favorites().map(actionSlot);
  if (favs.length) groups.push({ id: "__favorites", title: t("panel.quick"), slots: favs });
  const order: string[] = [];
  const map = new Map<string, WheelSlot[]>();
  for (const action of popupActions()) {
    const cat = action.category || "other";
    if (!map.has(cat)) {
      order.push(cat);
      map.set(cat, []);
    }
    map.get(cat)?.push(actionSlot(action.action_name));
  }
  const rest = order.filter((id) => id !== "player_emotes");
  const emotes = order.filter((id) => id === "player_emotes");
  for (const id of [...rest, ...emotes]) {
    const slots = map.get(id) ?? [];
    if (slots.length) groups.push({ id, title: categoryLabel(id), slots });
  }
  return groups;
}

function popupViewport() {
  if (preview === "all") return { width: 500, height: 500 };
  return { width: window.innerWidth, height: window.innerHeight };
}

function popupLayout(paged: boolean) {
  const view = popupViewport();
  const width = Math.max(320, view.width - 24);
  const height = Math.max(280, view.height - 24);
  const cols = Math.max(2, Math.min(8, Math.floor((width - 36) / 118)));
  const chip = 40;
  const title = 28;
  const header = 44;
  const pager = paged ? 44 : 10;
  const budget = Math.max(chip + title, height - header - pager - 20 - popupTrim * chip);
  return { width, height, cols, chip, title, budget };
}

function packPopupPages(groups: PopupGroup[], cols: number, chip: number, title: number, budget: number) {
  const pages: PopupGroup[][] = [];
  let current: PopupGroup[] = [];
  let used = 0;
  const heightOf = (count: number) => title + Math.ceil(count / cols) * chip;
  const flush = () => {
    if (current.length) pages.push(current);
    current = [];
    used = 0;
  };
  for (const group of groups) {
    let left = group.slots;
    while (left.length) {
      const room = budget - used;
      const fit = Math.floor((room - title) / chip) * cols;
      if (fit <= 0) {
        if (!current.length) {
          const take = Math.min(left.length, cols);
          current.push({ ...group, slots: left.slice(0, take) });
          left = left.slice(take);
          flush();
          continue;
        }
        flush();
        continue;
      }
      const take = Math.min(left.length, fit);
      current.push({ ...group, slots: left.slice(0, take) });
      used += heightOf(take);
      left = left.slice(take);
      if (left.length) flush();
    }
  }
  flush();
  return pages.length ? pages : [[]];
}

function popupPages() {
  const groups = popupGroups();
  let layout = popupLayout(false);
  let pages = packPopupPages(groups, layout.cols, layout.chip, layout.title, layout.budget);
  if (pages.length > 1) {
    layout = popupLayout(true);
    pages = packPopupPages(groups, layout.cols, layout.chip, layout.title, layout.budget);
  }
  page = Math.max(0, Math.min(page, Math.max(pages.length - 1, 0)));
  return { pages, layout };
}

function popupSlots() {
  const { pages } = popupPages();
  return (pages[page] ?? []).flatMap((group) => group.slots);
}

function popupHtml() {
  const groups = popupGroups();
  if (!groups.length) {
    return `<div class="menu"><div class="popup hd board"><div class="empty">${t("actions.empty")}</div></div></div>`;
  }
  const { pages, layout } = popupPages();
  const current = pages[page] ?? [];
  const slots = current.flatMap((group) => group.slots);
  selected = Math.max(0, Math.min(selected, Math.max(slots.length - 1, 0)));
  let index = 0;
  const body = current.map((group) => {
    const chips = group.slots.map((slot) => {
      const itemIndex = index;
      index += 1;
      const hint = slot.action ? actionHint(slot.action) : slot.label;
      return `<button class="slate-chip${itemIndex === selected ? " on" : ""}${slot.available ? "" : " unavailable"}" data-action="${slot.id}" data-index="${itemIndex}" title="${hint}" ${slot.available ? "" : "disabled"}>${slot.label}</button>`;
    }).join("");
    return `<section class="slate-group"><h3>${group.title}</h3><div class="slate-chips" style="--cols:${layout.cols}">${chips}</div></section>`;
  }).join("");
  const pager = pages.length > 1
    ? `<div class="slate-pager"><button class="slate-page" data-action="__prev" ${page <= 0 ? "disabled" : ""}>${t("wheel.prev")}</button><span>${page + 1} / ${pages.length}</span><button class="slate-page" data-action="__next" ${page >= pages.length - 1 ? "disabled" : ""}>${t("wheel.next")}</button></div>`
    : "";
  return `<div class="menu"><div class="popup hd board" style="width:${layout.width}px;height:${layout.height}px">
    <header class="slate-head"><small>${t("panel.actions")}</small></header>
    <div class="slate-board">${body}</div>
    ${pager}
  </div></div>`;
}

function fitPopupBoard() {
  const board = (preview === "all"
    ? root.querySelector('[data-style="popup"] .slate-board')
    : root.querySelector(".slate-board")) as HTMLElement | null;
  if (!board || board.scrollHeight <= board.clientHeight + 4 || popupTrim >= 10) return;
  popupTrim += 1;
  lastRenderKey = "";
  render();
}

function shown() {
  if (style() === "wheel" || style() === "dial") return wheelSlots().map((slot) => slot.id);
  if (style() === "popup") return popupSlots().map((slot) => slot.id);
  return favorites();
}

function resetWheelNav() {
  layer = "root";
  page = 0;
  selected = 0;
  lastRenderKey = "";
}

function renderKey() {
  const view = shown();
  return [
    style(),
    settings?.ui_language ?? "",
    settings?.ui_theme ?? "",
    String(selected),
    layer,
    String(page),
    String(popupTrim),
    `${window.innerWidth}x${window.innerHeight}`,
    favorites().join(","),
    view.map((name) => `${name}:${actionAvailable(name) ? 1 : 0}`).join(","),
  ].join("|");
}

function slotById(id: string) {
  return wheelSlots().find((slot) => slot.id === id);
}

function highlight(name: string, index: number, from?: HTMLElement) {
  selected = index;
  const scope = from?.closest(".menu") ?? root;
  const hub = scope.querySelector(".hub b");
  const detail = scope.querySelector(".hub span");
  const slot = style() === "wheel" || style() === "dial" || style() === "popup"
    ? (style() === "popup" ? popupSlots().find((item) => item.id === name) : slotById(name)) ?? null
    : null;
  if (hub) hub.textContent = slot?.label ?? actionLabel(name);
  if (detail) {
    const compactHub = Boolean(scope.querySelector(".ring.hd, .dial, .popup.hd.slate"));
    const available = slot ? slot.available : actionAvailable(name);
    detail.textContent = available ? (compactHub ? "" : actionHint(name)) : t("actions.unavailable");
  }
  scope.querySelectorAll<HTMLElement>(".slice, .dial-item, .wedge, .wedge-label, .slate-item, .slate-chip").forEach((node) => {
    node.classList.toggle("on", node.dataset.action === name && Number(node.dataset.index ?? index) === index);
  });
}

function polar(angle: number, radius: number) {
  return [260 + Math.cos(angle) * radius, 260 + Math.sin(angle) * radius] as const;
}

function wedgePath(start: number, end: number, inner: number, outer: number) {
  const large = end - start > Math.PI ? 1 : 0;
  const [x0, y0] = polar(start, outer);
  const [x1, y1] = polar(end, outer);
  const [x2, y2] = polar(end, inner);
  const [x3, y3] = polar(start, inner);
  return `M${x0} ${y0} A${outer} ${outer} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${inner} ${inner} 0 ${large} 0 ${x3} ${y3} Z`;
}

function octagonVerts(pad: number) {
  const size = 520;
  const cut = size / (2 + Math.SQRT2);
  const raw: [number, number][] = [
    [cut, 0], [size - cut, 0],
    [size, cut], [size, size - cut],
    [size - cut, size], [cut, size],
    [0, size - cut], [0, cut],
  ];
  return raw.map(([x, y]) => {
    const dx = x - 260;
    const dy = y - 260;
    const len = Math.hypot(dx, dy) || 1;
    return [x - (dx / len) * pad, y - (dy / len) * pad] as [number, number];
  });
}

function rayOctagonHit(angle: number, verts: [number, number][]) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = Infinity;
  let hit: [number, number] = [260, 260];
  for (let i = 0; i < verts.length; i += 1) {
    const [x1, y1] = verts[i];
    const [x2, y2] = verts[(i + 1) % verts.length];
    const ex = x2 - x1;
    const ey = y2 - y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-6) continue;
    const t = ((x1 - 260) * ey - (y1 - 260) * ex) / den;
    const u = ((x1 - 260) * dy - (y1 - 260) * dx) / den;
    if (t > 0 && u >= -0.001 && u <= 1.001 && t < best) {
      best = t;
      hit = [260 + dx * t, 260 + dy * t];
    }
  }
  return hit;
}

function angleDelta(from: number, to: number) {
  let delta = to - from;
  while (delta < 0) delta += Math.PI * 2;
  while (delta >= Math.PI * 2) delta -= Math.PI * 2;
  return delta;
}

function octagonVertsBetween(verts: [number, number][], start: number, end: number) {
  const span = angleDelta(start, end) || Math.PI * 2;
  return verts
    .map((vert) => ({ vert, delta: angleDelta(start, Math.atan2(vert[1] - 260, vert[0] - 260)) }))
    .filter((item) => item.delta > 0.001 && item.delta < span - 0.001)
    .sort((a, b) => a.delta - b.delta)
    .map((item) => item.vert);
}

function dialFacetPath(start: number, end: number, inner: [number, number][], outer: [number, number][]) {
  const outerStart = rayOctagonHit(start, outer);
  const outerEnd = rayOctagonHit(end, outer);
  const innerEnd = rayOctagonHit(end, inner);
  const innerStart = rayOctagonHit(start, inner);
  const outerMids = octagonVertsBetween(outer, start, end);
  const innerMids = octagonVertsBetween(inner, start, end).reverse();
  const points = [outerStart, ...outerMids, outerEnd, innerEnd, ...innerMids, innerStart];
  return `M${points.map((point) => `${point[0]} ${point[1]}`).join(" L")} Z`;
}

function dialHtml(slots: WheelSlot[], current: WheelSlot) {
  const count = Math.max(slots.length, 1);
  const step = (Math.PI * 2) / count;
  const outer = octagonVerts(8);
  const inner = octagonVerts(168);
  const facets = slots.map((slot, index) => {
    const mid = -Math.PI / 2 + index * step;
    const path = count === 1
      ? `M${outer.map((point) => `${point[0]} ${point[1]}`).join(" L")} Z M${inner.map((point) => `${point[0]} ${point[1]}`).join(" L")} Z`
      : dialFacetPath(mid - step / 2, mid + step / 2, inner, outer);
    return `<path class="wedge${index === selected ? " on" : ""}${slot.available ? "" : " unavailable"}" data-action="${slot.id}" data-index="${index}" d="${path}" fill-rule="evenodd"></path>`;
  }).join("");
  const labels = slots.map((slot, index) => {
    const mid = -Math.PI / 2 + index * step;
    const [x, y] = rayOctagonHit(mid, octagonVerts(78));
    return `<span class="wedge-label${index === selected ? " on" : ""}${slot.available ? "" : " unavailable"}" data-action="${slot.id}" data-index="${index}" style="left:${x}px;top:${y}px">${slot.label}</span>`;
  }).join("");
  const dividers = slots.map((_, index) => {
    const angle = -Math.PI / 2 + (index - 0.5) * step;
    const [x0, y0] = rayOctagonHit(angle, inner);
    const [x1, y1] = rayOctagonHit(angle, outer);
    return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"></line>`;
  }).join("");
  const title = layer === "emotes" ? categoryLabel("player_emotes") : t("panel.quick");
  return `<div class="menu"><div class="dial hd">
    <svg viewBox="0 0 520 520" aria-hidden="true">
      <polygon class="dial-disc" points="${outer.map((point) => point.join(",")).join(" ")}"></polygon>
      ${facets}
      <g class="ring-dividers">${count === 1 ? "" : dividers}</g>
      <polygon class="dial-outer" points="${outer.map((point) => point.join(",")).join(" ")}"></polygon>
      <polygon class="dial-inner" points="${inner.map((point) => point.join(",")).join(" ")}"></polygon>
    </svg>
    ${labels}
    <div class="hub"><div><small>${title}</small><b>${current.label}</b><span>${current.available ? "" : t("actions.unavailable")}</span></div></div>
  </div></div>`;
}

function ringHtml(slots: WheelSlot[], current: WheelSlot) {
  const count = Math.max(slots.length, 1);
  const step = (Math.PI * 2) / count;
  const wedges = slots.map((slot, index) => {
    const mid = -Math.PI / 2 + index * step;
    const path = count === 1
      ? "M260 12 A248 248 0 1 1 259.9 12 L259.9 164 A96 96 0 1 0 260 164 Z"
      : wedgePath(mid - step / 2, mid + step / 2, 96, 248);
    return `<path class="wedge${index === selected ? " on" : ""}${slot.available ? "" : " unavailable"}" data-action="${slot.id}" data-index="${index}" d="${path}"></path>`;
  }).join("");
  const labels = slots.map((slot, index) => {
    const mid = -Math.PI / 2 + index * step;
    const [x, y] = polar(mid, 176);
    return `<span class="wedge-label${index === selected ? " on" : ""}${slot.available ? "" : " unavailable"}" data-action="${slot.id}" data-index="${index}" style="left:${x}px;top:${y}px">${slot.label}</span>`;
  }).join("");
  const dividers = slots.map((_, index) => {
    const angle = -Math.PI / 2 + (index - 0.5) * step;
    const [x0, y0] = polar(angle, 96);
    const [x1, y1] = polar(angle, 248);
    return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"></line>`;
  }).join("");
  const title = layer === "emotes" ? categoryLabel("player_emotes") : t("panel.quick");
  return `<div class="menu"><div class="ring hd">
    <svg viewBox="0 0 520 520" aria-hidden="true">
      <circle class="ring-disc" cx="260" cy="260" r="252"></circle>
      ${wedges}
      <g class="ring-dividers">${count === 1 ? "" : dividers}</g>
      <circle class="ring-outer" cx="260" cy="260" r="252"></circle>
      <circle class="ring-inner" cx="260" cy="260" r="96"></circle>
    </svg>
    ${labels}
    <div class="hub"><div><small>${title}</small><b>${current.label}</b><span>${current.available ? "" : t("actions.unavailable")}</span></div></div>
  </div></div>`;
}

function menuHtml(menuStyle: "wheel" | "dial" | "popup") {
  if (menuStyle === "popup") return popupHtml();
  const items = favorites();
  const view = shown();
  if (!items.length && !emoteCatalog().length) {
    return `<div class="menu"><div class="popup hd"><div class="empty">${t("wheel.empty")}</div></div></div>`;
  }
  selected = Math.max(0, Math.min(selected, view.length - 1));
  if (menuStyle === "wheel") {
    const slots = wheelSlots();
    selected = Math.max(0, Math.min(selected, slots.length - 1));
    return ringHtml(slots, slots[selected] ?? slots[0]);
  }
  const slots = wheelSlots();
  selected = Math.max(0, Math.min(selected, slots.length - 1));
  return dialHtml(slots, slots[selected] ?? slots[0]);
}

function paintSkins() {
}

function render() {
  if (preview === "all") {
    if (styleOverride) saveCompareNav(styleOverride);
    renderCompare();
    return;
  }
  const key = renderKey();
  if (key === lastRenderKey && root.childElementCount) return;
  lastRenderKey = key;
  root.innerHTML = menuHtml(style());
  paintSkins();
  if (style() === "popup") fitPopupBoard();
}

function activate(id: string) {
  if (id === "__emotes") {
    layer = "emotes";
    page = 0;
    selected = 0;
    lastRenderKey = "";
    render();
    return;
  }
  if (id === "__next" || id === "__prev") {
    page += id === "__next" ? 1 : -1;
    selected = 0;
    lastRenderKey = "";
    render();
    return;
  }
  if (id === "__back") {
    layer = "root";
    page = 0;
    selected = 0;
    lastRenderKey = "";
    render();
    return;
  }
  void fire(id);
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
  const nextKey = favorites().join(",");
  if (nextKey !== lastFavoritesKey) {
    lastFavoritesKey = nextKey;
    resetWheelNav();
  }
  render();
}

root.addEventListener("click", (event) => {
  const btn = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-action]");
  if (!btn || btn.classList.contains("unavailable") || (btn instanceof HTMLButtonElement && btn.disabled)) return;
  if (preview === "all") {
    const menuStyle = btn.closest<HTMLElement>("[data-style]")?.dataset.style;
    if (menuStyle === "wheel" || menuStyle === "dial" || menuStyle === "popup") {
      applyCompareNav(menuStyle);
      activate(btn.dataset.action ?? "");
      saveCompareNav(menuStyle);
      return;
    }
  }
  activate(btn.dataset.action ?? "");
});

root.addEventListener("mouseover", (event) => {
  const btn = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-action]");
  if (!btn) return;
  if (preview === "all") {
    const menuStyle = btn.closest<HTMLElement>("[data-style]")?.dataset.style;
    if (menuStyle === "wheel" || menuStyle === "dial" || menuStyle === "popup") {
      applyCompareNav(menuStyle);
      highlight(btn.dataset.action ?? "", Number(btn.dataset.index ?? selected), btn);
      saveCompareNav(menuStyle);
      return;
    }
  }
  highlight(btn.dataset.action ?? "", Number(btn.dataset.index ?? selected), btn);
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (layer === "emotes") {
      activate("__back");
      return;
    }
    void api.hideFavoritesMenu();
  }
  if (event.key === "Enter") activate(shown()[selected] ?? "");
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
  if (preview === "all") return;
  if (style() === "popup") {
    const pages = popupPages().pages.length;
    if (pages <= 1) return;
    event.preventDefault();
    page = Math.max(0, Math.min(pages - 1, page + (event.deltaY > 0 ? 1 : -1)));
    selected = 0;
    lastRenderKey = "";
    render();
    return;
  }
  const items = shown();
  if (items.length <= 1) return;
  event.preventDefault();
  selected = (selected + (event.deltaY > 0 ? 1 : -1) + items.length) % items.length;
  lastRenderKey = "";
  render();
}, { passive: false });

window.addEventListener("resize", () => {
  popupTrim = 0;
  lastRenderKey = "";
  render();
});

if (preview === "all") {
  document.body.classList.add("preview", "compare");
  settings = {
    ui_theme: "lime",
    ui_language: "zh-CN",
    favorites_menu_style: "popup",
    quick_actions: ["v_lights", "v_toggle_all_doors", "v_toggle_landing_system", "emote_agree", "emote_wave"],
  } as SettingsView;
  snapshot = {
    demo: true,
    actions: previewActions(),
  } as unknown as Snapshot;
  applyTheme("lime");
  setLang("zh-CN");
  renderCompare();
} else if (preview) {
  document.body.classList.add("preview");
  settings = {
    ui_theme: "lime",
    ui_language: "zh-CN",
    favorites_menu_style: preview === "wheel" || preview === "dial" ? preview : "popup",
    quick_actions: ["v_lights", "v_toggle_all_doors", "v_toggle_landing_system", "emote_agree", "emote_wave"],
  } as SettingsView;
  snapshot = {
    demo: true,
    actions: previewActions(),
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
  void onSettingsChanged((next) => {
    settings = next;
    void refresh();
  });
  void onFavoritesRefresh(() => {
    resetWheelNav();
    void refresh();
  });
  getCurrentWindow().setAlwaysOnTop(true).catch(() => undefined);
  getCurrentWindow().onFocusChanged(({ payload }) => {
    if (payload) void refresh();
  }).catch(() => undefined);
  window.setInterval(() => {
    void refresh();
  }, 1500);
}
