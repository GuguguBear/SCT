import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const LANGS = ["zh-CN", "zh-TW", "en", "de", "ko", "ja"];
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "screenshots");
const SETTINGS = path.join(process.env.APPDATA, "SCT", "settings.json");
const EXE = path.join(process.env.LOCALAPPDATA, "SCT", "sct.exe");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function targets() {
  return (await fetch("http://127.0.0.1:9222/json")).json();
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
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async eval(expression) {
    const result = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    return result.result?.value;
  }
  async shot(file) {
    const result = await this.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(file, Buffer.from(result.data, "base64"));
  }
  close() {
    this.ws.close();
  }
}

function stopSct() {
  spawnSync("powershell", ["-NoProfile", "-Command", "Get-Process -Name sct -ErrorAction SilentlyContinue | Stop-Process -Force"], { stdio: "ignore" });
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

function windowVisible(title) {
  const script = `
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class WinVis2 {
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
}
"@
$found = $false
[WinVis2]::EnumWindows({
  param($h, $l)
  $sb = New-Object System.Text.StringBuilder 256
  [WinVis2]::GetWindowText($h, $sb, 256) | Out-Null
  if ($sb.ToString() -eq "${title}" -and [WinVis2]::IsWindowVisible($h)) { $script:found = $true }
  return $true
}, [IntPtr]::Zero) | Out-Null
if ($found) { "1" } else { "0" }
`;
  return spawnSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" }).stdout.trim() === "1";
}

async function waitDebug() {
  const start = Date.now();
  while (Date.now() - start < 20000) {
    try {
      const list = await targets();
      if (list.some((item) => item.title === "SCT · StarCitizenTools")) return;
    } catch {}
    await sleep(300);
  }
  throw new Error("debug not ready");
}

for (const lang of LANGS) {
  stopSct();
  await sleep(800);
  setLang(lang);
  startSct();
  await waitDebug();
  await sleep(1000);
  const mainInfo = (await targets()).find((item) => item.title === "SCT · StarCitizenTools");
  const main = new Cdp(mainInfo.webSocketDebuggerUrl);
  await main.open();
  await main.send("Runtime.enable");
  await main.eval(`document.querySelector("#demo")?.click()`);
  const start = Date.now();
  while (Date.now() - start < 30000 && !windowVisible("SCT Arrival")) await sleep(200);
  if (!windowVisible("SCT Arrival")) throw new Error(`arrival missing for ${lang}`);
  await sleep(1800);
  if (!windowVisible("SCT Arrival")) throw new Error(`arrival hid too soon for ${lang}`);
  const arrivalInfo = (await targets()).find((item) => item.title === "SCT Arrival");
  const arrival = new Cdp(arrivalInfo.webSocketDebuggerUrl);
  await arrival.open();
  await arrival.send("Page.enable");
  await arrival.shot(`${OUT}/${lang}/arrival.png`);
  arrival.close();
  main.close();
  console.log(`arrival ${lang}`);
}
