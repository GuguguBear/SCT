import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { api, onPending, onTelemetry } from "./api";
import { actionLabel, categoryLabel, fieldLabel, getLang, LANGS, normalizeLang, setLang, speechLang, t } from "./i18n";
import {
  fieldRatio,
  fieldText,
  type PendingAction,
  type AiProvider,
  type SettingsView,
  type Snapshot,
  type VoiceInfo,
} from "./types";

type Page = "dash" | "actions" | "ai" | "settings";

const app = document.querySelector("#app")!;
const win = getCurrentWindow();
let page: Page = "dash";
let snapshot: Snapshot | null = null;
let settings: SettingsView | null = null;
let pending: PendingAction | null = null;
let chatLog: { role: "user" | "assistant"; content: string }[] = [];
let chatBusy = false;
let notice = "";
let actionFilter = "";
let voices: VoiceInfo[] = [];
let voiceFilterZh = "";
let voiceFilterEn = "";
let voiceStatus = "";
let aiProviders: AiProvider[] = [];
let localModels: string[] = [];
let cloudModels: string[] = [];
let localModelStatus = "";
let cloudModelStatus = "";
let appVersion = "0.1.0";
let pendingUpdate: Update | null = null;
let updateStatus = "";
let updateBusy = false;
let modelRefreshTimer = 0;
let settingsSaveTimer = 0;
let settingsSaveStatus = "";
let maximized = false;

const ANN = ["ann_pwr", "ann_wpn", "ann_thr", "ann_shld", "ann_cool", "ann_qdrv", "ann_radr", "ann_prox", "ann_hit", "ann_misl"];

function statusClass(status?: string) {
  if (status === "connected") return "ok";
  if (status === "unauthenticated") return "bad";
  return "";
}

function zh(id: string) {
  return fieldLabel(id, snapshot?.by_id?.[id]?.long_label ?? id);
}

function gauge(id: string) {
  const value = fieldText(snapshot, id);
  const ratio = fieldRatio(snapshot, id);
  const filled = ratio == null ? 0 : Math.round(ratio * 16);
  const tone = ratio == null ? "" : ratio <= 0.25 ? "crit" : ratio <= 0.5 ? "low" : "";
  const segs = Array.from({ length: 16 }, (_, i) => `<i class="${i < filled ? "on" : ""}"></i>`).join("");
  return `<div class="panel gauge"><div class="label">${zh(id)}</div><div class="value">${value}</div>${
    ratio != null ? `<div class="seg ${tone}">${segs}</div>` : `<div class="rule"></div>`
  }</div>`;
}

function kv(id: string) {
  return `<div class="kv"><span class="k">${zh(id)}</span><span class="v">${fieldText(snapshot, id)}</span></div>`;
}

function lamp(id: string) {
  const text = fieldText(snapshot, id);
  const cls = /MAJOR|HIT|MISL|CRIT/i.test(text) ? "bad" : /MINOR|FLASH/i.test(text) ? "warn" : /NOMINAL|ON|READY/i.test(text) ? "on" : "";
  return `<div class="lamp ${cls}"><div class="n">${t(`ann.${id}`)}</div><div class="s">${text}</div></div>`;
}

function panel(title: string, body: string, extra = "") {
  return `<section class="panel"><div class="panel-h"><h2>${title}</h2>${extra}</div><div class="panel-b">${body}</div></section>`;
}

function render() {
  app.innerHTML = `
    <div class="shell">
      <header class="titlebar" data-tauri-drag-region>
        <div class="tb-brand" data-tauri-drag-region>
          <span class="mark">SCT</span>
          <span class="sub">STAR CITIZEN TOOLS</span>
        </div>
        <div class="tb-readouts" data-tauri-drag-region>
          <div class="tb-item"><span class="k">PILOT</span><span class="v">${snapshot?.player_name ?? "—"}</span></div>
          <div class="tb-item"><span class="k">SHIP</span><span class="v">${snapshot?.vehicle_name ?? "—"}</span></div>
          <div class="tb-item"><span class="k">LOC</span><span class="v">${snapshot?.location_path ?? "—"}</span></div>
        </div>
        <div class="tb-status" data-tauri-drag-region>
          <div class="status-pill ${statusClass(snapshot?.status)}">${snapshot?.demo ? "DEMO · " : ""}${snapshot?.status ?? "offline"}</div>
        </div>
        <div class="win-controls">
          <button id="win-min" title="${t("win.min")}">─</button>
          <button id="win-max" class="${maximized ? "restore" : ""}" title="${t("win.max")}">${maximized ? "❐" : "□"}</button>
          <button id="win-close" class="close" title="${t("win.close")}">×</button>
        </div>
      </header>
      <nav class="rail">
        <button data-page="dash" class="${page === "dash" ? "active" : ""}"><span class="idx">01</span>${t("nav.dash")}</button>
        <button data-page="actions" class="${page === "actions" ? "active" : ""}"><span class="idx">02</span>${t("nav.actions")}</button>
        <button data-page="ai" class="${page === "ai" ? "active" : ""}"><span class="idx">03</span>${t("nav.ai")}</button>
        <button data-page="settings" class="${page === "settings" ? "active" : ""}"><span class="idx">04</span>${t("nav.settings")}</button>
        <div class="grow"></div>
        <div class="rail-meta" data-tauri-drag-region>${snapshot?.game_state ?? "—"} · ${snapshot?.armistice ? "ARMISTICE" : "OPEN SPACE"} · ${snapshot?.locomotion ?? "—"}</div>
      </nav>
      <main class="main">${pageBody()}</main>
      <footer class="foot">
        <span>UNOFFICIAL COMPANION · LOCAL TELEMETRY</span>
        <span>${snapshot?.crew_role ?? "—"} / ${snapshot?.operator_mode ?? "—"}</span>
      </footer>
    </div>
  `;
  bind();
}

function pageBody() {
  if (page === "dash") return dashPage();
  if (page === "actions") return actionsPage();
  if (page === "ai") return aiPage();
  return settingsPage();
}

function dashPage() {
  return `
    <div class="dash">
    ${notice || snapshot?.last_error ? `<div>${notice ? `<div class="banner">${notice}</div>` : ""}${snapshot?.last_error ? `<div class="banner">${snapshot.last_error}</div>` : ""}</div>` : `<div></div>`}
    <div>
    <div class="cmd">
      <button class="btn primary" id="connect">${t("dash.connect")}</button>
      <button class="btn" id="demo">${t("dash.demo")}</button>
      <button class="btn" id="disconnect">${t("dash.disconnect")}</button>
      <button class="btn" id="overlay">${settings?.overlay_enabled ? t("dash.hudOff") : t("dash.hudOn")}</button>
      ${pendingUpdate ? `<button class="btn primary" id="install-update">${t("dash.install", { version: pendingUpdate.version })}</button>` : ""}
      <span class="meta">${snapshot?.vehicle_name ?? t("dash.noShip")}</span>
    </div>
    <div class="grid cols-4">
      ${gauge("speed")}${gauge("alt")}${gauge("heading")}${gauge("h2_fuel")}
      ${gauge("qt_fuel")}${gauge("shields")}${gauge("hull")}${gauge("health")}
    </div>
    </div>
    <div class="sys">
      ${panel("NAV / QT", `${kv("master_mode")}${kv("qt_state")}${kv("qt_dest")}${kv("qt_eta")}${kv("qt_dist")}${kv("radar_alt")}${kv("gear")}${kv("vtol")}${kv("g_current")}${kv("boost_reserves")}`)}
      ${panel("SHIP / POWER", `${kv("lights")}${kv("doors_open")}${kv("doors_lock")}${kv("pwr_engines")}${kv("pwr_shields")}${kv("pwr_weapons")}${kv("shield_front")}${kv("shield_back")}${kv("shield_left")}${kv("shield_right")}${kv("wpn_ready_count")}${kv("wpn_decoys")}`)}
      ${panel(
        "PILOT / MSN",
        `${kv("oxygen")}${kv("heart_rate")}${kv("body_temp")}${kv("crime_stat")}${kv("hunger")}${kv("thirst")}
        <div class="kv"><span class="k">${t("dash.seat")}</span><span class="v">${snapshot?.crew_role ?? "—"} / ${snapshot?.operator_mode ?? "—"}</span></div>
        ${
          snapshot?.contract
            ? `<div class="kv"><span class="k">${t("dash.contract")}</span><span class="v">${snapshot.contract.title}</span></div>
               <div class="muted">${snapshot.contract.objective} · ${snapshot.contract.completed}/${snapshot.contract.total}</div>`
            : `<div class="muted">${t("dash.noContract")}</div>`
        }`,
      )}
    </div>
    ${panel("ANNUNCIATOR BUS", `<div class="ann-rail">${ANN.map(lamp).join("")}</div>`)}
    </div>
  `;
}

function actionsPage() {
  const actions = (snapshot?.actions ?? []).filter((action) => {
    const q = actionFilter.trim().toLowerCase();
    if (!q) return true;
    return `${action.action_name} ${actionLabel(action.action_name)} ${action.category}`.toLowerCase().includes(q);
  });
  const groups = new Map<string, typeof actions>();
  for (const action of actions) {
    const key = action.category || "other";
    groups.set(key, [...(groups.get(key) ?? []), action]);
  }
  return panel(
    "ACTION BUS",
    `<p class="muted">${t("actions.note")}</p>
     <div class="toolbar" style="margin:8px 0;"><input id="action-filter" placeholder="${t("actions.filter")}" value="${actionFilter}" /></div>
     ${
       actions.length
         ? [...groups.entries()]
             .map(
               ([category, list]) => `
           <div class="group-title">${categoryLabel(category)}</div>
           <div class="actions">
             ${list
               .map(
                 (action) =>
                   `<button class="btn action-key" data-action="${action.action_name}"><span class="name">${actionLabel(action.action_name)}</span><span class="code">${action.action_name}${action.holdable ? ` · ${t("actions.hold")}` : ""}</span></button>`,
               )
               .join("")}
           </div>`,
             )
             .join("")
         : `<div class="muted">${t("actions.empty")}</div>`
     }`,
  );
}

function aiPage() {
  return `
    <div class="chat">
      <div class="toolbar">
        <h2 style="margin:0;color:var(--accent);letter-spacing:.16em;font-size:12px;">COMMS TERMINAL</h2>
        <button class="btn" id="clear-chat">${t("ai.clear")}</button>
      </div>
      <div>
        ${
          pending
            ? `<div class="panel pending" style="margin-bottom:8px;"><div class="panel-b"><div>${t("ai.pending")}: <b>${pending.action_name}</b></div><div class="muted">${pending.reason}</div><div class="toolbar" style="margin-top:8px;"><button class="btn primary" id="confirm-action">${t("ai.confirm")}</button><button class="btn" id="cancel-action">${t("ai.cancel")}</button></div></div></div>`
            : ""
        }
        <div class="messages" id="messages">
          ${chatLog.map((m) => `<div class="msg ${m.role}">${escapeHtml(m.content)}</div>`).join("") || `<div class="muted">${t("ai.hint")}</div>`}
        </div>
      </div>
      <div class="composer">
        <input id="chat-input" placeholder="${t("ai.input")}" />
        <button class="btn" id="voice">${t("ai.voice")}</button>
        <button class="btn primary" id="send">${chatBusy ? t("ai.busy") : t("ai.send")}</button>
      </div>
    </div>
  `;
}

function settingsPage() {
  const s = settings;
  return `
    <div class="settings-layout">
      <div class="settings-scroll">
        <div class="grid cols-2">
          <div class="stack">
            ${panel(
              "LANGUAGE",
              `<div class="form">
                <label>${t("settings.language")}
                  <select id="ui-language">${LANGS.map((item) => `<option value="${item.id}" ${getLang() === item.id ? "selected" : ""}>${item.name}</option>`).join("")}</select>
                </label>
              </div>`,
            )}
            ${panel(
              "TABLET / LAN",
              `<div class="form">
                <label class="check"><input id="lan-enabled" type="checkbox" ${s?.lan_enabled !== false ? "checked" : ""} />${t("settings.lanEnable")}</label>
                <label>${t("settings.lanPort")}<input id="lan-port" type="number" min="1024" max="65000" value="${s?.lan_port ?? 29420}" /></label>
                <label>${t("settings.lanPin")}<input id="lan-pin" inputmode="numeric" maxlength="6" value="${s?.lan_pin ?? ""}" /></label>
                <p class="muted">${t("settings.lanHelp")}</p>
                <p class="muted">${(s?.lan_urls ?? []).map((url) => `<a href="${url}" target="_blank" rel="noreferrer">${url}</a>`).join("<br>") || t("settings.lanWait")}</p>
              </div>`,
            )}
            ${panel(
              "LINK",
              `<div class="form">
                <p class="muted">${t("settings.disclaimer")}</p>
                <label>${t("settings.endpoint")}<input id="endpoint" value="${s?.endpoint ?? "127.0.0.1:2942"}" /></label>
                <label>${t("settings.passphrase")}<input id="passphrase" type="password" placeholder="${s?.passphrase_set ? t("settings.passSaved") : t("settings.passCopy")}" /></label>
                <label class="check"><input id="overlay-enabled" type="checkbox" ${s?.overlay_enabled ? "checked" : ""} />${t("settings.overlay")}</label>
                <label class="check"><input id="overlay-locked" type="checkbox" ${s?.overlay_locked !== false ? "checked" : ""} />${t("settings.overlayLock")}</label>
                <label>${t("settings.overlayX")}<input id="overlay-x" type="number" value="${s?.overlay_x ?? 24}" /></label>
                <label>${t("settings.overlayY")}<input id="overlay-y" type="number" value="${s?.overlay_y ?? 24}" /></label>
                <label>${t("settings.overlayW")}<input id="overlay-width" type="number" min="280" max="900" value="${s?.overlay_width ?? 460}" /></label>
                <label>${t("settings.overlayH")}<input id="overlay-height" type="number" min="160" max="640" value="${s?.overlay_height ?? 280}" /></label>
                <div class="toolbar">
                  <button class="btn" id="overlay-unlock">${t("settings.unlock")}</button>
                  <button class="btn primary" id="overlay-lock">${t("settings.lock")}</button>
                </div>
                <p class="muted">${t("settings.overlayHelp")}</p>
              </div>`,
            )}
            ${panel(
              "ARRIVAL / THREAT",
              `<div class="form">
                <label class="check"><input id="arrival-alert" type="checkbox" ${s?.arrival_alert_enabled ? "checked" : ""} />${t("settings.arrival")}</label>
                <label class="check"><input id="arrival-voice" type="checkbox" ${s?.arrival_voice_enabled ? "checked" : ""} />${t("settings.arrivalVoice")}</label>
                <label>${t("settings.arrivalW")} <input id="arrival-width" type="range" min="480" max="1400" step="20" value="${s?.arrival_panel_width ?? 920}" /></label>
                <label>${t("settings.arrivalH")} <input id="arrival-height" type="range" min="160" max="480" step="10" value="${s?.arrival_panel_height ?? 280}" /></label>
                <label class="check"><input id="threat-alert" type="checkbox" ${s?.threat_alert_enabled ? "checked" : ""} />${t("settings.threat")}</label>
                <label class="check"><input id="threat-voice" type="checkbox" ${s?.threat_voice_enabled ? "checked" : ""} />${t("settings.threatVoice")}</label>
                <label class="check"><input id="state-voice" type="checkbox" ${s?.state_voice_enabled ? "checked" : ""} />${t("settings.stateVoice")}</label>
                <p class="muted">${t("settings.threatHelp")}</p>
              </div>`,
            )}
            ${panel(
              "UPDATE",
              `<div class="form">
                <p class="muted">${t("settings.updateNow", { version: appVersion })}</p>
                <label class="check"><input id="auto-update" type="checkbox" ${s?.auto_update_enabled !== false ? "checked" : ""} />${t("settings.autoUpdate")}</label>
                <div class="toolbar">
                  <button class="btn" id="check-update">${t("settings.checkUpdate")}</button>
                  <button class="btn primary" id="install-update" ${pendingUpdate ? "" : "disabled"}>${t("settings.installUpdate")}</button>
                  <span class="muted" id="update-status">${updateStatus || (pendingUpdate ? t("update.found", { version: pendingUpdate.version }) : t("settings.notChecked"))}</span>
                </div>
              </div>`,
            )}
          </div>
          <div class="stack">
            ${panel(
              "VOICE",
              `<div class="form">
                <label>${t("settings.voiceMode")}
                  <select id="voice-mode">
                    <option value="both" ${s?.arrival_voice_mode === "both" ? "selected" : ""}>${t("settings.voiceBoth")}</option>
                    <option value="zh" ${s?.arrival_voice_mode === "zh" ? "selected" : ""}>${t("settings.voiceZh")}</option>
                    <option value="en" ${s?.arrival_voice_mode === "en" ? "selected" : ""}>${t("settings.voiceEn")}</option>
                  </select>
                </label>
                <label>${t("settings.searchZh")}<input id="voice-filter-zh" value="${voiceFilterZh}" /></label>
                <label>${t("settings.voiceZhLabel")}<select id="voice-zh">${voiceOptions("zh", s?.arrival_voice_zh, voiceFilterZh)}</select></label>
                <label>${t("settings.searchEn")}<input id="voice-filter-en" value="${voiceFilterEn}" /></label>
                <label>${t("settings.voiceEnLabel")}<select id="voice-en">${voiceOptions("en", s?.arrival_voice_en, voiceFilterEn)}</select></label>
                <div class="toolbar">
                  <button class="btn" id="refresh-voices">${t("settings.refreshVoices")}</button>
                  <span class="muted" id="voice-status">${voiceStatus || t("settings.voiceCount", { count: voices.length })}</span>
                </div>
                <label>${t("settings.voiceProfile")}
                  <select id="voice-profile">
                    <option value="ai" ${s?.voice_profile !== "raw" ? "selected" : ""}>${t("settings.voiceAi")}</option>
                    <option value="raw" ${s?.voice_profile === "raw" ? "selected" : ""}>${t("settings.voiceRaw")}</option>
                  </select>
                </label>
                <label>${t("settings.emotion")}<select id="voice-style">${styleOptions(s?.arrival_voice_zh, s?.arrival_voice_en, s?.voice_style)}</select></label>
                <label>${t("settings.pitch")} <input id="voice-pitch" type="range" min="-20" max="20" step="1" value="${s?.voice_pitch ?? 0}" /></label>
                <label>${t("settings.blendZh")}<select id="voice-blend-zh">${blendOptions("zh", s?.voice_blend_zh)}</select></label>
                <label>${t("settings.blendEn")}<select id="voice-blend-en">${blendOptions("en", s?.voice_blend_en)}</select></label>
                <label>${t("settings.blend")} <input id="voice-blend" type="range" min="0" max="0.85" step="0.05" value="${s?.voice_blend ?? 0}" /></label>
                <label>${t("settings.fx")} <input id="voice-fx" type="range" min="0" max="1" step="0.05" value="${s?.voice_fx ?? 0.62}" /></label>
                <label>${t("settings.chorus")} <input id="voice-chorus" type="range" min="0" max="2" step="0.05" value="${s?.voice_chorus ?? 1}" /></label>
                <label>${t("settings.metal")} <input id="voice-metal" type="range" min="0" max="2" step="0.05" value="${s?.voice_metal ?? 1}" /></label>
                <label>${t("settings.cabin")} <input id="voice-cabin" type="range" min="0" max="2" step="0.05" value="${s?.voice_cabin ?? 1}" /></label>
                <label>${t("settings.bright")} <input id="voice-bright" type="range" min="0" max="1" step="0.05" value="${s?.voice_bright ?? 0.55}" /></label>
                <label>${t("settings.rate")} <input id="voice-rate" type="range" min="0.6" max="1.6" step="0.1" value="${s?.arrival_voice_rate ?? 1}" /></label>
                <label>${t("settings.volume")} <input id="voice-volume" type="range" min="0.2" max="1" step="0.05" value="${s?.arrival_voice_volume ?? 1}" /></label>
                <div class="toolbar">
                  <button class="btn" id="preview-zh">${t("settings.previewZh")}</button>
                  <button class="btn" id="preview-en">${t("settings.previewEn")}</button>
                </div>
                <p class="muted">${t("settings.voiceHelp")}</p>
              </div>`,
            )}
            ${panel(
              "AI LINK",
              `<div class="form">
                <label>${t("settings.mode")}
                  <select id="ai-mode">
                    <option value="local" ${s?.ai_mode === "local" ? "selected" : ""}>${t("settings.local")}</option>
                    <option value="cloud" ${s?.ai_mode === "cloud" ? "selected" : ""}>${t("settings.cloud")}</option>
                  </select>
                </label>
                ${s?.ai_mode === "cloud" ? `
                <label>${t("settings.cloudProvider")}
                  <select id="cloud-provider">${providerOptions(false, s?.cloud_provider ?? "openai")}</select>
                </label>
                <label>${t("settings.cloudUrl")}<input id="cloud-url" value="${s?.cloud_base_url ?? ""}" /></label>
                <label>${t("settings.cloudModel")}
                  <select id="cloud-model">${modelOptions(cloudModels, s?.cloud_model)}</select>
                </label>
                <div class="toolbar">
                  <button class="btn" id="refresh-cloud-models">${t("settings.refreshCloud")}</button>
                  <span class="muted" id="cloud-model-status">${cloudModelStatus}</span>
                </div>
                <label>${t("settings.apiKey")}<input id="cloud-key" type="password" placeholder="${s?.cloud_api_key_set ? t("settings.keySaved") : "sk-..."}" /></label>
                <label class="check"><input id="share-cloud" type="checkbox" ${s?.share_telemetry_with_cloud ? "checked" : ""} />${t("settings.share")}</label>
                ` : `
                <label>${t("settings.localProvider")}
                  <select id="local-provider">${providerOptions(true, detectLocalProvider(s?.local_base_url))}</select>
                </label>
                <label>${t("settings.localUrl")}<input id="local-url" value="${s?.local_base_url ?? ""}" /></label>
                <label>${t("settings.localModel")}
                  <select id="local-model">${modelOptions(localModels, s?.local_model)}</select>
                </label>
                <div class="toolbar">
                  <button class="btn" id="refresh-local-models">${t("settings.refreshLocal")}</button>
                  <span class="muted" id="local-model-status">${localModelStatus}</span>
                </div>
                `}
                <label class="check"><input id="voice-enabled" type="checkbox" ${s?.voice_enabled ? "checked" : ""} />${t("settings.voiceIn")}</label>
                <label class="check"><input id="speak-replies" type="checkbox" ${s?.speak_replies ? "checked" : ""} />${t("settings.speak")}</label>
                <p class="muted">${s?.ai_mode === "cloud" ? t("settings.cloudOnly") : t("settings.localOnly")}</p>
              </div>`,
            )}
          </div>
        </div>
      </div>
      <div class="settings-save"><span class="muted" id="settings-save-status">${settingsSaveStatus || t("settings.autosave")}</span></div>
    </div>
  `;
}

function bind() {
  app.querySelector("#win-min")?.addEventListener("click", () => win.minimize());
  app.querySelector("#win-max")?.addEventListener("click", async () => {
    await win.toggleMaximize();
    maximized = await win.isMaximized();
    render();
  });
  app.querySelector("#win-close")?.addEventListener("click", () => win.close());
  app.querySelector(".titlebar")?.addEventListener("dblclick", async (event) => {
    if ((event.target as HTMLElement).closest(".win-controls")) return;
    await win.toggleMaximize();
    maximized = await win.isMaximized();
    render();
  });
  app.querySelectorAll<HTMLButtonElement>("[data-page]").forEach((btn) => {
    btn.onclick = () => {
      page = btn.dataset.page as Page;
      render();
    };
  });
  app.querySelector("#connect")?.addEventListener("click", async () => {
    try {
      await api.connectGame();
      notice = "正在连接游戏…";
    } catch (err) {
      notice = String(err);
      if (String(err).includes("口令")) page = "settings";
    }
    render();
  });
  app.querySelector("#demo")?.addEventListener("click", async () => {
    try {
      await api.startDemo();
      notice = "演示航线已启动。约 16 秒后抵达奥丽莎港，期间会循环起落架、舱门锁和威胁告警。";
    } catch (err) {
      notice = String(err);
    }
    render();
  });
  app.querySelector("#disconnect")?.addEventListener("click", async () => {
    await api.disconnect();
    notice = "已断开。";
    render();
  });
  app.querySelector("#overlay")?.addEventListener("click", async () => {
    const next = !(settings?.overlay_enabled ?? false);
    await api.setOverlayVisible(next);
    settings = await api.getSettings();
    render();
  });
  app.querySelectorAll<HTMLButtonElement>("[data-action]").forEach((btn) => {
    btn.onclick = async () => {
      try {
        notice = await api.triggerAction(btn.dataset.action!);
      } catch (err) {
        notice = String(err);
      }
      page = "dash";
      render();
    };
  });
  app.querySelector("#action-filter")?.addEventListener("input", (event) => {
    actionFilter = (event.target as HTMLInputElement).value;
    render();
    const input = app.querySelector<HTMLInputElement>("#action-filter");
    input?.focus();
    input?.setSelectionRange(actionFilter.length, actionFilter.length);
  });
  app.querySelector("#send")?.addEventListener("click", sendChat);
  app.querySelector("#chat-input")?.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Enter") sendChat();
  });
  app.querySelector("#voice")?.addEventListener("click", startVoice);
  app.querySelector("#clear-chat")?.addEventListener("click", async () => {
    await api.clearChat();
    chatLog = [];
    render();
  });
  app.querySelector("#confirm-action")?.addEventListener("click", async () => {
    try {
      notice = await api.confirmPending();
      chatLog.push({ role: "assistant", content: `已执行：${notice}` });
    } catch (err) {
      notice = String(err);
    }
    pending = null;
    render();
  });
  app.querySelector("#cancel-action")?.addEventListener("click", async () => {
    await api.cancelPending();
    pending = null;
    render();
  });
  app.querySelector("#check-update")?.addEventListener("click", () => checkForUpdate(true));
  app.querySelector("#install-update")?.addEventListener("click", () => installUpdate());
  app.querySelector("#ai-mode")?.addEventListener("change", () => switchAiMode());
  app.querySelector("#refresh-local-models")?.addEventListener("click", () => refreshLocalModels());
  app.querySelector("#refresh-cloud-models")?.addEventListener("click", () => refreshCloudModels());
  app.querySelector("#cloud-provider")?.addEventListener("change", () => {
    const id = app.querySelector<HTMLSelectElement>("#cloud-provider")?.value ?? "openai";
    const provider = aiProviders.find((item) => item.id === id);
    const url = app.querySelector<HTMLInputElement>("#cloud-url");
    if (provider && provider.base_url && url) url.value = provider.base_url;
    scheduleSettingsSave(true);
    refreshCloudModels();
  });
  app.querySelector("#local-provider")?.addEventListener("change", () => {
    const id = app.querySelector<HTMLSelectElement>("#local-provider")?.value ?? "ollama";
    const provider = aiProviders.find((item) => item.id === id);
    const url = app.querySelector<HTMLInputElement>("#local-url");
    if (provider && provider.base_url && url) url.value = provider.base_url;
    scheduleSettingsSave(true);
    refreshLocalModels();
  });
  app.querySelector("#ui-language")?.addEventListener("change", () => {
    const lang = normalizeLang(app.querySelector<HTMLSelectElement>("#ui-language")?.value);
    setLang(lang);
    scheduleSettingsSave(true);
    render();
  });
  if (page === "settings") {
    bindSettingsAutosave();
    refreshAiCatalog().catch(() => undefined);
    window.clearTimeout(modelRefreshTimer);
    modelRefreshTimer = window.setTimeout(() => {
      if (page === "settings") refreshAiCatalog().catch(() => undefined);
    }, 5 * 60 * 1000);
  }
  app.querySelector("#overlay-unlock")?.addEventListener("click", async () => {
    settings = await api.unlockOverlay();
    notice = t("notice.unlocked");
    render();
  });
  app.querySelector("#overlay-lock")?.addEventListener("click", async () => {
    settings = await api.lockOverlay();
    notice = t("notice.locked");
    page = "dash";
    render();
  });
  app.querySelector("#preview-zh")?.addEventListener("click", async () => {
    await saveSettingsQuiet();
    await api.previewVoice("zh");
  });
  app.querySelector("#preview-en")?.addEventListener("click", async () => {
    await saveSettingsQuiet();
    await api.previewVoice("en");
  });
  app.querySelector("#refresh-voices")?.addEventListener("click", () => refreshVoices());
  app.querySelector("#voice-filter-zh")?.addEventListener("input", (event) => {
    voiceFilterZh = (event.target as HTMLInputElement).value;
    refreshVoiceSelects();
  });
  app.querySelector("#voice-filter-en")?.addEventListener("input", (event) => {
    voiceFilterEn = (event.target as HTMLInputElement).value;
    refreshVoiceSelects();
  });
  app.querySelector("#voice-zh")?.addEventListener("change", () => refreshStyleSelect());
  app.querySelector("#voice-en")?.addEventListener("change", () => refreshStyleSelect());
}

async function refreshVoices() {
  voiceStatus = t("voice.refreshing");
  render();
  try {
    voices = await api.listVoices();
    voiceStatus = t("voice.updated", { count: voices.length });
  } catch (err) {
    voiceStatus = t("voice.refreshFail", { error: String(err) });
  }
  render();
}

function refreshVoiceSelects() {
  const zh = app.querySelector<HTMLSelectElement>("#voice-zh");
  const en = app.querySelector<HTMLSelectElement>("#voice-en");
  const blendZh = app.querySelector<HTMLSelectElement>("#voice-blend-zh");
  const blendEn = app.querySelector<HTMLSelectElement>("#voice-blend-en");
  if (zh) zh.innerHTML = voiceOptions("zh", zh.value || settings?.arrival_voice_zh, voiceFilterZh);
  if (en) en.innerHTML = voiceOptions("en", en.value || settings?.arrival_voice_en, voiceFilterEn);
  if (blendZh) blendZh.innerHTML = blendOptions("zh", blendZh.value || settings?.voice_blend_zh);
  if (blendEn) blendEn.innerHTML = blendOptions("en", blendEn.value || settings?.voice_blend_en);
}

function refreshStyleSelect() {
  const style = app.querySelector<HTMLSelectElement>("#voice-style");
  const zh = app.querySelector<HTMLSelectElement>("#voice-zh")?.value;
  const en = app.querySelector<HTMLSelectElement>("#voice-en")?.value;
  if (style) style.innerHTML = styleOptions(zh, en, style.value || settings?.voice_style);
}

function detectLocalProvider(url?: string) {
  const value = (url ?? "").toLowerCase();
  if (value.includes("1234")) return "lmstudio";
  return "ollama";
}

function providerOptions(local: boolean, selected?: string) {
  const list = aiProviders.filter((item) => (local ? item.local || item.id === "custom" : !item.local));
  if (!list.length) return `<option value="${selected ?? ""}">${selected ?? "加载中"}</option>`;
  return list
    .map((item) => `<option value="${item.id}" ${item.id === selected ? "selected" : ""}>${item.name}</option>`)
    .join("");
}

function modelOptions(models: string[], selected?: string) {
  const list = [...models];
  if (selected && !list.includes(selected)) list.unshift(selected);
  if (!list.length) return `<option value="${selected ?? ""}">${selected || "正在拉取模型"}</option>`;
  return list
    .map((item) => `<option value="${item}" ${item === selected ? "selected" : ""}>${item}</option>`)
    .join("");
}

function fillSelect(id: string, html: string, selected?: string) {
  const select = app.querySelector<HTMLSelectElement>(`#${id}`);
  if (!select) return;
  select.innerHTML = html;
  if (selected) select.value = selected;
}

async function refreshLocalModels() {
  const url = app.querySelector<HTMLInputElement>("#local-url")?.value ?? settings?.local_base_url ?? "";
  const provider = app.querySelector<HTMLSelectElement>("#local-provider")?.value ?? "ollama";
  localModelStatus = t("models.local");
  const status = app.querySelector("#local-model-status");
  if (status) status.textContent = localModelStatus;
  try {
    const result = await api.listAiModels(provider, url);
    localModels = result.models;
    localModelStatus = result.message;
    fillSelect("local-model", modelOptions(localModels, settings?.local_model), app.querySelector<HTMLSelectElement>("#local-model")?.value || settings?.local_model);
  } catch (err) {
    localModelStatus = String(err);
  }
  const next = app.querySelector("#local-model-status");
  if (next) next.textContent = localModelStatus;
}

async function refreshCloudModels() {
  const url = app.querySelector<HTMLInputElement>("#cloud-url")?.value ?? settings?.cloud_base_url ?? "";
  const provider = app.querySelector<HTMLSelectElement>("#cloud-provider")?.value ?? settings?.cloud_provider ?? "openai";
  const key = app.querySelector<HTMLInputElement>("#cloud-key")?.value ?? "";
  cloudModelStatus = t("models.cloud");
  const status = app.querySelector("#cloud-model-status");
  if (status) status.textContent = cloudModelStatus;
  try {
    const result = await api.listAiModels(provider, url, key);
    cloudModels = result.models;
    cloudModelStatus = result.message;
    fillSelect("cloud-model", modelOptions(cloudModels, settings?.cloud_model), app.querySelector<HTMLSelectElement>("#cloud-model")?.value || settings?.cloud_model);
  } catch (err) {
    cloudModelStatus = String(err);
  }
  const next = app.querySelector("#cloud-model-status");
  if (next) next.textContent = cloudModelStatus;
}

async function refreshAiCatalog() {
  if (!aiProviders.length) {
    aiProviders = await api.listAiProviders().catch(() => []);
    fillSelect("local-provider", providerOptions(true, detectLocalProvider(settings?.local_base_url)));
    fillSelect("cloud-provider", providerOptions(false, settings?.cloud_provider ?? "openai"), settings?.cloud_provider);
  }
  if (settings?.ai_mode === "cloud") {
    await refreshCloudModels();
  } else {
    await refreshLocalModels();
  }
}

function switchAiMode() {
  if (!settings) return;
  const next = settingsPatch();
  settings = {
    ...settings,
    ai_mode: next.ai_mode === "cloud" ? "cloud" : "local",
    local_base_url: next.local_base_url || settings.local_base_url,
    local_model: next.local_model || settings.local_model,
    cloud_provider: next.cloud_provider || settings.cloud_provider,
    cloud_base_url: next.cloud_base_url || settings.cloud_base_url,
    cloud_model: next.cloud_model || settings.cloud_model,
    share_telemetry_with_cloud: next.share_telemetry_with_cloud,
    voice_enabled: next.voice_enabled,
    speak_replies: next.speak_replies,
    cloud_api_key_set: settings.cloud_api_key_set || Boolean(next.cloud_api_key),
  };
  render();
  scheduleSettingsSave(true);
}

function voiceOptions(lang: "zh" | "en", selected?: string, filter = "") {
  const list = filteredVoices(lang, filter);
  if (!list.length) return `<option value="">未找到${lang === "zh" ? "中文" : "英文"}语音</option>`;
  const groups = new Map<string, VoiceInfo[]>();
  for (const voice of list) {
    const key = voice.engine === "neural" ? `神经 · ${voice.lang}` : voice.engine === "onecore" ? "系统 OneCore" : "系统 Desktop";
    const bucket = groups.get(key) ?? [];
    bucket.push(voice);
    groups.set(key, bucket);
  }
  return [...groups.entries()]
    .map(([label, items]) => {
      const options = items
        .map((voice) => {
          const mark = voice.id === selected ? "selected" : "";
          return `<option value="${voice.id}" ${mark}>${voice.name}</option>`;
        })
        .join("");
      return `<optgroup label="${label}">${options}</optgroup>`;
    })
    .join("");
}

function filteredVoices(lang: "zh" | "en", filter: string) {
  const needle = filter.trim().toLowerCase();
  return voices.filter((voice) => {
    if (!voice.lang.toLowerCase().startsWith(lang)) return false;
    if (!needle) return true;
    return `${voice.name} ${voice.lang} ${voice.id}`.toLowerCase().includes(needle);
  });
}

function blendOptions(lang: "zh" | "en", selected?: string) {
  const none = `<option value="" ${!selected ? "selected" : ""}>不混合</option>`;
  return none + voiceOptions(lang, selected, lang === "zh" ? voiceFilterZh : voiceFilterEn);
}

function styleOptions(zhId?: string, enId?: string, selected?: string) {
  const styles = new Set<string>();
  for (const id of [zhId, enId]) {
    const voice = voices.find((item) => item.id === id);
    for (const style of voice?.styles ?? []) styles.add(style);
  }
  const current = selected || "auto";
  const labels: Record<string, string> = {
    auto: "跟随场景自动",
    calm: "平静",
    assistant: "助理",
    gentle: "温和",
    cheerful: "轻快",
    chat: "闲聊",
    serious: "严肃",
    fearful: "紧张",
    sad: "低沉",
    angry: "强硬",
    friendly: "友好",
    narration: "叙述",
    newscast: "播报",
    customerservice: "客服",
    whisper: "耳语",
    whispering: "耳语",
    affectionate: "柔和",
    hopeful: "期待",
    sports: "激情",
  };
  return ["auto", ...styles]
    .map((style) => `<option value="${style}" ${style === current ? "selected" : ""}>${labels[style] ?? style}</option>`)
    .join("");
}

function settingsPatch() {
  const val = (id: string) => app.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)?.value ?? "";
  const checked = (id: string) => app.querySelector<HTMLInputElement>(`#${id}`)?.checked ?? false;
  const present = (id: string) => Boolean(app.querySelector(`#${id}`));
  return {
    endpoint: val("endpoint"),
    passphrase: val("passphrase"),
    ai_mode: val("ai-mode") || settings?.ai_mode || "local",
    local_base_url: present("local-url") ? val("local-url") : settings?.local_base_url ?? "",
    local_model: present("local-model") ? val("local-model") : settings?.local_model ?? "",
    cloud_provider: present("cloud-provider") ? val("cloud-provider") || "openai" : settings?.cloud_provider ?? "openai",
    cloud_base_url: present("cloud-url") ? val("cloud-url") : settings?.cloud_base_url ?? "",
    cloud_model: present("cloud-model") ? val("cloud-model") : settings?.cloud_model ?? "",
    cloud_api_key: present("cloud-key") ? val("cloud-key") : "",
    share_telemetry_with_cloud: present("share-cloud") ? checked("share-cloud") : settings?.share_telemetry_with_cloud ?? false,
    voice_enabled: checked("voice-enabled"),
    speak_replies: checked("speak-replies"),
    overlay_enabled: present("overlay-enabled") ? checked("overlay-enabled") : settings?.overlay_enabled ?? false,
    overlay_locked: present("overlay-locked") ? checked("overlay-locked") : settings?.overlay_locked ?? true,
    overlay_click_through: present("overlay-locked") ? checked("overlay-locked") : settings?.overlay_locked ?? true,
    overlay_x: present("overlay-x") ? Number(val("overlay-x") || settings?.overlay_x || 24) : settings?.overlay_x ?? 24,
    overlay_y: present("overlay-y") ? Number(val("overlay-y") || settings?.overlay_y || 24) : settings?.overlay_y ?? 24,
    overlay_width: present("overlay-width") ? Number(val("overlay-width") || settings?.overlay_width || 460) : settings?.overlay_width ?? 460,
    overlay_height: present("overlay-height") ? Number(val("overlay-height") || settings?.overlay_height || 280) : settings?.overlay_height ?? 280,
    arrival_alert_enabled: checked("arrival-alert"),
    arrival_voice_enabled: checked("arrival-voice"),
    arrival_voice_mode: val("voice-mode"),
    arrival_voice_zh: val("voice-zh"),
    arrival_voice_en: val("voice-en"),
    arrival_voice_rate: Number(val("voice-rate") || 1),
    arrival_voice_volume: Number(val("voice-volume") || 1),
    voice_profile: val("voice-profile") || "ai",
    voice_fx: Number(val("voice-fx") || 0.62),
    voice_pitch: Number(val("voice-pitch") || 0),
    voice_style: val("voice-style") || "auto",
    voice_blend_zh: val("voice-blend-zh"),
    voice_blend_en: val("voice-blend-en"),
    voice_blend: Number(val("voice-blend") || 0),
    voice_chorus: Number(val("voice-chorus") === "" ? 1 : val("voice-chorus")),
    voice_metal: Number(val("voice-metal") === "" ? 1 : val("voice-metal")),
    voice_cabin: Number(val("voice-cabin") === "" ? 1 : val("voice-cabin")),
    voice_bright: Number(val("voice-bright") === "" ? 0.55 : val("voice-bright")),
    arrival_panel_width: Number(val("arrival-width") || 920),
    arrival_panel_height: Number(val("arrival-height") || 280),
    threat_alert_enabled: checked("threat-alert"),
    threat_voice_enabled: checked("threat-voice"),
    state_voice_enabled: checked("state-voice"),
    auto_update_enabled: checked("auto-update"),
    lan_enabled: present("lan-enabled") ? checked("lan-enabled") : settings?.lan_enabled ?? true,
    lan_port: present("lan-port") ? Number(val("lan-port") || settings?.lan_port || 29420) : settings?.lan_port ?? 29420,
    lan_pin: present("lan-pin") ? val("lan-pin") : settings?.lan_pin ?? "",
    ui_language: present("ui-language") ? val("ui-language") : settings?.ui_language ?? getLang(),
  };
}

function bindSettingsAutosave() {
  const root = app.querySelector(".settings-scroll");
  if (!root) return;
  root.addEventListener("change", (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || target.id.startsWith("voice-filter")) return;
    if (target.id === "ai-mode") return;
    scheduleSettingsSave(true);
  });
  root.addEventListener("input", (event) => {
    const target = event.target as HTMLInputElement | null;
    if (!target || target.tagName !== "INPUT") return;
    if (target.type === "checkbox") return;
    if (target.id.startsWith("voice-filter")) return;
    scheduleSettingsSave(target.type === "range" ? true : false);
  });
}

function scheduleSettingsSave(immediate: boolean) {
  if (page !== "settings") return;
  window.clearTimeout(settingsSaveTimer);
  settingsSaveStatus = t("settings.saving");
  updateSettingsSaveStatus();
  settingsSaveTimer = window.setTimeout(() => {
    saveSettingsQuiet().catch((err) => {
      settingsSaveStatus = t("settings.saveFail", { error: String(err) });
      updateSettingsSaveStatus();
    });
  }, immediate ? 120 : 450);
}

function updateSettingsSaveStatus() {
  const status = app.querySelector("#settings-save-status");
  if (status) status.textContent = settingsSaveStatus;
}

async function saveSettingsQuiet() {
  if (page !== "settings" || !app.querySelector("#endpoint")) return;
  settings = await api.saveSettings(settingsPatch());
  settingsSaveStatus = t("settings.saved");
  updateSettingsSaveStatus();
}

async function sendChat() {
  const input = app.querySelector<HTMLInputElement>("#chat-input");
  const text = input?.value.trim();
  if (!text || chatBusy) return;
  chatBusy = true;
  chatLog.push({ role: "user", content: text });
  render();
  try {
    const result = await api.aiChat(text);
    chatLog.push({ role: "assistant", content: result.reply });
    pending = result.pending_action;
    if (settings?.speak_replies) speak(result.reply);
  } catch (err) {
    chatLog.push({ role: "assistant", content: String(err) });
  }
  chatBusy = false;
  render();
}

function startVoice() {
  if (!settings?.voice_enabled) {
    notice = t("ai.needVoice");
    page = "settings";
    render();
    return;
  }
  const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Speech) {
    chatLog.push({ role: "assistant", content: t("ai.noSpeech") });
    render();
    return;
  }
  const rec = new Speech();
  rec.lang = speechLang();
  rec.onresult = (event: any) => {
    const text = event.results[0][0].transcript as string;
    const input = app.querySelector<HTMLInputElement>("#chat-input");
    if (input) input.value = text;
    sendChat();
  };
  rec.start();
}

function speak(text: string) {
  api.speakText(text).catch(() => {
    if (!("speechSynthesis" in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = /[\u4e00-\u9fff]/.test(text) ? "zh-CN" : "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  });
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));
}

async function checkForUpdate(manual: boolean) {
  if (updateBusy) return;
  updateBusy = true;
  updateStatus = t("update.checking");
  if (page === "settings" || manual) render();
  try {
    const update = await check();
    pendingUpdate = update;
    if (update) {
      updateStatus = t("update.found", { version: update.version });
      notice = t("notice.update", { version: update.version });
    } else {
      updateStatus = t("update.latest");
      if (manual) notice = t("notice.latest");
    }
  } catch (err) {
    pendingUpdate = null;
    updateStatus = t("update.fail", { error: String(err) });
    if (manual) notice = updateStatus;
  }
  updateBusy = false;
  render();
}

async function installUpdate() {
  if (!pendingUpdate || updateBusy) return;
  updateBusy = true;
  updateStatus = t("update.installing");
  notice = updateStatus;
  render();
  try {
    await pendingUpdate.downloadAndInstall();
    updateStatus = t("update.restart");
    render();
    await relaunch();
  } catch (err) {
    updateBusy = false;
    updateStatus = t("update.installFail", { error: String(err) });
    notice = updateStatus;
    render();
  }
}

async function boot() {
  settings = await api.getSettings();
  setLang(normalizeLang(settings.ui_language));
  voices = await api.listVoices();
  aiProviders = await api.listAiProviders().catch(() => []);
  snapshot = await api.getSnapshot();
  maximized = await win.isMaximized().catch(() => false);
  appVersion = await getVersion().catch(() => "0.1.0");
  await onTelemetry((next) => {
    snapshot = next;
    if (page === "dash" || page === "actions") render();
  });
  await onPending((next) => {
    pending = next;
    if (page === "ai") render();
  });
  render();
  if (settings.auto_update_enabled !== false) {
    checkForUpdate(false).catch(() => undefined);
  }
}

boot().catch((err) => {
  app.textContent = String(err);
});
