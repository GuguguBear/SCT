import { api, onArrival } from "./api";
import { normalizeLang, setLang, t } from "./i18n";
import type { ArrivalAlert } from "./types";

const root = document.querySelector("#arrival")!;
let raf = 0;
let holdTimer = 0;

function drawPanel(alert: ArrivalAlert, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, width, height);

  const pad = 10;
  const x = pad;
  const y = pad;
  const panelW = width - pad * 2;
  const panelH = height - pad * 2;

  ctx.fillStyle = "rgba(5, 10, 14, 0.78)";
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeStyle = "rgba(77, 226, 255, 0.9)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, panelW - 2, panelH - 2);

  const titleSize = Math.max(12, Math.round(height * 0.07));
  const nameSize = Math.max(22, Math.round(height * 0.22));
  const enSize = Math.max(14, Math.round(height * 0.1));
  const pathSize = Math.max(12, Math.round(height * 0.06));

  ctx.textAlign = "center";
  ctx.fillStyle = "#4de2ff";
  ctx.font = `600 ${titleSize}px Bahnschrift, Microsoft YaHei, sans-serif`;
  ctx.fillText(`${alert.kind_zh}  ·  ${alert.kind_en}`, width / 2, y + panelH * 0.22);

  ctx.fillStyle = "#f2fbff";
  ctx.font = `700 ${nameSize}px Bahnschrift, Microsoft YaHei, sans-serif`;
  ctx.fillText(t("arrival.at", { name: alert.name_zh || alert.name_en }), width / 2, y + panelH * 0.48);

  ctx.fillStyle = "#ffb000";
  ctx.font = `600 ${enSize}px Bahnschrift, Segoe UI, sans-serif`;
  ctx.fillText(`ARRIVED AT ${alert.name_en.toUpperCase()}`, width / 2, y + panelH * 0.68);

  ctx.fillStyle = "#9bb4c2";
  ctx.font = `500 ${pathSize}px Bahnschrift, Microsoft YaHei, sans-serif`;
  ctx.fillText(alert.path, width / 2, y + panelH * 0.86);
  return canvas;
}

function blitMosaic(
  dest: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  pixel: number,
  alpha: number,
) {
  const w = source.width;
  const h = source.height;
  dest.clearRect(0, 0, w, h);
  dest.save();
  dest.globalAlpha = alpha;
  dest.imageSmoothingEnabled = false;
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
  const settings = await api.getSettings().catch(() => null);
  setLang(normalizeLang(settings?.ui_language));
  const width = Math.max(480, settings?.arrival_panel_width ?? window.innerWidth);
  const height = Math.max(160, settings?.arrival_panel_height ?? window.innerHeight);
  root.innerHTML = `<canvas id="mosaic" width="${width}" height="${height}"></canvas>`;
  const canvas = document.querySelector("#mosaic") as HTMLCanvasElement;
  const source = drawPanel(alert, width, height);
  await animate(canvas, source, 36, 1, 0.2, 1, 900);
  await new Promise<void>((resolve) => {
    holdTimer = window.setTimeout(resolve, 3200);
  });
  await animate(canvas, source, 1, 40, 1, 0, 900);
  root.innerHTML = "";
}

onArrival((alert) => {
  show(alert).catch(() => undefined);
});
