const REDUCE = window.matchMedia("(prefers-reduced-motion: reduce)");

let stars: { x: number; y: number; z: number; s: number }[] = [];
let raf = 0;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let pointerX = 0.5;
let pointerY = 0.35;
let running = false;

function resize() {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.round((window.innerWidth * window.innerHeight) / 14000);
  stars = Array.from({ length: Math.max(70, Math.min(180, count)) }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    z: 0.25 + Math.random() * 0.75,
    s: Math.random() * 1.4 + 0.3,
  }));
}

function paint() {
  if (!canvas || !ctx) return;
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (const star of stars) {
    const drift = REDUCE.matches ? 0 : star.z * 0.12;
    star.y += drift;
    if (star.y > window.innerHeight + 2) {
      star.y = -2;
      star.x = Math.random() * window.innerWidth;
    }
    const px = star.x + (pointerX - 0.5) * 18 * star.z;
    const py = star.y + (pointerY - 0.5) * 12 * star.z;
    ctx.fillStyle = `rgba(186, 236, 255, ${0.18 + star.z * 0.55})`;
    ctx.fillRect(px, py, star.s, star.s);
  }
  if (!REDUCE.matches) raf = window.requestAnimationFrame(paint);
}

function onPointer(event: PointerEvent) {
  pointerX = event.clientX / Math.max(window.innerWidth, 1);
  pointerY = event.clientY / Math.max(window.innerHeight, 1);
  document.documentElement.style.setProperty("--mx", `${event.clientX}px`);
  document.documentElement.style.setProperty("--my", `${event.clientY}px`);
}

function onScroll() {
  const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  document.documentElement.style.setProperty("--scroll", String(window.scrollY / max));
}

export function mountFx() {
  canvas = document.querySelector("#starfield");
  ctx = canvas?.getContext("2d") ?? null;
  if (!running) {
    running = true;
    window.addEventListener("resize", () => {
      resize();
      if (REDUCE.matches) paint();
    });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    REDUCE.addEventListener("change", () => {
      window.cancelAnimationFrame(raf);
      paint();
    });
  }
  resize();
  window.cancelAnimationFrame(raf);
  paint();
  onScroll();
  document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((node) => {
    if (REDUCE.matches) {
      node.classList.add("is-in");
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.16 },
    );
    observer.observe(node);
  });
}
