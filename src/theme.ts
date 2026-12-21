import { api } from "./api";

export type ThemeId = "bridge" | "day" | "night" | "industrial" | "dos" | "lime";

export const THEMES: ThemeId[] = ["bridge", "day", "night", "industrial", "dos", "lime"];

export type ThemePaint = {
  fill: string;
  stroke: string;
  accent: string;
  accentSoft: string;
  title: string;
  name: string;
  amber: string;
  muted: string;
  font: string;
  glow: string;
  bar: string;
};

const PAINT: Record<ThemeId, ThemePaint> = {
  bridge: {
    fill: "rgba(3, 10, 14, 0.92)",
    stroke: "rgba(77, 226, 255, 0.95)",
    accent: "#3fd4ef",
    accentSoft: "#9af3ff",
    title: "#4de2ff",
    name: "#ffffff",
    amber: "#ffbf3c",
    muted: "#b7d4de",
    font: "Bahnschrift, Microsoft YaHei, sans-serif",
    glow: "rgba(63, 212, 239, 0.55)",
    bar: "#3fd4ef",
  },
  day: {
    fill: "rgba(244, 248, 250, 0.96)",
    stroke: "rgba(36, 78, 96, 0.85)",
    accent: "#1d6d82",
    accentSoft: "#245868",
    title: "#1d6d82",
    name: "#16323c",
    amber: "#9a6a10",
    muted: "#4d6670",
    font: "Segoe UI, Microsoft YaHei, sans-serif",
    glow: "rgba(29, 109, 130, 0.18)",
    bar: "#1d6d82",
  },
  night: {
    fill: "rgba(8, 12, 20, 0.94)",
    stroke: "rgba(138, 164, 184, 0.8)",
    accent: "#8aa4b8",
    accentSoft: "#c5d4de",
    title: "#b7c8d4",
    name: "#e7eef3",
    amber: "#d2b06a",
    muted: "#8ea0ad",
    font: "Segoe UI, Microsoft YaHei, sans-serif",
    glow: "rgba(138, 164, 184, 0.28)",
    bar: "#8aa4b8",
  },
  industrial: {
    fill: "rgba(28, 26, 22, 0.96)",
    stroke: "rgba(212, 120, 42, 0.95)",
    accent: "#d4782a",
    accentSoft: "#f0c27a",
    title: "#e0b000",
    name: "#f3ead8",
    amber: "#e0b000",
    muted: "#c2b49a",
    font: "Bahnschrift, Microsoft YaHei, sans-serif",
    glow: "rgba(212, 120, 42, 0.35)",
    bar: "#d4782a",
  },
  dos: {
    fill: "rgba(0, 0, 0, 0.96)",
    stroke: "#33ff66",
    accent: "#33ff66",
    accentSoft: "#9dffb4",
    title: "#33ff66",
    name: "#d8ffd8",
    amber: "#ffe066",
    muted: "#7dcc8a",
    font: "Lucida Console, Consolas, monospace",
    glow: "rgba(51, 255, 102, 0.25)",
    bar: "#33ff66",
  },
  lime: {
    fill: "rgba(5, 8, 4, 0.95)",
    stroke: "#b6ff2e",
    accent: "#b6ff2e",
    accentSoft: "#e4ff9a",
    title: "#d4ff6a",
    name: "#f4ffe0",
    amber: "#f0ff6a",
    muted: "#b7c99a",
    font: "Bahnschrift, Microsoft YaHei, sans-serif",
    glow: "rgba(182, 255, 46, 0.4)",
    bar: "#b6ff2e",
  },
};

let current: ThemeId = "bridge";

export function normalizeTheme(value?: string | null): ThemeId {
  return THEMES.includes(value as ThemeId) ? (value as ThemeId) : "bridge";
}

export function getTheme(): ThemeId {
  return current;
}

export function themePaint(): ThemePaint {
  return PAINT[current];
}

export function applyTheme(value?: string | null) {
  current = normalizeTheme(value);
  document.documentElement.dataset.theme = current;
  document.documentElement.style.colorScheme = current === "day" ? "light" : "dark";
}

export async function syncTheme() {
  const settings = await api.getSettings().catch(() => null);
  applyTheme(settings?.ui_theme);
  return current;
}
