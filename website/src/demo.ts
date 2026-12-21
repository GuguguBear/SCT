import type { Lang } from "./i18n";

export const DEMO_THEMES = ["bridge", "day", "night", "industrial", "dos", "lime"] as const;
export type DemoTheme = (typeof DEMO_THEMES)[number];
export type DemoPage =
  | "dashboard"
  | "overlay"
  | "actions"
  | "threat"
  | "diet"
  | "arrival"
  | "alerts"
  | "hud-settings"
  | "comms"
  | "voice-settings"
  | "settings"
  | "about"
  | "tablet";

type DemoCopy = {
  badge: string;
  theme: string;
  themes: Record<DemoTheme, string>;
  nav: Record<"dash" | "actions" | "comms" | "tablet" | "settings", string>;
  pilot: string;
  ship: string;
  loc: string;
  connected: string;
  demo: string;
  footer: string;
  speed: string;
  alt: string;
  heading: string;
  fuel: string;
  shields: string;
  hull: string;
  quantum: string;
  nominal: string;
  off: string;
  warning: string;
  locked: string;
  thirst: string;
  hunger: string;
  arrive: string;
  confirm: string;
  ask: string;
  reply: string;
  overlayNote: string;
  actionNote: string;
  settingsNote: string;
};

const COPY: Record<Lang, DemoCopy> = {
  "zh-CN": {
    badge: "示范界面",
    theme: "主题",
    themes: { bridge: "桥舱", day: "日间", night: "夜航", industrial: "工业", dos: "DOS", lime: "酸橙" },
    nav: { dash: "仪表台", actions: "舰船动作", comms: "通讯助手", tablet: "平板", settings: "系统设置" },
    pilot: "飞行员",
    ship: "舰船",
    loc: "位置",
    connected: "已连接",
    demo: "演示",
    footer: "非官方辅助程序 · 本地遥测",
    speed: "速度",
    alt: "高度",
    heading: "航向",
    fuel: "氢燃料",
    shields: "护盾",
    hull: "船体",
    quantum: "量子",
    nominal: "正常",
    off: "关闭",
    warning: "碰撞警告",
    locked: "被锁定",
    thirst: "口渴",
    hunger: "饥饿",
    arrive: "抵达 Port Olisar",
    confirm: "确认后才会发出",
    ask: "现在护盾怎么样？",
    reply: "四面护盾都在，当前没有锁定。",
    overlayNote: "游戏内覆盖层示范",
    actionNote: "这些按钮只示范样子，不会向游戏发送动作。",
    settingsNote: "这里只示范界面。真正的设置在下载后的 SCT 里。",
  },
  "zh-TW": {
    badge: "示範介面",
    theme: "主題",
    themes: { bridge: "橋艙", day: "日間", night: "夜航", industrial: "工業", dos: "DOS", lime: "酸橙" },
    nav: { dash: "儀表台", actions: "艦船動作", comms: "通訊助手", tablet: "平板", settings: "系統設定" },
    pilot: "飛行員",
    ship: "艦船",
    loc: "位置",
    connected: "已連線",
    demo: "示範",
    footer: "非官方輔助程式 · 本機遙測",
    speed: "速度",
    alt: "高度",
    heading: "航向",
    fuel: "氫燃料",
    shields: "護盾",
    hull: "船體",
    quantum: "量子",
    nominal: "正常",
    off: "關閉",
    warning: "碰撞警告",
    locked: "被鎖定",
    thirst: "口渴",
    hunger: "飢餓",
    arrive: "抵達 Port Olisar",
    confirm: "確認後才會發出",
    ask: "現在護盾怎麼樣？",
    reply: "四面護盾都在，目前沒有鎖定。",
    overlayNote: "遊戲內覆蓋層示範",
    actionNote: "這些按鈕只示範樣子，不會向遊戲發送動作。",
    settingsNote: "這裡只示範介面。真正的設定在下載後的 SCT 裡。",
  },
  en: {
    badge: "Interface demo",
    theme: "Theme",
    themes: { bridge: "Bridge", day: "Daylight", night: "Night flight", industrial: "Industrial", dos: "DOS", lime: "Lime" },
    nav: { dash: "Dashboard", actions: "Ship actions", comms: "Comms", tablet: "Tablet", settings: "Settings" },
    pilot: "PILOT",
    ship: "SHIP",
    loc: "LOC",
    connected: "CONNECTED",
    demo: "DEMO",
    footer: "UNOFFICIAL TOOL · LOCAL TELEMETRY",
    speed: "Speed",
    alt: "Altitude",
    heading: "Heading",
    fuel: "H2 fuel",
    shields: "Shields",
    hull: "Hull",
    quantum: "Quantum",
    nominal: "NOMINAL",
    off: "OFF",
    warning: "COLLISION WARNING",
    locked: "LOCKED ON",
    thirst: "Thirst",
    hunger: "Hunger",
    arrive: "Arriving at Port Olisar",
    confirm: "Sent only after you confirm",
    ask: "How are the shields?",
    reply: "All four faces are up, and nothing has a lock.",
    overlayNote: "In-game overlay demo",
    actionNote: "These buttons only show the layout. They do not send actions to the game.",
    settingsNote: "This only demonstrates the interface. Real settings live in the downloaded SCT app.",
  },
  de: {
    badge: "Oberflächen-Demo",
    theme: "Design",
    themes: { bridge: "Brücke", day: "Tag", night: "Nachtflug", industrial: "Industrie", dos: "DOS", lime: "Limette" },
    nav: { dash: "Übersicht", actions: "Schiffsaktionen", comms: "Kommunikation", tablet: "Tablet", settings: "Einstellungen" },
    pilot: "PILOT",
    ship: "SCHIFF",
    loc: "ORT",
    connected: "VERBUNDEN",
    demo: "DEMO",
    footer: "INOFFIZIELLES BEGLEITPROGRAMM · LOKALE TELEMETRIE",
    speed: "Tempo",
    alt: "Höhe",
    heading: "Kurs",
    fuel: "H2",
    shields: "Schilde",
    hull: "Hülle",
    quantum: "Quantum",
    nominal: "NORMAL",
    off: "AUS",
    warning: "KOLLISIONSWARNUNG",
    locked: "ERFASST",
    thirst: "Durst",
    hunger: "Hunger",
    arrive: "Ankunft in Port Olisar",
    confirm: "Geht erst nach Ihrer Bestätigung raus",
    ask: "Wie stehen die Schilde?",
    reply: "Alle vier Seiten sind oben, und nichts hat aufgeschaltet.",
    overlayNote: "Demo des Overlays im Spiel",
    actionNote: "Diese Schaltflächen zeigen nur das Layout. Sie senden keine Aktionen an das Spiel.",
    settingsNote: "Hier wird nur die Oberfläche gezeigt. Die echten Einstellungen liegen in der heruntergeladenen SCT-App.",
  },
  ko: {
    badge: "화면 데모",
    theme: "테마",
    themes: { bridge: "함교", day: "주간", night: "야간 비행", industrial: "산업", dos: "DOS", lime: "라임" },
    nav: { dash: "계기판", actions: "함선 동작", comms: "통신 보조", tablet: "태블릿", settings: "설정" },
    pilot: "조종사",
    ship: "함선",
    loc: "위치",
    connected: "연결됨",
    demo: "데모",
    footer: "비공식 동반 프로그램 · 로컬 텔레메트리",
    speed: "속도",
    alt: "고도",
    heading: "방위",
    fuel: "수소 연료",
    shields: "실드",
    hull: "선체",
    quantum: "양자",
    nominal: "정상",
    off: "꺼짐",
    warning: "충돌 경고",
    locked: "조준 고정",
    thirst: "갈증",
    hunger: "허기",
    arrive: "Port Olisar 도착",
    confirm: "확인한 뒤에만 전송",
    ask: "지금 실드는 어때?",
    reply: "네 면 실드가 모두 있고, 현재 조준 고정은 없습니다.",
    overlayNote: "게임 안 오버레이 데모",
    actionNote: "이 버튼은 모양만 보여 줍니다. 게임으로 동작을 보내지 않습니다.",
    settingsNote: "여기는 화면만 보여 줍니다. 실제 설정은 내려받은 SCT에서 합니다.",
  },
  ja: {
    badge: "画面デモ",
    theme: "テーマ",
    themes: { bridge: "艦橋", day: "昼間", night: "夜間飛行", industrial: "工業", dos: "DOS", lime: "ライム" },
    nav: { dash: "計器", actions: "艦船操作", comms: "通信", tablet: "タブレット", settings: "設定" },
    pilot: "パイロット",
    ship: "艦船",
    loc: "位置",
    connected: "接続済み",
    demo: "デモ",
    footer: "非公式ツール · ローカルテレメトリ",
    speed: "速度",
    alt: "高度",
    heading: "方位",
    fuel: "水素燃料",
    shields: "シールド",
    hull: "船体",
    quantum: "量子",
    nominal: "正常",
    off: "オフ",
    warning: "衝突警報",
    locked: "ロックオン",
    thirst: "渇き",
    hunger: "空腹",
    arrive: "Port Olisar に到着",
    confirm: "確認の後にだけ送ります",
    ask: "シールドの状態は？",
    reply: "四面とも残っていて、ロックオンはありません。",
    overlayNote: "ゲーム内オーバーレイのデモ",
    actionNote: "これらのボタンは見た目の確認用です。ゲームへ操作は送りません。",
    settingsNote: "ここは画面の見本です。実際の設定はダウンロードした SCT で行います。",
  },
  ru: {
    badge: "Демонстрация интерфейса",
    theme: "Тема",
    themes: { bridge: "Мостик", day: "День", night: "Ночной полёт", industrial: "Индустрия", dos: "DOS", lime: "Лайм" },
    nav: { dash: "Панель", actions: "Действия", comms: "Связь", tablet: "Планшет", settings: "Настройки" },
    pilot: "ПИЛОТ",
    ship: "КОРАБЛЬ",
    loc: "МЕСТО",
    connected: "НА СВЯЗИ",
    demo: "ДЕМО",
    footer: "НЕОФИЦИАЛЬНАЯ ПРОГРАММА · ЛОКАЛЬНАЯ ТЕЛЕМЕТРИЯ",
    speed: "Скорость",
    alt: "Высота",
    heading: "Курс",
    fuel: "Водород",
    shields: "Щиты",
    hull: "Корпус",
    quantum: "Квант",
    nominal: "НОРМА",
    off: "ВЫКЛ",
    warning: "УГРОЗА СТОЛКНОВЕНИЯ",
    locked: "ЗАХВАТ",
    thirst: "Жажда",
    hunger: "Голод",
    arrive: "Прибытие в Port Olisar",
    confirm: "Уходит только после вашего подтверждения",
    ask: "Как там щиты?",
    reply: "Все четыре стороны на месте, захвата сейчас нет.",
    overlayNote: "Демо оверлея поверх игры",
    actionNote: "Эти кнопки только показывают вид. В игру они ничего не отправляют.",
    settingsNote: "Здесь показан только интерфейс. Настоящие настройки находятся в скачанной программе SCT.",
  },
};

function esc(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function navFor(page: DemoPage) {
  if (page === "actions") return "actions";
  if (page === "comms") return "comms";
  if (page === "tablet") return "tablet";
  if (page === "settings" || page === "alerts" || page === "hud-settings" || page === "voice-settings" || page === "about") return "settings";
  return "dash";
}

function body(page: DemoPage, t: DemoCopy, lang: Lang) {
  if (page === "overlay") {
    return `<div class="demo-hud">
      <div class="demo-hud-top"><b>SCT</b><span>${esc(t.demo)} · ${esc(t.connected)}</span></div>
      <div class="demo-flight"><div><small>${esc(t.speed)}</small><b>512.4</b></div><div><small>${esc(t.alt)}</small><b>1280</b></div><div><small>${esc(t.heading)}</small><b>084°</b></div></div>
      <div class="demo-bar w81"><span>${esc(t.fuel)}</span><i></i><em>81%</em></div>
      <div class="demo-bar w76"><span>${esc(t.shields)}</span><i></i><em>76%</em></div>
      <div class="demo-bar w97"><span>${esc(t.hull)}</span><i></i><em>97%</em></div>
      <p>${esc(t.overlayNote)}</p>
    </div>`;
  }
  if (page === "actions") {
    const labels = lang === "zh-CN" ? ["起落架", "垂直起降", "舱门", "灯光", "量子驱动", "主模式"]
      : lang === "zh-TW" ? ["起落架", "垂直起降", "艙門", "燈光", "量子驅動", "主模式"]
      : lang === "de" ? ["Fahrwerk", "VTOL", "Türen", "Licht", "Quantenantrieb", "Hauptmodus"]
      : lang === "ko" ? ["착륙 장치", "수직 이착륙", "출입문", "조명", "양자 드라이브", "주 모드"]
      : lang === "ja" ? ["ランディングギア", "VTOL", "ドア", "ライト", "量子ドライブ", "マスターモード"]
      : lang === "ru" ? ["Шасси", "VTOL", "Двери", "Свет", "Квантовый привод", "Главный режим"]
      : ["Landing gear", "VTOL", "Doors", "Lights", "Quantum drive", "Master mode"];
    return `<div class="demo-actions">${labels.map((name) => `<button type="button">${esc(name)}</button>`).join("")}<p>${esc(t.actionNote)}</p></div>`;
  }
  if (page === "tablet") {
    return `<div class="demo-settings"><p>${esc(t.settingsNote)}</p><div class="demo-row"><span>LAN</span><b>192.168.1.20</b></div></div>`;
  }
  if (page === "threat") {
    return `<div class="demo-alert bad"><b>${esc(t.locked)}</b><span>${esc(t.confirm)}</span></div>`;
  }
  if (page === "diet") {
    return `<div class="demo-alert warn"><b>${esc(t.thirst)} · ${esc(t.hunger)}</b><span>42% · 38%</span></div>`;
  }
  if (page === "arrival") {
    return `<div class="demo-alert"><b>${esc(t.arrive)}</b><span>Stanton / Crusader</span></div>`;
  }
  if (page === "comms") {
    return `<div class="demo-chat"><p class="user">${esc(t.ask)}</p><p>${esc(t.reply)}</p><p class="muted">${esc(t.confirm)}</p></div>`;
  }
  if (page === "alerts") {
    return `<div class="demo-settings"><p>${esc(t.settingsNote)}</p><div class="demo-row"><span>${esc(t.fuel)}</span><b>25%</b></div><div class="demo-row"><span>${esc(t.shields)}</span><b>25%</b></div><div class="demo-row"><span>${esc(t.thirst)}</span><b>40%</b></div></div>`;
  }
  if (page === "hud-settings") {
    return `<div class="demo-settings"><p>${esc(t.settingsNote)}</p><div class="demo-row"><span>${esc(t.speed)}</span><b>ON</b></div><div class="demo-row"><span>${esc(t.alt)}</span><b>ON</b></div><div class="demo-row"><span>${esc(t.heading)}</span><b>ON</b></div></div>`;
  }
  if (page === "voice-settings") {
    return `<div class="demo-settings"><p>${esc(t.settingsNote)}</p><div class="demo-row"><span>${esc(t.arrive)}</span><b>ON</b></div><div class="demo-row"><span>${esc(t.locked)}</span><b>ON</b></div></div>`;
  }
  if (page === "about") {
    return `<div class="demo-settings"><p>${esc(t.settingsNote)}</p><div class="demo-row"><span>SCT</span><b>GuguguBear</b></div></div>`;
  }
  if (page === "settings") {
    return `<div class="demo-settings"><p>${esc(t.settingsNote)}</p><div class="demo-row"><span>${esc(t.theme)}</span><b>${esc(t.themes.bridge)}</b></div><div class="demo-row"><span>Game Telemetry</span><b>${esc(t.connected)}</b></div></div>`;
  }
  return `<div class="demo-dash">
    <div class="demo-gauges">
      <div><small>${esc(t.speed)}</small><b>512.4 km/h</b></div>
      <div><small>${esc(t.alt)}</small><b>1280 m</b></div>
      <div><small>${esc(t.heading)}</small><b>084°</b></div>
      <div><small>${esc(t.fuel)}</small><b>81%</b></div>
    </div>
    <div class="demo-lamps">
      <span class="on">PWR<b>${esc(t.nominal)}</b></span>
      <span class="on">WPN<b>${esc(t.nominal)}</b></span>
      <span class="on">SHLD<b>${esc(t.nominal)}</b></span>
      <span>QDRV<b>${esc(t.off)}</b></span>
      <span class="warn">PROX<b>${esc(t.warning)}</b></span>
    </div>
  </div>`;
}

export function demoHtml(lang: Lang, theme: DemoTheme, page: DemoPage) {
  const t = COPY[lang];
  const active = navFor(page);
  return `<div class="sct-demo" data-theme="${theme}">
    <div class="demo-badge">${esc(t.badge)}</div>
    <div class="demo-shell">
      <div class="demo-title">
        <div class="demo-brand"><b>SCT</b><span>STAR CITIZEN TOOLS</span></div>
        <div class="demo-readouts">
          <div><small>${esc(t.pilot)}</small><b>DemoPilot</b></div>
          <div><small>${esc(t.ship)}</small><b>RSI Aurora Mk I MR</b></div>
          <div><small>${esc(t.loc)}</small><b>Stanton / Crusader / Port Olisar</b></div>
        </div>
        <div class="demo-prefs">
          <select data-demo-theme aria-label="${esc(t.theme)}">${DEMO_THEMES.map((id) => `<option value="${id}" ${id === theme ? "selected" : ""}>${esc(t.themes[id])}</option>`).join("")}</select>
        </div>
        <div class="demo-status">${esc(t.demo)} · ${esc(t.connected)}</div>
      </div>
      <div class="demo-rail">
        ${(["dash", "actions", "comms", "tablet", "settings"] as const).map((id, index) => `<button type="button" data-demo-page="${id === "dash" ? "dashboard" : id}" class="${active === id ? "active" : ""}"><span>0${index + 1}</span>${esc(t.nav[id])}</button>`).join("")}
      </div>
      <div class="demo-main">${body(page, t, lang)}</div>
      <div class="demo-foot"><span>${esc(t.footer)}</span><span>PILOT / FLIGHT</span></div>
    </div>
  </div>`;
}
