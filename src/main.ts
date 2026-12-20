import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { api, onPending, onTelemetry } from "./api";
import { ACTION_ZH, CATEGORY_ZH, FIELD_ZH } from "./labels";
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
let maximized = false;

const ANN: { id: string; name: string }[] = [
  { id: "ann_pwr", name: "电力" },
  { id: "ann_wpn", name: "武器" },
  { id: "ann_thr", name: "推进" },
  { id: "ann_shld", name: "护盾" },
  { id: "ann_cool", name: "冷却" },
  { id: "ann_qdrv", name: "量子" },
  { id: "ann_radr", name: "雷达" },
  { id: "ann_prox", name: "接近" },
  { id: "ann_hit", name: "中弹" },
  { id: "ann_misl", name: "导弹" },
];

function statusClass(status?: string) {
  if (status === "connected") return "ok";
  if (status === "unauthenticated") return "bad";
  return "";
}

function zh(id: string) {
  return FIELD_ZH[id] ?? snapshot?.by_id?.[id]?.long_label ?? id;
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

function lamp(item: { id: string; name: string }) {
  const text = fieldText(snapshot, item.id);
  const cls = /MAJOR|HIT|MISL|CRIT/i.test(text) ? "bad" : /MINOR|FLASH/i.test(text) ? "warn" : /NOMINAL|ON|READY/i.test(text) ? "on" : "";
  return `<div class="lamp ${cls}"><div class="n">${item.name}</div><div class="s">${text}</div></div>`;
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
          <button id="win-min" title="最小化">─</button>
          <button id="win-max" class="${maximized ? "restore" : ""}" title="最大化">${maximized ? "❐" : "□"}</button>
          <button id="win-close" class="close" title="关闭">×</button>
        </div>
      </header>
      <nav class="rail">
        <button data-page="dash" class="${page === "dash" ? "active" : ""}"><span class="idx">01</span>仪表</button>
        <button data-page="actions" class="${page === "actions" ? "active" : ""}"><span class="idx">02</span>舰船动作</button>
        <button data-page="ai" class="${page === "ai" ? "active" : ""}"><span class="idx">03</span>通讯助手</button>
        <button data-page="settings" class="${page === "settings" ? "active" : ""}"><span class="idx">04</span>系统设置</button>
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
      <button class="btn primary" id="connect">连接游戏</button>
      <button class="btn" id="demo">演示航线</button>
      <button class="btn" id="disconnect">断开</button>
      <button class="btn" id="overlay">${settings?.overlay_enabled ? "关闭 HUD" : "打开 HUD"}</button>
      ${pendingUpdate ? `<button class="btn primary" id="install-update">安装 ${pendingUpdate.version}</button>` : ""}
      <span class="meta">${snapshot?.vehicle_name ?? "未连接舰船"}</span>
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
        <div class="kv"><span class="k">席位</span><span class="v">${snapshot?.crew_role ?? "—"} / ${snapshot?.operator_mode ?? "—"}</span></div>
        ${
          snapshot?.contract
            ? `<div class="kv"><span class="k">合同</span><span class="v">${snapshot.contract.title}</span></div>
               <div class="muted">${snapshot.contract.objective} · ${snapshot.contract.completed}/${snapshot.contract.total}</div>`
            : `<div class="muted">当前没有追踪合同</div>`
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
    return `${action.action_name} ${ACTION_ZH[action.action_name] ?? ""} ${action.category}`.toLowerCase().includes(q);
  });
  const groups = new Map<string, typeof actions>();
  for (const action of actions) {
    const key = action.category || "other";
    groups.set(key, [...(groups.get(key) ?? []), action]);
  }
  return panel(
    "ACTION BUS",
    `<p class="muted">每次触发都由你主动点击。SCT 不会根据遥测自动操作游戏。</p>
     <div class="toolbar" style="margin:8px 0;"><input id="action-filter" placeholder="筛选动作" value="${actionFilter}" /></div>
     ${
       actions.length
         ? [...groups.entries()]
             .map(
               ([category, list]) => `
           <div class="group-title">${CATEGORY_ZH[category] ?? category}</div>
           <div class="actions">
             ${list
               .map(
                 (action) =>
                   `<button class="btn action-key" data-action="${action.action_name}"><span class="name">${ACTION_ZH[action.action_name] ?? action.action_name}</span><span class="code">${action.action_name}${action.holdable ? " · HOLD" : ""}</span></button>`,
               )
               .join("")}
           </div>`,
             )
             .join("")
         : `<div class="muted">连接后会列出当前可触发动作。</div>`
     }`,
  );
}

function aiPage() {
  return `
    <div class="chat">
      <div class="toolbar">
        <h2 style="margin:0;color:var(--accent);letter-spacing:.16em;font-size:12px;">COMMS TERMINAL</h2>
        <button class="btn" id="clear-chat">清空</button>
      </div>
      <div>
        ${
          pending
            ? `<div class="panel pending" style="margin-bottom:8px;"><div class="panel-b"><div>待确认动作：<b>${pending.action_name}</b></div><div class="muted">${pending.reason}</div><div class="toolbar" style="margin-top:8px;"><button class="btn primary" id="confirm-action">确认执行</button><button class="btn" id="cancel-action">取消</button></div></div></div>`
            : ""
        }
        <div class="messages" id="messages">
          ${chatLog.map((m) => `<div class="msg ${m.role}">${escapeHtml(m.content)}</div>`).join("") || `<div class="muted">可以问：现在燃料还剩多少？当前合同做到哪了？帮我收起落架。</div>`}
        </div>
      </div>
      <div class="composer">
        <input id="chat-input" placeholder="输入指令，或按语音发送" />
        <button class="btn" id="voice">语音</button>
        <button class="btn primary" id="send">${chatBusy ? "处理中" : "发送"}</button>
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
              "LINK",
              `<div class="form">
                <p class="muted">本项目非官方，与 RSI / CIG 无关。遥测默认留在本机。</p>
                <label>地址<input id="endpoint" value="${s?.endpoint ?? "127.0.0.1:2942"}" /></label>
                <label>遥测口令<input id="passphrase" type="password" placeholder="${s?.passphrase_set ? "已保存，留空则不改" : "从游戏 Options 复制"}" /></label>
                <label class="check"><input id="overlay-enabled" type="checkbox" ${s?.overlay_enabled ? "checked" : ""} />启用 HUD 覆盖层</label>
                <label class="check"><input id="overlay-locked" type="checkbox" ${s?.overlay_locked !== false ? "checked" : ""} />锁定悬浮层（游戏中点击穿透，不可拖动）</label>
                <label>悬浮层 X<input id="overlay-x" type="number" value="${s?.overlay_x ?? 24}" /></label>
                <label>悬浮层 Y<input id="overlay-y" type="number" value="${s?.overlay_y ?? 24}" /></label>
                <label>悬浮层宽度<input id="overlay-width" type="number" min="280" max="900" value="${s?.overlay_width ?? 460}" /></label>
                <label>悬浮层高度<input id="overlay-height" type="number" min="160" max="640" value="${s?.overlay_height ?? 280}" /></label>
                <div class="toolbar">
                  <button class="btn" id="overlay-unlock">解锁并调整位置</button>
                  <button class="btn primary" id="overlay-lock">锁定并保存位置</button>
                </div>
                <p class="muted">锁定后鼠标会直接交给游戏，移到悬浮层上也不会拖动。需要改位置时先解锁，拖到目标位置后再锁定保存。</p>
              </div>`,
            )}
            ${panel(
              "ARRIVAL / THREAT",
              `<div class="form">
                <label class="check"><input id="arrival-alert" type="checkbox" ${s?.arrival_alert_enabled ? "checked" : ""} />到地中央提醒</label>
                <label class="check"><input id="arrival-voice" type="checkbox" ${s?.arrival_voice_enabled ? "checked" : ""} />到地语音播报</label>
                <label>到地提醒宽度 <input id="arrival-width" type="range" min="480" max="1400" step="20" value="${s?.arrival_panel_width ?? 920}" /></label>
                <label>到地提醒高度 <input id="arrival-height" type="range" min="160" max="480" step="10" value="${s?.arrival_panel_height ?? 280}" /></label>
                <label class="check"><input id="threat-alert" type="checkbox" ${s?.threat_alert_enabled ? "checked" : ""} />舰体威胁提醒</label>
                <label class="check"><input id="threat-voice" type="checkbox" ${s?.threat_voice_enabled ? "checked" : ""} />威胁语音播报</label>
                <label class="check"><input id="state-voice" type="checkbox" ${s?.state_voice_enabled ? "checked" : ""} />舰船操作语音播报</label>
                <p class="muted">官方遥测不提供附近玩家名单、红名玩家数量或他人锁定信息。威胁提醒使用导弹、中弹、接近、雷达告警、自身犯罪等级、护盾和船体数据。</p>
              </div>`,
            )}
            ${panel(
              "UPDATE",
              `<div class="form">
                <p class="muted">当前版本 ${appVersion}。启动时会检查公开更新通道中的新版本，确认后下载安装并重启。</p>
                <label class="check"><input id="auto-update" type="checkbox" ${s?.auto_update_enabled !== false ? "checked" : ""} />启动时自动检查更新</label>
                <div class="toolbar">
                  <button class="btn" id="check-update">检查更新</button>
                  <button class="btn primary" id="install-update" ${pendingUpdate ? "" : "disabled"}>安装新版本</button>
                  <span class="muted" id="update-status">${updateStatus || (pendingUpdate ? `发现 ${pendingUpdate.version}` : "尚未检查")}</span>
                </div>
              </div>`,
            )}
          </div>
          <div class="stack">
            ${panel(
              "VOICE",
              `<div class="form">
                <label>播报语言
                  <select id="voice-mode">
                    <option value="both" ${s?.arrival_voice_mode === "both" ? "selected" : ""}>中文 + 英文</option>
                    <option value="zh" ${s?.arrival_voice_mode === "zh" ? "selected" : ""}>仅中文</option>
                    <option value="en" ${s?.arrival_voice_mode === "en" ? "selected" : ""}>仅英文</option>
                  </select>
                </label>
                <label>中文语音<select id="voice-zh">${voiceOptions("zh", s?.arrival_voice_zh)}</select></label>
                <label>英文语音<select id="voice-en">${voiceOptions("en", s?.arrival_voice_en)}</select></label>
                <label>声线风格
                  <select id="voice-profile">
                    <option value="ai" ${s?.voice_profile !== "raw" ? "selected" : ""}>舰载 AI（机械感 + 情绪）</option>
                    <option value="raw" ${s?.voice_profile === "raw" ? "selected" : ""}>原始人声</option>
                  </select>
                </label>
                <label>科技感强度 <input id="voice-fx" type="range" min="0" max="1" step="0.05" value="${s?.voice_fx ?? 0.62}" /></label>
                <label>语速 <input id="voice-rate" type="range" min="0.6" max="1.6" step="0.1" value="${s?.arrival_voice_rate ?? 1}" /></label>
                <label>音量 <input id="voice-volume" type="range" min="0.2" max="1" step="0.05" value="${s?.arrival_voice_volume ?? 1}" /></label>
                <div class="toolbar">
                  <button class="btn" id="preview-zh">试听中文</button>
                  <button class="btn" id="preview-en">试听英文</button>
                </div>
                <p class="muted">默认使用神经语音：到地偏平静，操作确认更利落，威胁告警更紧。断网时自动回退到系统语音，并保留舰载处理。</p>
              </div>`,
            )}
            ${panel(
              "AI LINK",
              `<div class="form">
                <label>模式
                  <select id="ai-mode">
                    <option value="local" ${s?.ai_mode === "local" ? "selected" : ""}>本地</option>
                    <option value="cloud" ${s?.ai_mode === "cloud" ? "selected" : ""}>云端</option>
                  </select>
                </label>
                <label>本地厂家
                  <select id="local-provider">${providerOptions(true, detectLocalProvider(s?.local_base_url))}</select>
                </label>
                <label>本地地址<input id="local-url" value="${s?.local_base_url ?? ""}" /></label>
                <label>本地模型
                  <select id="local-model">${modelOptions(localModels, s?.local_model)}</select>
                </label>
                <div class="toolbar">
                  <button class="btn" id="refresh-local-models">刷新本地模型</button>
                  <span class="muted" id="local-model-status">${localModelStatus}</span>
                </div>
                <label>云端厂家
                  <select id="cloud-provider">${providerOptions(false, s?.cloud_provider ?? "openai")}</select>
                </label>
                <label>云端地址<input id="cloud-url" value="${s?.cloud_base_url ?? ""}" /></label>
                <label>云端模型
                  <select id="cloud-model">${modelOptions(cloudModels, s?.cloud_model)}</select>
                </label>
                <div class="toolbar">
                  <button class="btn" id="refresh-cloud-models">刷新云端模型</button>
                  <span class="muted" id="cloud-model-status">${cloudModelStatus}</span>
                </div>
                <label>云端 API Key<input id="cloud-key" type="password" placeholder="${s?.cloud_api_key_set ? "已保存，留空则不改" : "sk-..."}" /></label>
                <label class="check"><input id="share-cloud" type="checkbox" ${s?.share_telemetry_with_cloud ? "checked" : ""} />允许向云端 AI 发送遥测摘要</label>
                <label class="check"><input id="voice-enabled" type="checkbox" ${s?.voice_enabled ? "checked" : ""} />启用语音输入</label>
                <label class="check"><input id="speak-replies" type="checkbox" ${s?.speak_replies ? "checked" : ""} />朗读 AI 回复</label>
                <p class="muted">打开设置后会自动拉取厂家最新模型。厂家上新后，点刷新或重新进入设置即可看到。</p>
              </div>`,
            )}
          </div>
        </div>
      </div>
      <div class="settings-save"><button class="btn primary" id="save-settings">保存设置</button></div>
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
  app.querySelector("#save-settings")?.addEventListener("click", saveSettings);
  app.querySelector("#check-update")?.addEventListener("click", () => checkForUpdate(true));
  app.querySelector("#install-update")?.addEventListener("click", () => installUpdate());
  app.querySelector("#refresh-local-models")?.addEventListener("click", () => refreshLocalModels());
  app.querySelector("#refresh-cloud-models")?.addEventListener("click", () => refreshCloudModels());
  app.querySelector("#cloud-provider")?.addEventListener("change", () => {
    const id = app.querySelector<HTMLSelectElement>("#cloud-provider")?.value ?? "openai";
    const provider = aiProviders.find((item) => item.id === id);
    const url = app.querySelector<HTMLInputElement>("#cloud-url");
    if (provider && provider.base_url && url) url.value = provider.base_url;
    refreshCloudModels();
  });
  app.querySelector("#local-provider")?.addEventListener("change", () => {
    const id = app.querySelector<HTMLSelectElement>("#local-provider")?.value ?? "ollama";
    const provider = aiProviders.find((item) => item.id === id);
    const url = app.querySelector<HTMLInputElement>("#local-url");
    if (provider && provider.base_url && url) url.value = provider.base_url;
    refreshLocalModels();
  });
  if (page === "settings") {
    refreshAiCatalog().catch(() => undefined);
    window.clearTimeout(modelRefreshTimer);
    modelRefreshTimer = window.setTimeout(() => {
      if (page === "settings") refreshAiCatalog().catch(() => undefined);
    }, 5 * 60 * 1000);
  }
  app.querySelector("#overlay-unlock")?.addEventListener("click", async () => {
    settings = await api.unlockOverlay();
    notice = "悬浮层已解锁，可拖动调整位置。调好后请锁定并保存。";
    render();
  });
  app.querySelector("#overlay-lock")?.addEventListener("click", async () => {
    settings = await api.lockOverlay();
    notice = "悬浮层位置已锁定并保存。";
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
  localModelStatus = "正在拉取本地模型…";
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
  cloudModelStatus = "正在拉取厂家最新模型…";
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
  await Promise.all([refreshLocalModels(), refreshCloudModels()]);
}

function voiceOptions(lang: "zh" | "en", selected?: string) {
  const list = voices.filter((voice) => voice.lang.toLowerCase().startsWith(lang));
  if (!list.length) return `<option value="">未找到${lang === "zh" ? "中文" : "英文"}语音</option>`;
  return list
    .map((voice) => {
      const mark = voice.id === selected ? "selected" : "";
      return `<option value="${voice.id}" ${mark}>${voice.name} · ${voice.lang}</option>`;
    })
    .join("");
}

function settingsPatch() {
  const val = (id: string) => app.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)?.value ?? "";
  const checked = (id: string) => app.querySelector<HTMLInputElement>(`#${id}`)?.checked ?? false;
  return {
    endpoint: val("endpoint"),
    passphrase: val("passphrase"),
    ai_mode: val("ai-mode"),
    local_base_url: val("local-url"),
    local_model: val("local-model"),
    cloud_provider: val("cloud-provider") || "openai",
    cloud_base_url: val("cloud-url"),
    cloud_model: val("cloud-model"),
    cloud_api_key: val("cloud-key"),
    share_telemetry_with_cloud: checked("share-cloud"),
    voice_enabled: checked("voice-enabled"),
    speak_replies: checked("speak-replies"),
    overlay_enabled: checked("overlay-enabled"),
    overlay_locked: checked("overlay-locked"),
    overlay_click_through: checked("overlay-locked"),
    overlay_x: Number(val("overlay-x") || 24),
    overlay_y: Number(val("overlay-y") || 24),
    overlay_width: Number(val("overlay-width") || 460),
    overlay_height: Number(val("overlay-height") || 280),
    arrival_alert_enabled: checked("arrival-alert"),
    arrival_voice_enabled: checked("arrival-voice"),
    arrival_voice_mode: val("voice-mode"),
    arrival_voice_zh: val("voice-zh"),
    arrival_voice_en: val("voice-en"),
    arrival_voice_rate: Number(val("voice-rate") || 1),
    arrival_voice_volume: Number(val("voice-volume") || 1),
    voice_profile: val("voice-profile") || "ai",
    voice_fx: Number(val("voice-fx") || 0.62),
    arrival_panel_width: Number(val("arrival-width") || 920),
    arrival_panel_height: Number(val("arrival-height") || 280),
    threat_alert_enabled: checked("threat-alert"),
    threat_voice_enabled: checked("threat-voice"),
    state_voice_enabled: checked("state-voice"),
    auto_update_enabled: checked("auto-update"),
  };
}

async function saveSettingsQuiet() {
  settings = await api.saveSettings(settingsPatch());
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
    notice = "请先在设置中启用语音。";
    page = "settings";
    render();
    return;
  }
  const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Speech) {
    chatLog.push({ role: "assistant", content: "当前环境不支持语音识别。" });
    render();
    return;
  }
  const rec = new Speech();
  rec.lang = "zh-CN";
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

async function saveSettings() {
  settings = await api.saveSettings(settingsPatch());
  notice = "设置已保存。";
  page = "dash";
  render();
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));
}

async function checkForUpdate(manual: boolean) {
  if (updateBusy) return;
  updateBusy = true;
  updateStatus = "正在检查更新…";
  if (page === "settings" || manual) render();
  try {
    const update = await check();
    pendingUpdate = update;
    if (update) {
      updateStatus = `发现新版本 ${update.version}`;
      notice = `发现新版本 ${update.version}，可在系统设置中安装。`;
    } else {
      updateStatus = "已是最新版本";
      if (manual) notice = "已是最新版本。";
    }
  } catch (err) {
    pendingUpdate = null;
    updateStatus = `检查失败：${String(err)}`;
    if (manual) notice = updateStatus;
  }
  updateBusy = false;
  render();
}

async function installUpdate() {
  if (!pendingUpdate || updateBusy) return;
  updateBusy = true;
  updateStatus = "正在下载并安装更新…";
  notice = updateStatus;
  render();
  try {
    await pendingUpdate.downloadAndInstall();
    updateStatus = "更新完成，正在重启…";
    render();
    await relaunch();
  } catch (err) {
    updateBusy = false;
    updateStatus = `安装失败：${String(err)}`;
    notice = updateStatus;
    render();
  }
}

async function boot() {
  settings = await api.getSettings();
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
