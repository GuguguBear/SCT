import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const LANGS = ["zh-CN", "zh-TW", "en", "de", "ko", "ja", "ru"];
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "screenshots");
const SETTINGS = path.join(process.env.APPDATA, "SCT", "settings.json");
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const EXE = process.env.SCT_EXE || path.join(ROOT, "release", "sct.exe");
const DEBUG = "http://127.0.0.1:9222/json";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function targets() {
  const response = await fetch(DEBUG);
  return response.json();
}

async function waitTarget(title, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const list = await targets();
    const hit = list.find((item) => item.title === title);
    if (hit) return hit;
    await sleep(250);
  }
  throw new Error(`missing target ${title}`);
}

class Cdp {
  constructor(url) {
    this.url = url;
    this.id = 0;
    this.pending = new Map();
  }
  async open() {
    this.ws = new WebSocket(this.url);
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }
  async eval(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || "eval failed");
    }
    return result.result?.value;
  }
  async waitUntil(expression, timeout = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await this.eval(expression)) return;
      await sleep(200);
    }
    throw new Error(`timeout ${expression}`);
  }
  async waitText(selector, timeout = 15000) {
    await this.waitUntil(`Boolean(document.querySelector(${JSON.stringify(selector)})?.textContent?.trim())`, timeout);
  }
  async shot(file, minBytes = 0) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const result = await this.send("Page.captureScreenshot", { format: "png" });
      const bytes = Buffer.from(result.data, "base64");
      if (bytes.length >= minBytes) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, bytes);
        return;
      }
      await sleep(250);
    }
    throw new Error(`blank screenshot ${file}`);
  }
  close() {
    this.ws.close();
  }
}

function stopSct() {
  spawnSync("powershell", ["-NoProfile", "-Command", "Get-Process -Name sct -ErrorAction SilentlyContinue | Stop-Process -Force"], {
    stdio: "ignore",
  });
}

function setLang(lang) {
  const settings = JSON.parse(fs.readFileSync(SETTINGS, "utf8"));
  settings.ui_language = lang;
  fs.writeFileSync(SETTINGS, JSON.stringify(settings, null, 2));
}

function startSct() {
  spawn(EXE, [], {
    detached: true,
    stdio: "ignore",
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9222" },
  }).unref();
}

async function waitDebug() {
  const start = Date.now();
  while (Date.now() - start < 20000) {
    try {
      const list = await targets();
      if (list.some((item) => item.title === "SCT · StarCitizenTools")) return;
    } catch {
      // still starting
    }
    await sleep(300);
  }
  throw new Error("debug port not ready");
}

function windowVisible(title) {
  const script = `
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class WinVis {
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
}
"@
$found = $false
[WinVis]::EnumWindows({
  param($h, $l)
  $sb = New-Object System.Text.StringBuilder 256
  [WinVis]::GetWindowText($h, $sb, 256) | Out-Null
  if ($sb.ToString() -eq "${title}" -and [WinVis]::IsWindowVisible($h)) { $script:found = $true }
  return $true
}, [IntPtr]::Zero) | Out-Null
if ($found) { "1" } else { "0" }
`;
  const result = spawnSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" });
  return result.stdout.trim() === "1";
}

async function waitVisible(title, timeout = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (windowVisible(title)) return;
    await sleep(300);
  }
  throw new Error(`window not visible: ${title}`);
}

async function captureLang(lang) {
  stopSct();
  await sleep(800);
  setLang(lang);
  startSct();
  await waitDebug();
  await sleep(1200);

  const mainInfo = await waitTarget("SCT · StarCitizenTools");
  const main = new Cdp(mainInfo.webSocketDebuggerUrl);
  await main.open();
  await main.send("Page.enable");
  await main.send("Runtime.enable");

  await main.eval(`document.querySelector("#demo")?.click()`);
  await sleep(1500);
  await main.eval(`document.querySelector('[data-page="dash"]')?.click()`);
  await sleep(800);
  await main.shot(`${OUT}/${lang}/dashboard.png`);

  const hudOn = await main.eval(`Boolean(document.querySelector("#overlay"))`);
  if (hudOn) {
    const hudText = await main.eval(`document.querySelector("#overlay")?.textContent || ""`);
    if (!/关闭|關閉|Close|schließen|닫기|閉じる|Закрыть/.test(hudText)) {
      await main.eval(`document.querySelector("#overlay")?.click()`);
    }
  }
  await waitVisible("SCT Overlay", 15000);
  await sleep(800);
  const overlayInfo = await waitTarget("SCT Overlay");
  const overlay = new Cdp(overlayInfo.webSocketDebuggerUrl);
  await overlay.open();
  await overlay.send("Page.enable");
  await overlay.shot(`${OUT}/${lang}/overlay.png`);
  overlay.close();

  await waitVisible("SCT Threat", 20000);
  await sleep(400);
  const threatInfo = await waitTarget("SCT Threat");
  const threat = new Cdp(threatInfo.webSocketDebuggerUrl);
  await threat.open();
  await threat.send("Page.enable");
  await threat.send("Runtime.enable");
  await threat.waitText("#threat");
  await threat.shot(`${OUT}/${lang}/threat.png`, 20000);
  threat.close();

  await waitVisible("SCT Diet", 30000);
  await sleep(400);
  const dietInfo = await waitTarget("SCT Diet");
  const diet = new Cdp(dietInfo.webSocketDebuggerUrl);
  await diet.open();
  await diet.send("Page.enable");
  await diet.send("Runtime.enable");
  await diet.waitText("#diet");
  await diet.shot(`${OUT}/${lang}/diet.png`, 15000);
  diet.close();

  await waitVisible("SCT Arrival", 30000);
  await sleep(400);
  const arrivalInfo = await waitTarget("SCT Arrival");
  const arrival = new Cdp(arrivalInfo.webSocketDebuggerUrl);
  await arrival.open();
  await arrival.send("Page.enable");
  await arrival.send("Runtime.enable");
  await arrival.waitUntil(`Boolean(document.querySelector("#arrival canvas"))`);
  await arrival.shot(`${OUT}/${lang}/arrival.png`, 15000);
  arrival.close();

  await main.eval(`document.querySelector('[data-page="actions"]')?.click()`);
  await sleep(700);
  await main.shot(`${OUT}/${lang}/actions.png`);

  await main.eval(`document.querySelector('[data-page="ai"]')?.click()`);
  await sleep(700);
  await main.shot(`${OUT}/${lang}/comms.png`);

  await main.eval(`document.querySelector('[data-page="settings"]')?.click()`);
  await sleep(700);
  await main.eval(`document.querySelector('[data-settings-tab="link"]')?.click()`);
  await sleep(500);
  await main.shot(`${OUT}/${lang}/settings.png`);

  await main.eval(`document.querySelector('[data-settings-tab="alerts"]')?.click()`);
  await sleep(500);
  await main.shot(`${OUT}/${lang}/alerts.png`);

  await main.eval(`document.querySelector('[data-settings-tab="overlay"]')?.click()`);
  await sleep(500);
  await main.shot(`${OUT}/${lang}/hud-settings.png`);

  await main.eval(`document.querySelector('[data-settings-tab="voice"]')?.click()`);
  await sleep(500);
  await main.eval(`document.querySelector(".voice-board")?.scrollIntoView({ block: "start" })`);
  await sleep(300);
  await main.shot(`${OUT}/${lang}/voice-settings.png`);

  await main.eval(`document.querySelector('[data-settings-tab="about"]')?.click()`);
  await sleep(500);
  await main.shot(`${OUT}/${lang}/about.png`);

  main.close();
  console.log(`captured ${lang}`);
}

const only = process.argv[2];
const langs = only ? [only] : LANGS;
const backup = `${SETTINGS}.capture-bak`;
if (fs.existsSync(SETTINGS)) fs.copyFileSync(SETTINGS, backup);
try {
  if (!fs.existsSync(EXE)) throw new Error(`missing ${EXE}`);
  for (const lang of langs) {
    await captureLang(lang);
  }
  if (!only || only === "zh-CN") {
    for (const name of fs.readdirSync(`${OUT}/zh-CN`)) {
      if (name.endsWith(".png")) fs.copyFileSync(`${OUT}/zh-CN/${name}`, `${OUT}/${name}`);
    }
  }
} finally {
  stopSct();
  if (fs.existsSync(backup)) {
    fs.copyFileSync(backup, SETTINGS);
    fs.unlinkSync(backup);
  }
}
