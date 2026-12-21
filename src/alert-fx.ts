export type FxTone = "threat" | "warn" | "cyan";

type Mote = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  kind: "dust" | "ash" | "ember";
  flicker: number;
};

const TINT: Record<FxTone, { dust: string; ash: string; ember: string; glow: string }> = {
  threat: { dust: "214,206,198", ash: "168,154,146", ember: "255,168,92", glow: "255,92,64" },
  warn: { dust: "220,210,190", ash: "176,160,132", ember: "255,186,96", glow: "255,140,64" },
  cyan: { dust: "206,220,226", ash: "150,176,186", ember: "186,230,236", glow: "92,196,214" },
};

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function hash(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x: number, y: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0);
  const b = hash(x0 + 1, y0);
  const c = hash(x0, y0 + 1);
  const d = hash(x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x: number, y: number) {
  return noise(x, y) * 0.62 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.1;
}

function spawn(width: number, height: number, count: number): Mote[] {
  return Array.from({ length: count }, () => makeMote(width, height, true));
}

function makeMote(width: number, height: number, scatter: boolean): Mote {
  const roll = Math.random();
  const kind: Mote["kind"] = roll > 0.92 ? "ember" : roll > 0.62 ? "ash" : "dust";
  const z = Math.random();
  const max = kind === "ember" ? 1.8 + Math.random() * 2.4 : 3.6 + Math.random() * 4.8;
  return {
    x: Math.random() * width,
    y: scatter ? Math.random() * height : height + Math.random() * 18,
    z,
    vx: (Math.random() - 0.5) * (kind === "ember" ? 0.18 : 0.08),
    vy: kind === "ember" ? -(0.18 + Math.random() * 0.42) : -(0.04 + Math.random() * 0.12),
    r: kind === "ember" ? 0.9 + z * 1.8 : 0.55 + z * (kind === "ash" ? 2.1 : 1.5),
    life: scatter ? Math.random() * max : 0,
    max,
    kind,
    flicker: Math.random() * Math.PI * 2,
  };
}

function step(motes: Mote[], width: number, height: number, time: number) {
  for (let i = 0; i < motes.length; i += 1) {
    const p = motes[i];
    p.life += 0.016;
    p.flicker += 0.07 + p.z * 0.04;
    const drift = fbm(p.x * 0.012, p.y * 0.012 + time * 0.00018) - 0.5;
    p.x += p.vx + drift * (0.35 + p.z * 0.4);
    p.y += p.vy - p.z * 0.03;
    if (p.life >= p.max || p.y < -10 || p.x < -10 || p.x > width + 10) {
      motes[i] = makeMote(width, height, false);
    }
  }
}

function drawMote(ctx: CanvasRenderingContext2D, p: Mote, tone: FxTone) {
  const tint = TINT[tone];
  const fade = Math.max(0, 1 - p.life / p.max);
  const depth = 0.22 + p.z * 0.78;
  if (p.kind === "ember") {
    const pulse = 0.55 + Math.sin(p.flicker) * 0.45;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5.5);
    glow.addColorStop(0, `rgba(${tint.ember},${0.34 * fade * pulse})`);
    glow.addColorStop(0.35, `rgba(${tint.glow},${0.12 * fade * pulse})`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,236,214,${0.55 * fade * pulse})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.4, p.r * 0.45), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const radius = p.r * (p.z < 0.4 ? 3.2 : 1.6);
  const alpha = (p.kind === "ash" ? 0.26 : 0.38) * fade * depth;
  const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
  const color = p.kind === "ash" ? tint.ash : tint.dust;
  gradient.addColorStop(0, `rgba(${color},${alpha})`);
  gradient.addColorStop(0.55, `rgba(${color},${alpha * 0.35})`);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

let grain: HTMLCanvasElement | null = null;
let grainStamp = 0;

function grainCanvas(width: number, height: number, time: number) {
  if (!grain || grain.width !== width || grain.height !== height) {
    grain = document.createElement("canvas");
    grain.width = width;
    grain.height = height;
    grainStamp = 0;
  }
  if (time - grainStamp > 80) {
    const ctx = grain.getContext("2d")!;
    const image = ctx.createImageData(width, height);
    const data = image.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = 108 + Math.random() * 42;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 18;
    }
    ctx.putImageData(image, 0, 0);
    grainStamp = time;
  }
  return grain;
}

export function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  motes: Mote[],
  tone: FxTone,
) {
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.07;
  for (let y = 0; y < height; y += 6) {
    for (let x = 0; x < width; x += 10) {
      const n = fbm(x * 0.018 + time * 0.00022, y * 0.03 - time * 0.00018);
      if (n < 0.52) continue;
      ctx.fillStyle = `rgba(255, 214, 196, ${(n - 0.52) * 0.55})`;
      ctx.fillRect(x, y, 10, 6);
    }
  }
  ctx.globalAlpha = 1;
  for (const mote of motes) drawMote(ctx, mote, tone);
  ctx.globalAlpha = 0.08;
  ctx.drawImage(grainCanvas(width, height, time), 0, 0);
  ctx.restore();
}

function sample(data: Uint8ClampedArray, width: number, height: number, x: number, y: number, channel: number) {
  const x0 = Math.max(0, Math.min(width - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(height - 1, Math.floor(y)));
  const x1 = Math.max(0, Math.min(width - 1, x0 + 1));
  const y1 = Math.max(0, Math.min(height - 1, y0 + 1));
  const tx = x - Math.floor(x);
  const ty = y - Math.floor(y);
  const i00 = (y0 * width + x0) * 4 + channel;
  const i10 = (y0 * width + x1) * 4 + channel;
  const i01 = (y1 * width + x0) * 4 + channel;
  const i11 = (y1 * width + x1) * 4 + channel;
  const a = data[i00] + (data[i10] - data[i00]) * tx;
  const b = data[i01] + (data[i11] - data[i01]) * tx;
  return a + (b - a) * ty;
}

export function drawHeatHaze(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, time: number) {
  const width = source.width;
  const height = source.height;
  const srcCtx = source.getContext("2d")!;
  const src = srcCtx.getImageData(0, 0, width, height);
  const out = ctx.createImageData(width, height);
  const t = time * 0.001;
  for (let y = 0; y < height; y += 1) {
    const rise = y / Math.max(1, height);
    for (let x = 0; x < width; x += 1) {
      const n = fbm(x * 0.018 + t * 0.55, y * 0.03 - t * 0.42);
      const n2 = fbm(x * 0.014 - t * 0.33, y * 0.026 + t * 0.28 + 6.4);
      const amp = 1.6 + rise * 3.8;
      const sx = x + (n - 0.5) * amp * 2.4;
      const sy = y + (n2 - 0.5) * amp * 0.85;
      const i = (y * width + x) * 4;
      out.data[i] = sample(src.data, width, height, sx, sy, 0);
      out.data[i + 1] = sample(src.data, width, height, sx, sy, 1);
      out.data[i + 2] = sample(src.data, width, height, sx, sy, 2);
      out.data[i + 3] = sample(src.data, width, height, sx, sy, 3);
    }
  }
  ctx.putImageData(out, 0, 0);

  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.filter = "blur(1.8px)";
  ctx.drawImage(ctx.canvas, 0, 0);
  ctx.restore();
}

function ensureHeatFilter() {
  if (document.getElementById("sct-heat-filter")) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("id", "sct-heat-filter");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.style.width = "0";
  svg.style.height = "0";
  svg.innerHTML = `
    <filter id="sct-heat" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">
      <feTurbulence id="sct-heat-noise" type="fractalNoise" baseFrequency="0.009 0.028" numOctaves="2" seed="3" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.8" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  `;
  document.body.appendChild(svg);
}

export function startPanelFx(host: HTMLElement, tone: FxTone) {
  host.querySelector(".fx-layer")?.remove();
  if (reducedMotion()) return () => undefined;
  ensureHeatFilter();
  host.classList.add("heat-lens");
  const canvas = document.createElement("canvas");
  canvas.className = "fx-layer";
  host.appendChild(canvas);
  const ctx = canvas.getContext("2d")!;
  let raf = 0;
  let motes: Mote[] = [];
  const resize = () => {
    const rect = host.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width));
    canvas.height = Math.max(1, Math.round(rect.height));
    motes = spawn(canvas.width, canvas.height, 86);
  };
  resize();
  const tick = (now: number) => {
    const turb = document.getElementById("sct-heat-noise");
    if (turb) {
      const fx = 0.008 + Math.sin(now * 0.0007) * 0.0016;
      const fy = 0.024 + Math.cos(now * 0.0009) * 0.004;
      turb.setAttribute("baseFrequency", `${fx.toFixed(4)} ${fy.toFixed(4)}`);
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    step(motes, canvas.width, canvas.height, now);
    drawAtmosphere(ctx, canvas.width, canvas.height, now, motes, tone);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    host.classList.remove("heat-lens");
    canvas.remove();
  };
}

export function holdWithFx(
  canvas: HTMLCanvasElement,
  source: HTMLCanvasElement,
  duration: number,
  tone: FxTone,
  setRaf: (id: number) => void,
) {
  if (reducedMotion()) {
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0);
    return new Promise<void>((resolve) => window.setTimeout(resolve, duration));
  }
  const ctx = canvas.getContext("2d")!;
  const motes = spawn(canvas.width, canvas.height, 92);
  const start = performance.now();
  return new Promise<void>((resolve) => {
    const tick = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawHeatHaze(ctx, source, now);
      step(motes, canvas.width, canvas.height, now);
      drawAtmosphere(ctx, canvas.width, canvas.height, now, motes, tone);
      if (now - start < duration) setRaf(requestAnimationFrame(tick));
      else resolve();
    };
    setRaf(requestAnimationFrame(tick));
  });
}
