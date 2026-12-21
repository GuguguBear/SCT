import { listen } from "@tauri-apps/api/event";
import { api, onArrival } from "./api";
import { getLang, normalizeLang, setLang, t } from "./i18n";
import { applyTheme, themePaint } from "./theme";
import type { ArrivalAlert } from "./types";
import { blockBrowserContextMenu } from "./context-menu";
import { holdWithFx } from "./alert-fx";
import { drawFittedText } from "./canvas-text";
import { bindHudChrome, hudEditing } from "./hud-chrome";

blockBrowserContextMenu();
bindHudChrome();

const root = document.querySelector("#arrival")!;
let raf = 0;
let holdTimer = 0;
let lastAlert: ArrivalAlert | null = null;

function arrivalCopy(alert: ArrivalAlert) {
  const lang = getLang();
  const kindKey = ["system", "star", "planet", "moon", "city", "station", "jump", "poi"].includes(alert.kind) ? `arrival.${alert.kind}` : "arrival.title";
  const place = lang.startsWith("zh") ? alert.name_zh || alert.name_en : alert.name_en || alert.name_zh;
  return { kind: t(kindKey), place, title: t("arrival.at", { name: place }), path: alert.path };
}

function pixelRatio() {
  return Math.max(1, window.devicePixelRatio || 1);
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  const dpr = pixelRatio();
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { canvas, ctx };
}

function drawPanel(alert: ArrivalAlert, width: number, height: number, style: "panel" | "holo" | "banner" | "nav") {
  const { canvas, ctx } = makeCanvas(width, height);
  if (style === "holo") return drawHolo(ctx, canvas, alert, width, height);
  if (style === "banner") return drawBanner(ctx, canvas, alert, width, height);
  if (style === "nav") return drawNav(ctx, canvas, alert, width, height);

  const pad = 12;
  const x = pad;
  const y = pad;
  const panelW = width - pad * 2;
  const panelH = height - pad * 2;

  const paint = themePaint();
  ctx.fillStyle = paint.fill;
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeStyle = paint.stroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, panelW - 2, panelH - 2);
  ctx.fillStyle = paint.bar;
  ctx.fillRect(x, y, 8, panelH);
  ctx.fillRect(x, y, panelW, 4);
  drawCorners(ctx, x, y, panelW, panelH, paint.accentSoft);

  const titleSize = Math.max(13, Math.round(height * 0.075));
  const nameSize = Math.max(26, Math.round(height * 0.22));
  const enSize = Math.max(15, Math.round(height * 0.09));
  const pathSize = Math.max(12, Math.round(height * 0.055));
  const copy = arrivalCopy(alert);
  const maxTextW = panelW - 56;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 16, y + 8, panelW - 28, panelH - 16);
  ctx.clip();
  ctx.textAlign = "center";
  ctx.fillStyle = paint.title;
  drawFittedText(ctx, copy.kind, width / 2, y + panelH * 0.17, maxTextW, titleSize, { family: paint.font });

  ctx.shadowColor = paint.glow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = paint.name;
  drawFittedText(ctx, copy.title, width / 2, y + panelH * 0.46, maxTextW, nameSize, {
    maxLines: 2,
    maxHeight: panelH * 0.4,
    family: paint.font,
  });
  ctx.shadowBlur = 0;

  ctx.fillStyle = paint.amber;
  drawFittedText(ctx, copy.place, width / 2, y + panelH * 0.74, maxTextW, enSize, {
    family: paint.font,
  });

  ctx.fillStyle = paint.muted;
  drawFittedText(ctx, copy.path, width / 2, y + panelH * 0.88, maxTextW, pathSize, { weight: 500, family: paint.font });
  ctx.restore();
  return canvas;
}

function drawHolo(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  alert: ArrivalAlert,
  width: number,
  height: number,
) {
  const paint = themePaint();
  const copy = arrivalCopy(alert);
  const maxTextW = width - 48;
  ctx.save();
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = paint.title;
  drawFittedText(ctx, copy.kind, width / 2, height * 0.22, maxTextW, Math.max(13, Math.round(height * 0.08)), { family: paint.font });
  ctx.fillStyle = paint.name;
  drawFittedText(ctx, copy.title, width / 2, height * 0.48, maxTextW, Math.max(28, Math.round(height * 0.24)), {
    maxLines: 2,
    maxHeight: height * 0.36,
    family: paint.font,
  });
  ctx.strokeStyle = paint.accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 70, height * 0.62);
  ctx.lineTo(width / 2 + 70, height * 0.62);
  ctx.stroke();
  ctx.fillStyle = paint.amber;
  drawFittedText(ctx, copy.place, width / 2, height * 0.74, maxTextW, Math.max(15, Math.round(height * 0.09)), { family: paint.font });
  ctx.fillStyle = paint.muted;
  drawFittedText(ctx, copy.path, width / 2, height * 0.88, maxTextW, Math.max(12, Math.round(height * 0.055)), { weight: 500, family: paint.font });
  ctx.restore();
  return canvas;
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  alert: ArrivalAlert,
  width: number,
  height: number,
) {
  const paint = themePaint();
  const copy = arrivalCopy(alert);
  const pad = 10;
  ctx.fillStyle = "rgba(3, 10, 14, 0.42)";
  ctx.fillRect(pad, pad, width - pad * 2, height - pad * 2);
  ctx.fillStyle = paint.bar;
  ctx.fillRect(pad, pad, 6, height - pad * 2);
  const maxTextW = width - 56;
  ctx.save();
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = paint.title;
  drawFittedText(ctx, `${copy.kind} · ${copy.path}`, width / 2, height * 0.32, maxTextW, 13, { family: paint.font });
  ctx.fillStyle = paint.name;
  drawFittedText(ctx, copy.title, width / 2, height * 0.58, maxTextW, Math.max(22, Math.round(height * 0.28)), { family: paint.font });
  ctx.fillStyle = paint.amber;
  drawFittedText(ctx, copy.place, width / 2, height * 0.82, maxTextW, 14, { family: paint.font });
  ctx.restore();
  return canvas;
}

function drawNav(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  alert: ArrivalAlert,
  width: number,
  height: number,
) {
  const paint = themePaint();
  const copy = arrivalCopy(alert);
  const x = 28;
  const maxTextW = width - 48;
  ctx.fillStyle = paint.bar;
  ctx.fillRect(12, 16, 3, height - 32);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = paint.title;
  drawFittedText(ctx, copy.kind, x, height * 0.2, maxTextW, 14, { family: paint.font, align: "left" });
  ctx.fillStyle = paint.name;
  drawFittedText(ctx, copy.title, x, height * 0.46, maxTextW, Math.max(24, Math.round(height * 0.2)), {
    maxLines: 2,
    maxHeight: height * 0.36,
    family: paint.font,
    align: "left",
  });
  ctx.fillStyle = paint.amber;
  drawFittedText(ctx, copy.place, x, height * 0.7, maxTextW, 16, { family: paint.font, align: "left" });
  ctx.fillStyle = paint.muted;
  drawFittedText(ctx, copy.path, x, height * 0.86, maxTextW, 13, { weight: 500, family: paint.font, align: "left" });
  ctx.restore();
  return canvas;
}

function drawCorners(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  const arm = 18;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + arm);
  ctx.lineTo(x, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x + w - arm, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + arm);
  ctx.moveTo(x, y + h - arm);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + arm, y + h);
  ctx.moveTo(x + w - arm, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - arm);
  ctx.stroke();
}

function blitMosaic(
  dest: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  pixel: number,
  alpha: number,
) {
  const w = source.width;
  const h = source.height;
  dest.setTransform(1, 0, 0, 1, 0, 0);
  dest.clearRect(0, 0, w, h);
  dest.save();
  dest.globalAlpha = alpha;
  dest.imageSmoothingEnabled = pixel <= 1.05;
  if (pixel <= 1.05) {
    dest.drawImage(source, 0, 0);
  } else {
    const sw = Math.max(1, Math.floor(w / pixel));
    const sh = Math.max(1, Math.floor(h / pixel));
    const buffer = document.createElement("canvas");
    buffer.width = sw;
    buffer.height = sh;
    const bufferCtx = buffer.getContext("2d")!;
    bufferCtx.imageSmoothingEnabled = false;
    bufferCtx.drawImage(source, 0, 0, sw, sh);
    dest.imageSmoothingEnabled = false;
    dest.drawImage(buffer, 0, 0, sw, sh, 0, 0, w, h);
  }
  dest.restore();
}

function animate(
  canvas: HTMLCanvasElement,
  source: HTMLCanvasElement,
  fromPixel: number,
  toPixel: number,
  fromAlpha: number,
  toAlpha: number,
  duration: number,
) {
  return new Promise<void>((resolve) => {
    const ctx = canvas.getContext("2d")!;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t * t * (3 - 2 * t);
      const pixel = fromPixel + (toPixel - fromPixel) * eased;
      const alpha = fromAlpha + (toAlpha - fromAlpha) * eased;
      blitMosaic(ctx, source, pixel, alpha);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        resolve();
      }
    };
    raf = requestAnimationFrame(tick);
  });
}

async function show(alert: ArrivalAlert) {
  cancelAnimationFrame(raf);
  window.clearTimeout(holdTimer);
  lastAlert = alert;
  const settings = await api.getSettings().catch(() => null);
  setLang(normalizeLang(settings?.ui_language));
  applyTheme(settings?.ui_theme);
  const style = previewStyle === "holo" || previewStyle === "banner" || previewStyle === "panel" || previewStyle === "nav"
    ? previewStyle
    : settings?.arrival_alert_style === "holo" || settings?.arrival_alert_style === "banner" || settings?.arrival_alert_style === "nav"
      ? settings.arrival_alert_style
      : "panel";
  if (!preview) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
  const width = preview
    ? style === "nav"
      ? 520
      : Math.max(480, settings?.arrival_panel_width ?? window.innerWidth)
    : Math.max(1, Math.round(window.innerWidth));
  const rawHeight = Math.max(style === "banner" ? 120 : 160, settings?.arrival_panel_height ?? window.innerHeight);
  const styledHeight = style === "banner" ? Math.min(rawHeight, 168) : style === "nav" ? Math.min(Math.max(rawHeight, 160), 220) : rawHeight;
  const height = preview ? styledHeight : Math.max(1, Math.round(window.innerHeight));
  root.innerHTML = `<canvas id="mosaic"></canvas>`;
  const canvas = document.querySelector("#mosaic") as HTMLCanvasElement;
  const source = drawPanel(alert, width, height, style);
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  await animate(canvas, source, 36, 1, 0.2, 1, 900);
  await holdWithFx(canvas, source, preview || hudEditing() ? 20000 : 3200, "cyan", (id) => {
    raf = id;
  });
  if (hudEditing()) return;
  await animate(canvas, source, 1, 40, 1, 0, 900);
  root.innerHTML = "";
}

const previewParams = new URLSearchParams(location.search);
const preview = previewParams.get("preview");
const previewStyle = previewParams.get("style");
if (preview) {
  document.body.classList.add("preview");
  if (previewStyle) document.body.classList.add(`preview-${previewStyle}`);
  show({
    kind: previewParams.get("kind") || "station",
    kind_zh: "空间站",
    kind_en: "STATION",
    name_zh: previewParams.get("name_zh") || previewParams.get("name") || "奥丽莎港",
    name_en: previewParams.get("name_en") || previewParams.get("name") || "Port Olisar",
    location_id: "preview",
    path: previewParams.get("path") || "Stanton / Crusader",
    voice: "",
    voice_zh: "",
    voice_en: "",
  }).catch(() => undefined);
} else {
  onArrival((alert) => {
    show(alert).catch(() => undefined);
  });
  listen<{ editing: boolean }>("hud-style", (event) => {
    if (event.payload.editing && lastAlert) show(lastAlert).catch(() => undefined);
  }).catch(() => undefined);
}
