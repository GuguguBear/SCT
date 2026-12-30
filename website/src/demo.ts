import { LANGS, type Lang } from "./i18n";

export const DEMO_THEMES = ["bridge", "day", "night", "industrial", "dos", "lime"] as const;
export type DemoTheme = (typeof DEMO_THEMES)[number];
export type DemoPage =
  | "dashboard"
  | "overlay"
  | "actions"
  | "favorites"
  | "threat"
  | "diet"
  | "arrival"
  | "board"
  | "door"
  | "threshold"
  | "alerts"
  | "hud-settings"
  | "comms"
  | "voice-settings"
  | "settings"
  | "callouts"
  | "ai-settings"
  | "update-settings"
  | "about"
  | "tablet";

type DemoCopy = {
  badge: string;
  theme: string;
  language: string;
  themes: Record<DemoTheme, string>;
  nav: Record<"dash" | "actions" | "comms" | "tablet" | "settings", string>;
  tabs: Record<"link" | "overlay" | "alerts" | "callouts" | "voice" | "ai" | "update" | "about", string>;
  tabLead: Record<"link" | "overlay" | "alerts" | "callouts" | "voice" | "ai" | "update" | "about", string>;
  overlayStyle: string;
  arrivalStyle: string;
  boardStyle: string;
  overlayStyles: [string, string, string, string];
  alertStyles: [string, string, string, string];
  hudGuide: string;
  preview: string;
  stylesN: string;
  oneLook: string;
  favoriteStyle: string;
  favoriteStyles: [string, string, string];
  flightHud: string;
  favoritesHud: string;
  threatHud: string;
  doorHud: string;
  thresholdHud: string;
  dietHud: string;
  pilot: string;
  ship: string;
  loc: string;
  connected: string;
  demo: string;
  footer: string;
  maker: string;
  inGame: string;
  armistice: string;
  flight: string;
  demoRoute: string;
  hudOn: string;
  hudOff: string;
  speed: string;
  alt: string;
  radar: string;
  heading: string;
  fuel: string;
  qtFuel: string;
  shields: string;
  hull: string;
  health: string;
  oxygen: string;
  navPanel: string;
  shipPanel: string;
  pilotPanel: string;
  annPanel: string;
  logPanel: string;
  actionsPanel: string;
  commsPanel: string;
  master: string;
  quantum: string;
  dest: string;
  eta: string;
  gear: string;
  vtol: string;
  lights: string;
  doors: string;
  lockedDoors: string;
  seat: string;
  contract: string;
  contractName: string;
  hunger: string;
  thirst: string;
  nominal: string;
  off: string;
  on: string;
  idle: string;
  scm: string;
  deployed: string;
  closed: string;
  lockedState: string;
  warning: string;
  flashing: string;
  overlayLocked: string;
  threatRail: string;
  threatMajor: string;
  lockedOn: string;
  lockedDetail: string;
  dietTitle: string;
  dietWarn: string;
  arrive: string;
  arriveKind: string;
  arrivePlace: string;
  confirm: string;
  ask: string;
  reply: string;
  send: string;
  actionNote: string;
  settingsNote: string;
  overlayFields: string;
  autosave: string;
  paused: string;
  winDemo: string;
  calloutItems: [string, string, string, string];
  aiLocal: string;
  aiCloud: string;
  checkUpdate: string;
  updateReady: string;
  anns: [string, string, string, string, string, string, string, string, string, string];
  actions: [string, string, string, string, string, string, string, string];
};

const COPY: Record<Lang, DemoCopy> = {
  "zh-CN": {
    badge: "示范运行",
    theme: "主题",
    language: "语言",
    themes: { bridge: "桥舱", day: "日间", night: "夜航", industrial: "工业", dos: "DOS", lime: "酸橙" },
    nav: { dash: "仪表", actions: "舰船动作", comms: "通讯助手", tablet: "平板", settings: "系统设置" },
    tabs: { link: "连接", overlay: "HUD", alerts: "提醒", callouts: "播报", voice: "语音", ai: "AI", update: "更新", about: "关于" },
    tabLead: { link: "游戏遥测地址、口令和断线重连", overlay: "游戏画面上的每一块界面，各自开关；有款式的才能换样子", alerts: "抵达、威胁、登船、舱门，以及燃料和饮食提醒线", callouts: "选择要听的播报。弹窗仍在 HUD 页设置", voice: "声线、语速、音量和舰载音效", ai: "本地或云端模型，以及是否朗读回复", update: "检查并安装新版本", about: "软件说明和相关站点" },
    overlayStyle: "飞行仪表的款式", arrivalStyle: "抵达提醒的款式", boardStyle: "登船提醒的款式",
    overlayStyles: ["面板", "紧凑", "全息", "飞行横条"], alertStyles: ["中央面板", "全息字", "上沿横幅", "左侧读出"],
    hudGuide: "每一块界面单独一张卡片。有多种样子才出现款式。点预览就能看到实际效果。",
    preview: "预览效果", stylesN: "{n} 种款式", oneLook: "一种样子",
    favoriteStyle: "我的最爱菜单", favoriteStyles: ["滚轮", "转盘", "弹窗"],
    flightHud: "飞行仪表", favoritesHud: "我的最爱菜单", threatHud: "威胁提醒", doorHud: "舱门提醒", thresholdHud: "资源提醒", dietHud: "饮食提醒",
    pilot: "飞行员", ship: "舰船", loc: "位置", connected: "已连接", demo: "演示",
    footer: "非官方辅助程序 · 本地遥测", maker: "制作：GuguguBear",
    inGame: "游戏中", armistice: "停战区", flight: "飞行",
    demoRoute: "演示航线", hudOn: "打开 HUD", hudOff: "关闭 HUD",
    speed: "速度", alt: "高度", radar: "雷达高度", heading: "航向",
    fuel: "氢燃料", qtFuel: "量子燃料", shields: "护盾", hull: "船体", health: "生命", oxygen: "氧气",
    navPanel: "导航 / 量子", shipPanel: "舰船 / 电力", pilotPanel: "飞行员 / 任务",
    annPanel: "告警栏", logPanel: "航线记录", actionsPanel: "动作栏", commsPanel: "通讯终端",
    master: "主模式", quantum: "量子", dest: "目的地", eta: "预计到达",
    gear: "起落架", vtol: "垂直起降", lights: "灯光", doors: "舱门", lockedDoors: "舱门锁",
    seat: "席位", contract: "合同", contractName: "演示航线 · 巡航 Crusader",
    hunger: "饥饿", thirst: "口渴",
    nominal: "正常", off: "关闭", on: "开启", idle: "待命", scm: "SCM",
    deployed: "放下", closed: "关闭", lockedState: "锁定",
    warning: "轻微", flashing: "轻微闪烁",
    overlayLocked: "已锁定", threatRail: "舰体告警", threatMajor: "严重",
    lockedOn: "被锁定", lockedDetail: "雷达锁定",
    dietTitle: "饮食状态", dietWarn: "警告",
    arrive: "抵达", arriveKind: "空间站", arrivePlace: "Port Olisar",
    confirm: "确认后才会发出", ask: "现在护盾怎么样？", reply: "四面护盾都在，当前没有锁定。", send: "发送",
    actionNote: "这些按钮只示范样子，不会向游戏发送动作。",
    settingsNote: "这里只示范界面。真正的设置在下载后的 SCT 里。",
    overlayFields: "覆盖层显示项", autosave: "更改后会自动保存",
    paused: "航线已暂停", winDemo: "示范窗口不能最小化或关闭。",
    calloutItems: ["起落架放下", "量子就绪", "护盾偏低", "抵达 Port Olisar"],
    aiLocal: "本地模型", aiCloud: "云端模型", checkUpdate: "检查更新", updateReady: "示范环境里已是当前版本。",
    anns: ["电力", "武器", "推进", "护盾", "冷却", "量子", "雷达", "接近", "中弹", "导弹"],
    actions: ["起落架", "垂直起降", "舱门", "灯光", "量子驱动", "主模式", "耦合/解耦", "扫描脉冲"],
  },
  "zh-TW": {
    badge: "示範執行",
    theme: "主題",
    language: "語言",
    themes: { bridge: "橋艙", day: "日間", night: "夜航", industrial: "工業", dos: "DOS", lime: "酸橙" },
    nav: { dash: "儀表", actions: "艦船動作", comms: "通訊助手", tablet: "平板", settings: "系統設定" },
    tabs: { link: "連線", overlay: "HUD", alerts: "提醒", callouts: "播報", voice: "語音", ai: "AI", update: "更新", about: "關於" },
    tabLead: { link: "遊戲遙測位址、口令和斷線重連", overlay: "遊戲畫面上的每一塊介面，各自開關；有款式的才能換樣子", alerts: "抵達、威脅、登機、艙門，以及燃料和飲食提醒線", callouts: "選擇要聽的播報。彈窗仍在 HUD 頁設定", voice: "聲線、語速、音量和艦載音效", ai: "本機或雲端模型，以及是否朗讀回覆", update: "檢查並安裝新版本", about: "軟體說明和相關站點" },
    overlayStyle: "飛行儀表的款式", arrivalStyle: "抵達提醒的款式", boardStyle: "登機提醒的款式",
    overlayStyles: ["面板", "緊湊", "全息", "飛行橫條"], alertStyles: ["中央面板", "全息字", "上緣橫幅", "左側讀出"],
    hudGuide: "每一塊介面單獨一張卡片。有多種樣子才出現款式。點預覽就能看到實際效果。",
    preview: "預覽效果", stylesN: "{n} 種款式", oneLook: "一種樣子",
    favoriteStyle: "我的最愛選單", favoriteStyles: ["滾輪", "轉盤", "彈窗"],
    flightHud: "飛行儀表", favoritesHud: "我的最愛選單", threatHud: "威脅提醒", doorHud: "艙門提醒", thresholdHud: "資源提醒", dietHud: "飲食提醒",
    pilot: "飛行員", ship: "艦船", loc: "位置", connected: "已連線", demo: "示範",
    footer: "非官方輔助程式 · 本機遙測", maker: "製作：GuguguBear",
    inGame: "遊戲中", armistice: "停戰區", flight: "飛行",
    demoRoute: "示範航線", hudOn: "開啟 HUD", hudOff: "關閉 HUD",
    speed: "速度", alt: "高度", radar: "雷達高度", heading: "航向",
    fuel: "氫燃料", qtFuel: "量子燃料", shields: "護盾", hull: "船體", health: "生命", oxygen: "氧氣",
    navPanel: "導航 / 量子", shipPanel: "艦船 / 電力", pilotPanel: "飛行員 / 任務",
    annPanel: "告警欄", logPanel: "航線紀錄", actionsPanel: "動作欄", commsPanel: "通訊終端",
    master: "主模式", quantum: "量子", dest: "目的地", eta: "預計抵達",
    gear: "起落架", vtol: "垂直起降", lights: "燈光", doors: "艙門", lockedDoors: "艙門鎖",
    seat: "席位", contract: "合約", contractName: "示範航線 · 巡航 Crusader",
    hunger: "飢餓", thirst: "口渴",
    nominal: "正常", off: "關閉", on: "開啟", idle: "待命", scm: "SCM",
    deployed: "放下", closed: "關閉", lockedState: "鎖定",
    warning: "輕微", flashing: "輕微閃爍",
    overlayLocked: "已鎖定", threatRail: "艦體告警", threatMajor: "嚴重",
    lockedOn: "被鎖定", lockedDetail: "雷達鎖定",
    dietTitle: "飲食狀態", dietWarn: "警告",
    arrive: "抵達", arriveKind: "空間站", arrivePlace: "Port Olisar",
    confirm: "確認後才會發出", ask: "現在護盾怎麼樣？", reply: "四面護盾都在，目前沒有鎖定。", send: "傳送",
    actionNote: "這些按鈕只示範樣子，不會向遊戲發送動作。",
    settingsNote: "這裡只示範介面。真正的設定在下載後的 SCT 裡。",
    overlayFields: "覆蓋層顯示項", autosave: "更改後會自動儲存",
    paused: "航線已暫停", winDemo: "示範視窗不能最小化或關閉。",
    calloutItems: ["起落架放下", "量子就緒", "護盾偏低", "抵達 Port Olisar"],
    aiLocal: "本機模型", aiCloud: "雲端模型", checkUpdate: "檢查更新", updateReady: "示範環境裡已是目前版本。",
    anns: ["電力", "武器", "推進", "護盾", "冷卻", "量子", "雷達", "接近", "中彈", "導彈"],
    actions: ["起落架", "垂直起降", "艙門", "燈光", "量子驅動", "主模式", "耦合/解耦", "掃描脈衝"],
  },
  en: {
    badge: "Running demo",
    theme: "Theme",
    language: "Language",
    themes: { bridge: "Bridge", day: "Daylight", night: "Night flight", industrial: "Industrial", dos: "DOS", lime: "Lime" },
    nav: { dash: "Dashboard", actions: "Ship actions", comms: "Comms", tablet: "Tablet", settings: "Settings" },
    tabs: { link: "Connection", overlay: "HUD", alerts: "Alerts", callouts: "Callouts", voice: "Voice", ai: "AI", update: "Update", about: "About" },
    tabLead: { link: "Game telemetry address, passphrase, and reconnect", overlay: "Each on-screen HUD, its switch, and its styles if it has any", alerts: "Arrival, threat, boarding, doors, and warning lines", callouts: "Choose which lines to hear. Popups stay on the HUD page", voice: "Voices, speed, volume, and ship-AI effects", ai: "Local or cloud model, and spoken replies", update: "Check for a new version and install it", about: "What SCT is, and related sites" },
    overlayStyle: "Styles for the flight HUD", arrivalStyle: "Styles for the arrival alert", boardStyle: "Styles for the boarding alert",
    overlayStyles: ["Panel", "Compact", "Holo", "Flight strip"], alertStyles: ["Center panel", "Holo text", "Top banner", "Left readout"],
    hudGuide: "Each on-screen HUD has its own card. Style buttons appear only when that HUD has more than one look. Preview shows the real thing.",
    preview: "Preview this HUD", stylesN: "{n} styles", oneLook: "One look",
    favoriteStyle: "Favorites menu", favoriteStyles: ["Wheel", "Dial", "Popup"],
    flightHud: "Flight HUD", favoritesHud: "Favorites menu", threatHud: "Threat alert", doorHud: "Door alert", thresholdHud: "Resource warnings", dietHud: "Diet warnings",
    pilot: "PILOT", ship: "SHIP", loc: "LOC", connected: "CONNECTED", demo: "DEMO",
    footer: "UNOFFICIAL TOOL · LOCAL TELEMETRY", maker: "Made by GuguguBear",
    inGame: "IN GAME", armistice: "ARMISTICE", flight: "FLIGHT",
    demoRoute: "Demo route", hudOn: "Open HUD", hudOff: "Close HUD",
    speed: "Speed", alt: "Altitude", radar: "Radar alt", heading: "Heading",
    fuel: "H2 fuel", qtFuel: "QT fuel", shields: "Shields", hull: "Hull", health: "Health", oxygen: "Oxygen",
    navPanel: "NAV / QT", shipPanel: "SHIP / POWER", pilotPanel: "PILOT / MISSION",
    annPanel: "ANNUNCIATORS", logPanel: "FLIGHT LOG", actionsPanel: "ACTIONS", commsPanel: "COMMS TERMINAL",
    master: "Master mode", quantum: "Quantum", dest: "Destination", eta: "ETA",
    gear: "Gear", vtol: "VTOL", lights: "Lights", doors: "Doors", lockedDoors: "Door lock",
    seat: "Seat", contract: "Contract", contractName: "Demo route · cruise Crusader",
    hunger: "Hunger", thirst: "Thirst",
    nominal: "NOMINAL", off: "OFF", on: "ON", idle: "IDLE", scm: "SCM",
    deployed: "DOWN", closed: "CLOSED", lockedState: "LOCKED",
    warning: "MINOR", flashing: "MINOR FLASH",
    overlayLocked: "LOCKED", threatRail: "THREAT BUS", threatMajor: "CRITICAL",
    lockedOn: "LOCKED ON", lockedDetail: "Radar lock",
    dietTitle: "DIET STATUS", dietWarn: "Warning",
    arrive: "ARRIVAL", arriveKind: "STATION", arrivePlace: "Port Olisar",
    confirm: "Sent only after you confirm", ask: "How are the shields?", reply: "All four faces are up, and nothing has a lock.", send: "Send",
    actionNote: "These buttons only show the layout. They do not send actions to the game.",
    settingsNote: "This only demonstrates the interface. Real settings live in the downloaded SCT app.",
    overlayFields: "Overlay fields", autosave: "Changes save automatically",
    paused: "Route paused", winDemo: "This demo window cannot be minimized or closed.",
    calloutItems: ["Gear down", "Quantum ready", "Shields low", "Arrived at Port Olisar"],
    aiLocal: "Local model", aiCloud: "Cloud model", checkUpdate: "Check for updates", updateReady: "This demo is already on the current version.",
    anns: ["PWR", "WPN", "THR", "SHLD", "COOL", "QDRV", "RADR", "PROX", "HIT", "MISL"],
    actions: ["Landing gear", "VTOL", "Doors", "Lights", "Quantum drive", "Master mode", "Couple / decouple", "Ping"],
  },
  de: {
    badge: "Laufende Demo",
    theme: "Design",
    language: "Sprache",
    themes: { bridge: "Brücke", day: "Tag", night: "Nachtflug", industrial: "Industrie", dos: "DOS", lime: "Limette" },
    nav: { dash: "Übersicht", actions: "Schiffsaktionen", comms: "Kommunikation", tablet: "Tablet", settings: "Einstellungen" },
    tabs: { link: "Verbindung", overlay: "HUD", alerts: "Warnungen", callouts: "Ansagen", voice: "Stimme", ai: "KI", update: "Update", about: "Über uns" },
    tabLead: { link: "Adresse der Spieltelemetrie, Passphrase und Neuverbindung", overlay: "Jedes HUD auf dem Spielbild, sein Schalter und seine Stile, falls vorhanden", alerts: "Ankunft, Bedrohung, Einstieg, Türen und Warnschwellen", callouts: "Welche Zeilen vorgelesen werden. Hinweise bleiben auf der HUD-Seite", voice: "Stimmen, Tempo, Lautstärke und Schiffs-KI-Effekte", ai: "Lokales oder Cloud-Modell und vorgelesene Antworten", update: "Neue Version prüfen und installieren", about: "Was SCT ist, und verwandte Seiten" },
    overlayStyle: "Stile für das Flug-HUD", arrivalStyle: "Stile für den Ankunftshinweis", boardStyle: "Stile für den Einstiegshinweis",
    overlayStyles: ["Tafel", "Kompakt", "Holo", "Flugleiste"], alertStyles: ["Mittelfeld", "Holo-Schrift", "Oberes Banner", "Linke Anzeige"],
    hudGuide: "Jedes HUD auf dem Bild hat eine eigene Karte. Stile erscheinen nur bei mehr als einem Aussehen. Die Vorschau zeigt das echte Bild.",
    preview: "Dieses HUD ansehen", stylesN: "{n} Stile", oneLook: "Ein Aussehen",
    favoriteStyle: "Favoritenmenü", favoriteStyles: ["Rad", "Scheibe", "Fenster"],
    flightHud: "Flug-HUD", favoritesHud: "Favoritenmenü", threatHud: "Bedrohungshinweis", doorHud: "Türhinweis", thresholdHud: "Ressourcenwarnung", dietHud: "Versorgungswarnung",
    pilot: "PILOT", ship: "SCHIFF", loc: "ORT", connected: "VERBUNDEN", demo: "DEMO",
    footer: "INOFFIZIELLES BEGLEITPROGRAMM · LOKALE TELEMETRIE", maker: "Von GuguguBear",
    inGame: "IM SPIEL", armistice: "WAFFENRUHE", flight: "FLUG",
    demoRoute: "Demoroute", hudOn: "HUD öffnen", hudOff: "HUD schließen",
    speed: "Tempo", alt: "Höhe", radar: "Radarhöhe", heading: "Kurs",
    fuel: "H2", qtFuel: "QT-Treibstoff", shields: "Schilde", hull: "Hülle", health: "Leben", oxygen: "Sauerstoff",
    navPanel: "NAV / QT", shipPanel: "SCHIFF / ENERGIE", pilotPanel: "PILOT / AUFTRAG",
    annPanel: "WARNANZEIGE", logPanel: "FLUGPROTOKOLL", actionsPanel: "AKTIONEN", commsPanel: "KOMM-TERMINAL",
    master: "Hauptmodus", quantum: "Quantum", dest: "Ziel", eta: "ETA",
    gear: "Fahrwerk", vtol: "VTOL", lights: "Licht", doors: "Türen", lockedDoors: "Türschloss",
    seat: "Sitz", contract: "Auftrag", contractName: "Demoroute · Crusader",
    hunger: "Hunger", thirst: "Durst",
    nominal: "NORMAL", off: "AUS", on: "AN", idle: "BEREIT", scm: "SCM",
    deployed: "AUSGEFAHREN", closed: "GESCHLOSSEN", lockedState: "VERRIEGELT",
    warning: "GERING", flashing: "GERING BLINKEND",
    overlayLocked: "GESPERRT", threatRail: "BEDROHUNG", threatMajor: "KRITISCH",
    lockedOn: "ERFASST", lockedDetail: "Radarerfassung",
    dietTitle: "ERNÄHRUNG", dietWarn: "Warnung",
    arrive: "ANKUNFT", arriveKind: "STATION", arrivePlace: "Port Olisar",
    confirm: "Geht erst nach Ihrer Bestätigung raus", ask: "Wie stehen die Schilde?", reply: "Alle vier Seiten sind oben, und nichts hat aufgeschaltet.", send: "Senden",
    actionNote: "Diese Schaltflächen zeigen nur das Layout. Sie senden keine Aktionen an das Spiel.",
    settingsNote: "Hier wird nur die Oberfläche gezeigt. Die echten Einstellungen liegen in der heruntergeladenen SCT-App.",
    overlayFields: "Overlay-Felder", autosave: "Änderungen werden automatisch gespeichert",
    paused: "Route pausiert", winDemo: "Dieses Demofenster lässt sich nicht minimieren oder schließen.",
    calloutItems: ["Fahrwerk unten", "Quantum bereit", "Schilde niedrig", "Ankunft Port Olisar"],
    aiLocal: "Lokales Modell", aiCloud: "Cloud-Modell", checkUpdate: "Nach Updates suchen", updateReady: "In dieser Demo ist bereits die aktuelle Version.",
    anns: ["ENERGIE", "WAFFE", "SCHUB", "SCHILD", "KÜHL", "QT", "RADAR", "NÄHE", "TREFFER", "RAKETE"],
    actions: ["Fahrwerk", "VTOL", "Türen", "Licht", "Quantenantrieb", "Hauptmodus", "Koppeln", "Ping"],
  },
  ko: {
    badge: "실행 데모",
    theme: "테마",
    language: "언어",
    themes: { bridge: "함교", day: "주간", night: "야간 비행", industrial: "산업", dos: "DOS", lime: "라임" },
    nav: { dash: "계기판", actions: "함선 동작", comms: "통신 보조", tablet: "태블릿", settings: "설정" },
    tabs: { link: "연결", overlay: "HUD", alerts: "경고", callouts: "안내", voice: "음성", ai: "AI", update: "업데이트", about: "소개" },
    tabLead: { link: "게임 텔레메트리 주소, 암호, 다시 연결", overlay: "게임 화면의 HUD마다 따로 켜고, 스타일이 있는 것만 바꿉니다", alerts: "도착, 위협, 탑승, 출입문, 경고 기준", callouts: "들을 안내를 고릅니다. 팝업은 HUD 화면에 있습니다", voice: "목소리, 속도, 음량, 함선 AI 효과", ai: "로컬 또는 클라우드 모델, 답변 읽기", update: "새 버전을 확인하고 설치", about: "SCT 소개와 관련 사이트" },
    overlayStyle: "비행 HUD의 스타일", arrivalStyle: "도착 알림의 스타일", boardStyle: "탑승 알림의 스타일",
    overlayStyles: ["패널", "컴팩트", "홀로", "비행 가로줄"], alertStyles: ["중앙 패널", "홀로 글자", "위쪽 배너", "왼쪽 표시"],
    hudGuide: "화면의 HUD마다 카드가 따로 있습니다. 모양이 여러 개일 때만 스타일이 나오고, 미리보기로 실제 화면을 볼 수 있습니다.",
    preview: "미리보기", stylesN: "스타일 {n}개", oneLook: "모양 하나",
    favoriteStyle: "즐겨찾기 메뉴", favoriteStyles: ["휠", "다이얼", "팝업"],
    flightHud: "비행 HUD", favoritesHud: "즐겨찾기 메뉴", threatHud: "위협 알림", doorHud: "출입문 알림", thresholdHud: "자원 경고", dietHud: "식음 경고",
    pilot: "조종사", ship: "함선", loc: "위치", connected: "연결됨", demo: "데모",
    footer: "비공식 동반 프로그램 · 로컬 텔레메트리", maker: "제작: GuguguBear",
    inGame: "게임 중", armistice: "정전 구역", flight: "비행",
    demoRoute: "데모 항로", hudOn: "HUD 열기", hudOff: "HUD 닫기",
    speed: "속도", alt: "고도", radar: "레이더 고도", heading: "방위",
    fuel: "수소 연료", qtFuel: "양자 연료", shields: "실드", hull: "선체", health: "생명", oxygen: "산소",
    navPanel: "항법 / 양자", shipPanel: "함선 / 전력", pilotPanel: "조종사 / 임무",
    annPanel: "경보 패널", logPanel: "비행 기록", actionsPanel: "동작", commsPanel: "통신 단말",
    master: "주 모드", quantum: "양자", dest: "목적지", eta: "도착 예정",
    gear: "착륙 장치", vtol: "수직 이착륙", lights: "조명", doors: "출입문", lockedDoors: "출입문 잠금",
    seat: "좌석", contract: "계약", contractName: "데모 항로 · Crusader 순항",
    hunger: "허기", thirst: "갈증",
    nominal: "정상", off: "꺼짐", on: "켜짐", idle: "대기", scm: "SCM",
    deployed: "내림", closed: "닫힘", lockedState: "잠김",
    warning: "경미", flashing: "경미 점멸",
    overlayLocked: "잠김", threatRail: "위협 경보", threatMajor: "심각",
    lockedOn: "조준 고정", lockedDetail: "레이더 고정",
    dietTitle: "식사 상태", dietWarn: "경고",
    arrive: "도착", arriveKind: "정거장", arrivePlace: "Port Olisar",
    confirm: "확인한 뒤에만 전송", ask: "지금 실드는 어때?", reply: "네 면 실드가 모두 있고, 현재 조준 고정은 없습니다.", send: "보내기",
    actionNote: "이 버튼은 모양만 보여 줍니다. 게임으로 동작을 보내지 않습니다.",
    settingsNote: "여기는 화면만 보여 줍니다. 실제 설정은 내려받은 SCT에서 합니다.",
    overlayFields: "오버레이 항목", autosave: "변경 사항은 자동 저장됩니다",
    paused: "항로 일시정지", winDemo: "이 데모 창은 최소화하거나 닫을 수 없습니다.",
    calloutItems: ["착륙 장치 내림", "양자 준비", "실드 부족", "Port Olisar 도착"],
    aiLocal: "로컬 모델", aiCloud: "클라우드 모델", checkUpdate: "업데이트 확인", updateReady: "이 데모는 이미 현재 버전입니다.",
    anns: ["전력", "무기", "추진", "실드", "냉각", "양자", "레이더", "접근", "피격", "미사일"],
    actions: ["착륙 장치", "수직 이착륙", "출입문", "조명", "양자 드라이브", "주 모드", "결합/해제", "핑"],
  },
  ja: {
    badge: "動作デモ",
    theme: "テーマ",
    language: "言語",
    themes: { bridge: "艦橋", day: "昼間", night: "夜間飛行", industrial: "工業", dos: "DOS", lime: "ライム" },
    nav: { dash: "計器", actions: "艦船操作", comms: "通信", tablet: "タブレット", settings: "設定" },
    tabs: { link: "接続", overlay: "HUD", alerts: "警告", callouts: "読み上げ", voice: "音声", ai: "AI", update: "更新", about: "について" },
    tabLead: { link: "ゲームのテレメトリのアドレス、パスフレーズ、再接続", overlay: "ゲーム画面の HUD ごとに切り替え、見た目があるものだけ変更します", alerts: "到着、脅威、搭乗、ドア、警告ライン", callouts: "聞く読み上げを選びます。通知は HUD ページのままです", voice: "声、速さ、音量、艦載AIの効果", ai: "ローカルまたはクラウドのモデルと、返答の読み上げ", update: "新しい版を確認して入れる", about: "SCTの説明と関連サイト" },
    overlayStyle: "飛行 HUD のスタイル", arrivalStyle: "到着アラートのスタイル", boardStyle: "搭乗アラートのスタイル",
    overlayStyles: ["パネル", "コンパクト", "ホロ", "飛行バー"], alertStyles: ["中央パネル", "ホロ文字", "上のバナー", "左の表示"],
    hudGuide: "画面上の HUD ごとにカードがあります。見た目が複数あるときだけスタイルが出て、プレビューで実際の表示を確認できます。",
    preview: "プレビュー", stylesN: "スタイル {n}", oneLook: "見た目は一つ",
    favoriteStyle: "お気に入りメニュー", favoriteStyles: ["ホイール", "ダイヤル", "ポップアップ"],
    flightHud: "飛行 HUD", favoritesHud: "お気に入りメニュー", threatHud: "脅威アラート", doorHud: "ドアアラート", thresholdHud: "資源警告", dietHud: "飲食警告",
    pilot: "パイロット", ship: "艦船", loc: "位置", connected: "接続済み", demo: "デモ",
    footer: "非公式ツール · ローカルテレメトリ", maker: "制作：GuguguBear",
    inGame: "ゲーム中", armistice: "停戦区域", flight: "飛行",
    demoRoute: "デモ航路", hudOn: "HUDを開く", hudOff: "HUDを閉じる",
    speed: "速度", alt: "高度", radar: "レーダー高度", heading: "方位",
    fuel: "水素燃料", qtFuel: "量子燃料", shields: "シールド", hull: "船体", health: "生命", oxygen: "酸素",
    navPanel: "航法 / 量子", shipPanel: "艦船 / 電力", pilotPanel: "パイロット / 任務",
    annPanel: "警報パネル", logPanel: "飛行記録", actionsPanel: "操作", commsPanel: "通信端末",
    master: "マスターモード", quantum: "量子", dest: "目的地", eta: "到着予定",
    gear: "ランディングギア", vtol: "VTOL", lights: "ライト", doors: "ドア", lockedDoors: "ドアロック",
    seat: "座席", contract: "契約", contractName: "デモ航路 · Crusader 巡航",
    hunger: "空腹", thirst: "渇き",
    nominal: "正常", off: "オフ", on: "オン", idle: "待機", scm: "SCM",
    deployed: "展開", closed: "閉鎖", lockedState: "ロック",
    warning: "軽微", flashing: "軽微点滅",
    overlayLocked: "ロック中", threatRail: "脅威警報", threatMajor: "重大",
    lockedOn: "ロックオン", lockedDetail: "レーダーロック",
    dietTitle: "飲食状態", dietWarn: "警告",
    arrive: "到着", arriveKind: "ステーション", arrivePlace: "Port Olisar",
    confirm: "確認の後にだけ送ります", ask: "シールドの状態は？", reply: "四面とも残っていて、ロックオンはありません。", send: "送信",
    actionNote: "これらのボタンは見た目の確認用です。ゲームへ操作は送りません。",
    settingsNote: "ここは画面の見本です。実際の設定はダウンロードした SCT で行います。",
    overlayFields: "オーバーレイ項目", autosave: "変更は自動保存されます",
    paused: "航路を一時停止", winDemo: "このデモ窓は最小化も閉じることもできません。",
    calloutItems: ["ギア下げ", "量子準備完了", "シールド低下", "Port Olisar 到着"],
    aiLocal: "ローカルモデル", aiCloud: "クラウドモデル", checkUpdate: "更新を確認", updateReady: "このデモはすでに現在の版です。",
    anns: ["電力", "武器", "推進", "盾", "冷却", "量子", "レーダー", "接近", "被弾", "ミサイル"],
    actions: ["ランディングギア", "VTOL", "ドア", "ライト", "量子ドライブ", "マスターモード", "結合/解除", "ピング"],
  },
  ru: {
    badge: "Рабочая демонстрация",
    theme: "Тема",
    language: "Язык",
    themes: { bridge: "Мостик", day: "День", night: "Ночной полёт", industrial: "Индустрия", dos: "DOS", lime: "Лайм" },
    nav: { dash: "Панель", actions: "Действия", comms: "Связь", tablet: "Планшет", settings: "Настройки" },
    tabs: { link: "Связь", overlay: "HUD", alerts: "Предупреждения", callouts: "Объявления", voice: "Голос", ai: "ИИ", update: "Обновление", about: "О программе" },
    tabLead: { link: "Адрес телеметрии игры, пароль и повторное подключение", overlay: "Каждый HUD на экране игры, его выключатель и виды, если они есть", alerts: "Прибытие, угроза, посадка, двери и пороги предупреждений", callouts: "Какие фразы слушать. Окна остаются на странице HUD", voice: "Голоса, скорость, громкость и эффекты корабельного ИИ", ai: "Локальная или облачная модель и чтение ответов", update: "Проверить новую версию и установить её", about: "Что такое SCT и связанные сайты" },
    overlayStyle: "Виды полётного HUD", arrivalStyle: "Виды предупреждения о прибытии", boardStyle: "Виды предупреждения о посадке",
    overlayStyles: ["Панель", "Компактный", "Голо", "Лётная полоса"], alertStyles: ["Центральное табло", "Голографический текст", "Верхний баннер", "Левая сводка"],
    hudGuide: "У каждого HUD на экране своя карточка. Виды появляются, только если оформлений больше одного. Просмотр показывает настоящий вид.",
    preview: "Показать этот HUD", stylesN: "{n} вида", oneLook: "Одно оформление",
    favoriteStyle: "Меню избранного", favoriteStyles: ["Колесо", "Циферблат", "Окно"],
    flightHud: "Полётный HUD", favoritesHud: "Меню избранного", threatHud: "Угроза", doorHud: "Двери", thresholdHud: "Ресурсы", dietHud: "Питание",
    pilot: "ПИЛОТ", ship: "КОРАБЛЬ", loc: "МЕСТО", connected: "НА СВЯЗИ", demo: "ДЕМО",
    footer: "НЕОФИЦИАЛЬНАЯ ПРОГРАММА · ЛОКАЛЬНАЯ ТЕЛЕМЕТРИЯ", maker: "Автор: GuguguBear",
    inGame: "В ИГРЕ", armistice: "ПЕРЕМИРИЕ", flight: "ПОЛЁТ",
    demoRoute: "Демо-маршрут", hudOn: "Открыть HUD", hudOff: "Закрыть HUD",
    speed: "Скорость", alt: "Высота", radar: "Радарная высота", heading: "Курс",
    fuel: "Водород", qtFuel: "Квант. топливо", shields: "Щиты", hull: "Корпус", health: "Здоровье", oxygen: "Кислород",
    navPanel: "НАВ / КВАНТ", shipPanel: "КОРАБЛЬ / ПИТАНИЕ", pilotPanel: "ПИЛОТ / ЗАДАНИЕ",
    annPanel: "ИНДИКАТОРЫ", logPanel: "ЖУРНАЛ", actionsPanel: "ДЕЙСТВИЯ", commsPanel: "ТЕРМИНАЛ СВЯЗИ",
    master: "Главный режим", quantum: "Квант", dest: "Цель", eta: "Прибытие",
    gear: "Шасси", vtol: "VTOL", lights: "Свет", doors: "Двери", lockedDoors: "Замок дверей",
    seat: "Место", contract: "Контракт", contractName: "Демо-маршрут · Crusader",
    hunger: "Голод", thirst: "Жажда",
    nominal: "НОРМА", off: "ВЫКЛ", on: "ВКЛ", idle: "ОЖИДАНИЕ", scm: "SCM",
    deployed: "ВЫПУЩЕНО", closed: "ЗАКРЫТО", lockedState: "ЗАПЕРТО",
    warning: "СЛАБО", flashing: "СЛАБО, МИГАЕТ",
    overlayLocked: "ЗАКРЕПЛЁН", threatRail: "ШИНА УГРОЗ", threatMajor: "КРИТИЧНО",
    lockedOn: "ЗАХВАТ", lockedDetail: "Захват радаром",
    dietTitle: "ПИТАНИЕ", dietWarn: "Предупреждение",
    arrive: "ПРИБЫТИЕ", arriveKind: "СТАНЦИЯ", arrivePlace: "Port Olisar",
    confirm: "Уходит только после вашего подтверждения", ask: "Как там щиты?", reply: "Все четыре стороны на месте, захвата сейчас нет.", send: "Отправить",
    actionNote: "Эти кнопки только показывают вид. В игру они ничего не отправляют.",
    settingsNote: "Здесь показан только интерфейс. Настоящие настройки находятся в скачанной программе SCT.",
    overlayFields: "Поля оверлея", autosave: "Изменения сохраняются сами",
    paused: "Маршрут на паузе", winDemo: "Это демо-окно нельзя свернуть или закрыть.",
    calloutItems: ["Шасси выпущено", "Квант готов", "Щиты низкие", "Прибытие Port Olisar"],
    aiLocal: "Локальная модель", aiCloud: "Облачная модель", checkUpdate: "Проверить обновления", updateReady: "В этом демо уже текущая версия.",
    anns: ["ПИТ", "ОРУЖ", "ТЯГА", "ЩИТ", "ОХЛ", "КВАНТ", "РАДАР", "БЛИЗ", "УДАР", "РАКЕТА"],
    actions: ["Шасси", "VTOL", "Двери", "Свет", "Квантовый привод", "Главный режим", "Сцепка", "Пинг"],
  },
};

const ANN_IDS = ["pwr", "wpn", "thr", "shld", "cool", "qdrv", "radr", "prox", "hit", "misl"] as const;
const FIELD_IDS = ["speed", "alt", "heading", "fuel", "qtFuel", "shields", "hull", "master"] as const;

let tick = 0;
let timer = 0;
let routeLive = true;
let overlayStyle = 0;
let favoriteStyle = 2;
let arrivalStyle = 0;
let boardStyle = 0;
let overlayFields = new Set<string>(FIELD_IDS);
let calloutsOn = new Set<number>([0, 1, 2, 3]);
let lastAction = "";
let chatSent = false;
let toast = "";

function esc(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function live() {
  const t = (routeLive ? tick : 0) / 8;
  return {
    speed: 486 + Math.sin(t) * 28,
    alt: 1240 + Math.sin(t / 1.7) * 70,
    radar: 1188 + Math.sin(t / 1.7) * 64,
    heading: (84 + tick * 0.35) % 360,
    h2: Math.max(0.42, 0.81 - (tick % 180) * 0.0014),
    qt: 0.93,
    shields: 0.76 + Math.sin(t / 2.4) * 0.04,
    hull: 0.97,
    health: 0.99,
    oxygen: 0.88,
    proxWarn: tick % 36 > 24,
    hitFlash: tick % 48 > 42,
  };
}

function pct(value: number) {
  return `${Math.round(value * 100)}%`;
}

function segs(value: number) {
  const on = Math.round(value * 16);
  return `<div class="seg">${Array.from({ length: 16 }, (_, i) => `<i class="${i < on ? "on" : ""}"></i>`).join("")}</div>`;
}

function gauge(label: string, value: string, ratio?: number) {
  return `<div class="gauge panel"><div class="label">${esc(label)}</div><div class="value" data-live="${esc(label)}">${esc(value)}</div>${ratio == null ? `<div class="rule"></div>` : segs(ratio)}</div>`;
}

function kv(label: string, value: string, liveKey = "") {
  return `<div class="kv"><span class="k">${esc(label)}</span><span class="v"${liveKey ? ` data-live="${esc(liveKey)}"` : ""}>${esc(value)}</span></div>`;
}

function panel(title: string, body: string) {
  return `<section class="panel"><div class="panel-h"><h2>${esc(title)}</h2></div><div class="panel-b">${body}</div></section>`;
}

function navFor(page: DemoPage) {
  if (page === "actions" || page === "favorites") return "actions";
  if (page === "comms") return "comms";
  if (page === "tablet") return "tablet";
  if (
    page === "settings" ||
    page === "alerts" ||
    page === "hud-settings" ||
    page === "voice-settings" ||
    page === "callouts" ||
    page === "ai-settings" ||
    page === "update-settings" ||
    page === "about"
  ) return "settings";
  return "dash";
}

function settingsTab(page: DemoPage) {
  if (page === "hud-settings" || page === "alerts") return "overlay";
  if (page === "callouts") return "callouts";
  if (page === "voice-settings") return "voice";
  if (page === "ai-settings") return "ai";
  if (page === "update-settings") return "update";
  if (page === "about") return "about";
  return "link";
}

function settingsPage(tab: "link" | "overlay" | "alerts" | "callouts" | "voice" | "ai" | "update" | "about"): DemoPage {
  if (tab === "overlay" || tab === "alerts") return "hud-settings";
  if (tab === "callouts") return "callouts";
  if (tab === "voice") return "voice-settings";
  if (tab === "ai") return "ai-settings";
  if (tab === "update") return "update-settings";
  if (tab === "about") return "about";
  return "settings";
}

function isGameScene(page: DemoPage) {
  return page === "overlay" || page === "threat" || page === "diet" || page === "arrival" || page === "board" || page === "door" || page === "threshold";
}

function lamps(t: DemoCopy, page: DemoPage) {
  const data = live();
  const states = [
    ["on", t.nominal],
    ["on", t.nominal],
    ["on", t.nominal],
    ["on", t.nominal],
    ["on", t.nominal],
    ["", t.off],
    [page === "threat" ? "bad" : "on", page === "threat" ? t.lockedOn : t.nominal],
    [data.proxWarn ? "warn" : "on", data.proxWarn ? t.warning : t.nominal],
    [data.hitFlash ? "warn" : "", data.hitFlash ? t.flashing : t.off],
    ["", t.off],
  ] as const;
  const caution = states.some((item) => item[0] === "warn");
  const critical = states.some((item) => item[0] === "bad");
  return `<div class="ann-rail ${critical ? "critical" : caution ? "caution" : ""}" data-ann-rail>${ANN_IDS.map((id, index) => {
    const [cls, text] = states[index];
    return `<div class="lamp ${cls}" data-lamp="${id}"><i class="pip"></i><div class="n">${esc(t.anns[index])}</div><div class="s">${esc(text)}</div></div>`;
  }).join("")}</div>`;
}

function hud(t: DemoCopy) {
  const data = live();
  const bars = [
    [t.fuel, data.h2],
    [t.qtFuel, data.qt],
    [t.shields, data.shields],
    [t.hull, data.hull],
    [t.health, data.health],
    [t.oxygen, data.oxygen],
  ] as const;
  return `<div class="hud">
    <div class="top"><div class="brand"><div class="title">SCT</div><div class="mode scm">${esc(t.scm)}</div></div><div class="meta">${esc(t.overlayLocked)} · ${esc(t.connected)}</div></div>
    <div class="flight">
      <div class="primary"><div class="k">${esc(t.speed)}</div><div class="v"><b data-live="hud-speed">${data.speed.toFixed(1)}</b><small>m/s</small></div></div>
      <div class="primary"><div class="k">${esc(t.alt)}</div><div class="v"><b data-live="hud-alt">${Math.round(data.alt)}</b><small>m</small></div></div>
      <div class="primary"><div class="k">${esc(t.radar)}</div><div class="v"><b data-live="hud-radar">${Math.round(data.radar)}</b><small>m</small></div></div>
      <div class="primary"><div class="k">${esc(t.heading)}</div><div class="v"><b data-live="hud-heading">${String(Math.round(data.heading)).padStart(3, "0")}</b><small>°</small></div></div>
    </div>
    <div class="bars">${[
      ["h2", t.fuel, data.h2],
      ["qt", t.qtFuel, data.qt],
      ["shields", t.shields, data.shields],
      ["hull", t.hull, data.hull],
      ["health", t.health, data.health],
      ["oxygen", t.oxygen, data.oxygen],
    ].map(([id, label, ratio]) => `<div class="bar"><div class="k">${esc(String(label))}</div><div class="track"><i data-bar="${id}"></i></div><div class="v" data-live="bar-${id}">${pct(Number(ratio))}</div></div>`).join("")}</div>
    <div class="chips">
      <div class="chip on"><span class="k">${esc(t.gear)}</span><span class="v">${esc(t.deployed)}</span></div>
      <div class="chip"><span class="k">${esc(t.vtol)}</span><span class="v">${esc(t.off)}</span></div>
      <div class="chip on"><span class="k">${esc(t.lights)}</span><span class="v">${esc(t.on)}</span></div>
    </div>
    <div class="path">RSI Aurora Mk I MR · Stanton / Crusader / Port Olisar</div>
  </div>`;
}

function gameScene(page: DemoPage, t: DemoCopy) {
  const alert = page === "threat"
    ? `<div class="threat-hull"><div class="stripes"></div><div class="sweep"></div><header class="head"><span class="beacon"></span><span class="rail-label">${esc(t.threatRail)}</span><span class="rule"></span><span class="level">${esc(t.threatMajor)}</span></header><article class="card"><div class="zh">${esc(t.lockedOn)}</div><div class="detail">${esc(t.lockedDetail)}</div></article></div>`
    : page === "diet"
      ? `<div class="diet-panel warn"><div class="scan"></div><div class="kicker">${esc(t.dietTitle)}</div><div class="level">${esc(t.dietWarn)}</div><div class="line">${esc(t.thirst)} 42%</div><div class="meta">${esc(t.dietWarn)}</div><div class="line">${esc(t.hunger)} 38%</div><div class="meta">${esc(t.dietWarn)}</div></div>`
      : page === "arrival"
        ? `<div class="arrival-panel"><div class="bar"></div><div class="kicker">${esc(t.arrive)} · ${esc(t.arriveKind)}</div><div class="place">${esc(t.arrivePlace)}</div><div class="path">Stanton / Crusader / Port Olisar</div></div>`
        : page === "board"
          ? `<div class="arrival-panel"><div class="bar"></div><div class="kicker">${esc(t.boardStyle)}</div><div class="place">RSI Aurora Mk I MR</div><div class="path">Stanton / Crusader / Port Olisar</div></div>`
          : page === "door"
            ? `<div class="diet-panel warn"><div class="scan"></div><div class="kicker">${esc(t.doorHud)}</div><div class="level">${esc(t.doors)}</div><div class="line">${esc(t.lockedDoors)} · ${esc(t.lockedState)}</div></div>`
            : page === "threshold"
              ? `<div class="diet-panel warn"><div class="scan"></div><div class="kicker">${esc(t.thresholdHud)}</div><div class="level">${esc(t.fuel)}</div><div class="line">${esc(t.fuel)} 18%</div></div>`
              : "";
  return `<div class="game-scene">
    <div class="game-sky" aria-hidden="true"><i></i><i></i><i></i><b></b></div>
    ${hud(t)}
    ${alert}
    <button class="btn game-back" type="button" data-demo-page="dashboard">${esc(t.hudOff)}</button>
  </div>`;
}

function dash(t: DemoCopy) {
  const data = live();
  return `<div class="dash">
    <div class="cmd">
      <button class="btn ${routeLive ? "primary" : ""}" type="button" data-demo-route>${esc(routeLive ? t.demoRoute : t.paused)}</button>
      <button class="btn" type="button" data-demo-page="overlay">${esc(t.hudOn)}</button>
      <span class="meta">RSI Aurora Mk I MR</span>
    </div>
    <div class="grid cols-4">
      ${gauge(t.speed, `${data.speed.toFixed(1)} m/s`)}
      ${gauge(t.alt, `${Math.round(data.alt)} m`)}
      ${gauge(t.heading, `${String(Math.round(data.heading)).padStart(3, "0")}°`)}
      ${gauge(t.fuel, pct(data.h2), data.h2)}
      ${gauge(t.qtFuel, pct(data.qt), data.qt)}
      ${gauge(t.shields, pct(data.shields), data.shields)}
      ${gauge(t.hull, pct(data.hull), data.hull)}
      ${gauge(t.health, pct(data.health), data.health)}
    </div>
    <div class="sys">
      ${panel(t.navPanel, `${kv(t.master, t.scm)}${kv(t.quantum, t.idle)}${kv(t.dest, "Port Olisar")}${kv(t.eta, "—")}${kv(t.radar, `${Math.round(data.radar)} m`, "radar")}${kv(t.gear, t.deployed)}${kv(t.vtol, t.off)}`)}
      ${panel(t.shipPanel, `${kv(t.lights, t.on)}${kv(t.doors, t.closed)}${kv(t.lockedDoors, t.lockedState)}${kv(t.shields, pct(data.shields), "panel-shields")}${kv(t.fuel, pct(data.h2), "panel-fuel")}`)}
      ${panel(t.pilotPanel, `${kv(t.oxygen, pct(data.oxygen))}${kv(t.hunger, "64%")}${kv(t.thirst, "71%")}${kv(t.seat, `${t.pilot} / ${t.flight}`)}<div class="kv"><span class="k">${esc(t.contract)}</span><span class="v">${esc(t.contractName)}</span></div>`)}
    </div>
    ${panel(t.annPanel, lamps(t, "dashboard"))}
    ${panel(t.logPanel, `${kv("12:04:18", t.arrivePlace)}${kv("12:03:02", "Crusader")}${kv("12:01:44", t.demoRoute)}`)}
  </div>`;
}

function body(page: DemoPage, t: DemoCopy) {
  if (isGameScene(page)) return gameScene(page, t);
  if (page === "actions") {
    return panel(t.actionsPanel, `<p class="muted">${esc(lastAction || t.actionNote)}</p><div class="actions">${t.actions.map((name) => `<button class="btn action-key ${lastAction === name ? "primary" : ""}" type="button" data-demo-action="${esc(name)}">${esc(name)}</button>`).join("")}</div>`);
  }
  if (page === "favorites") {
    const groups = [
      [t.favoritesHud, t.actions.slice(0, 4)],
      [t.nav.dash, t.actions.slice(4, 8)],
    ] as const;
    return `<div class="fav-board">${groups.map(([title, names]) => `<section><h3>${esc(title)}</h3><div class="actions">${names.map((name) => `<button class="btn action-key" type="button" data-demo-action="${esc(name)}">${esc(name)}</button>`).join("")}</div></section>`).join("")}<p class="muted">${esc(t.actionNote)}</p></div>`;
  }
  if (page === "comms") {
    return `<div class="chat panel"><div class="panel-h"><h2>${esc(t.commsPanel)}</h2></div><div class="panel-b"><div class="msg user">${esc(t.ask)}</div>${chatSent ? `<div class="msg">${esc(t.reply)}</div>` : ""}<p class="muted">${esc(t.confirm)}</p><div class="composer"><input data-demo-chat value="${esc(t.ask)}" /><button class="btn primary" type="button" data-demo-send>${esc(t.send)}</button></div></div></div>`;
  }
  if (page === "tablet") {
    return `<div class="settings-pane">${panel(t.nav.tablet, `<p class="muted">${esc(t.settingsNote)}</p>${kv("LAN", "192.168.1.20")}${kv("PIN", "••••••")}`)}</div>`;
  }
  if (page === "settings" || page === "alerts" || page === "hud-settings" || page === "voice-settings" || page === "callouts" || page === "ai-settings" || page === "update-settings" || page === "about") {
    const tab = settingsTab(page);
    const tabs = (["link", "overlay", "callouts", "voice", "ai", "update", "about"] as const).map((id) => {
      return `<button class="settings-nav-btn ${tab === id ? "on" : ""}" type="button" data-demo-page="${settingsPage(id)}"><b>${esc(t.tabs[id])}</b><small>${esc(t.tabLead[id])}</small></button>`;
    }).join("");
    const styles = (kind: string, names: readonly string[], selected: number) =>
      `<div class="choice-grid">${names.map((name, index) => `<button class="choice ${index === selected ? "on" : ""}" type="button" data-demo-style="${kind}" data-style-index="${index}">${esc(name)}</button>`).join("")}</div>`;
    const hudCard = (title: string, badge: string, body: string) =>
      `<section class="panel hud-demo-card"><div class="panel-h"><h2>${esc(title)}</h2><small>${esc(badge)}</small></div><div class="panel-b">${body}</div></section>`;
    const fieldLabels = [t.speed, t.alt, t.heading, t.fuel, t.qtFuel, t.shields, t.hull, t.master];
    const pane = tab === "overlay"
      ? `<p class="muted">${esc(t.hudGuide)}</p>${hudCard(t.flightHud, t.stylesN.replace("{n}", "4"), `<button class="btn" type="button" data-demo-page="overlay">${esc(t.preview)}</button>${styles("overlay", t.overlayStyles, overlayStyle)}<div class="field-grid">${FIELD_IDS.map((id, index) => `<label class="check"><input type="checkbox" data-demo-field="${id}" ${overlayFields.has(id) ? "checked" : ""} />${esc(fieldLabels[index])}</label>`).join("")}</div>`)}${hudCard(t.favoritesHud, t.stylesN.replace("{n}", "3"), `<button class="btn" type="button" data-demo-page="favorites">${esc(t.preview)}</button>${styles("favorite", t.favoriteStyles, favoriteStyle)}`)}${hudCard(t.arrive, t.stylesN.replace("{n}", "4"), `<button class="btn" type="button" data-demo-page="arrival">${esc(t.preview)}</button>${styles("arrival", t.alertStyles, arrivalStyle)}`)}${hudCard(t.threatHud, t.stylesN.replace("{n}", "2"), `<button class="btn" type="button" data-demo-page="threat">${esc(t.preview)}</button>`)}${hudCard(t.boardStyle, t.stylesN.replace("{n}", "4"), `<button class="btn" type="button" data-demo-page="board">${esc(t.preview)}</button>${styles("board", t.alertStyles, boardStyle)}`)}${hudCard(t.doorHud, t.oneLook, `<button class="btn" type="button" data-demo-page="door">${esc(t.preview)}</button><p class="muted">${esc(t.oneLook)}</p>`)}${hudCard(t.thresholdHud, t.oneLook, `<button class="btn" type="button" data-demo-page="threshold">${esc(t.preview)}</button><p class="muted">${esc(t.oneLook)}</p>`)}${hudCard(t.dietHud, t.oneLook, `<button class="btn" type="button" data-demo-page="diet">${esc(t.preview)}</button>`)}`
        : tab === "callouts"
          ? panel(t.tabs.callouts, `<div class="field-grid">${t.calloutItems.map((name, index) => `<label class="check"><input type="checkbox" data-demo-callout="${index}" ${calloutsOn.has(index) ? "checked" : ""} />${esc(name)}</label>`).join("")}</div>`)
          : tab === "voice"
            ? panel(t.tabs.voice, `${kv(t.arrive, t.on)}${kv(t.lockedOn, t.on)}${kv(t.dietTitle, t.on)}`)
            : tab === "ai"
              ? panel(t.tabs.ai, `${kv(t.aiLocal, t.on)}${kv(t.aiCloud, t.off)}<p class="muted">${esc(t.confirm)}</p>`)
              : tab === "update"
                ? panel(t.tabs.update, `${kv(t.tabs.update, "0.1.26")}<p class="muted">${esc(toast || t.updateReady)}</p><button class="btn" type="button" data-demo-update>${esc(t.checkUpdate)}</button>`)
                : tab === "about"
                  ? panel(t.tabs.about, `<p>${esc(t.maker)}</p><p class="muted">${esc(t.settingsNote)}</p>`)
                  : panel(t.tabs.link, `${kv("Game Telemetry", t.connected)}${kv(t.theme, t.themes.bridge)}<p class="muted">${esc(t.autosave)}</p>`);
    return `<div class="settings-layout"><aside class="settings-nav">${tabs}<span class="muted">${esc(t.autosave)}</span></aside><div class="settings-scroll"><header class="settings-head"><h2>${esc(t.tabs[tab])}</h2><p>${esc(t.tabLead[tab])}</p></header>${pane}<p class="muted">${esc(toast || t.settingsNote)}</p></div></div>`;
  }
  return dash(t);
}

export function demoHtml(lang: Lang, theme: DemoTheme, page: DemoPage) {
  const t = COPY[lang];
  const active = navFor(page);
  const game = isGameScene(page);
  return `<div class="sct-demo ${game ? "game-mode" : ""}" data-theme="${theme}" data-page="${page}">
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
          <select data-demo-lang aria-label="${esc(t.language)}">${LANGS.map((item) => `<option value="${item.id}" ${item.id === lang ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select>
          <select data-demo-theme aria-label="${esc(t.theme)}">${DEMO_THEMES.map((id) => `<option value="${id}" ${id === theme ? "selected" : ""}>${esc(t.themes[id])}</option>`).join("")}</select>
        </div>
        <div class="demo-status">${esc(routeLive ? t.demo : t.paused)} · ${esc(t.connected)}</div>
        <div class="win-controls"><button type="button" data-demo-win>─</button><button type="button" data-demo-win>□</button><button type="button" data-demo-win>×</button></div>
      </div>
      ${toast ? `<div class="demo-toast">${esc(toast)}</div>` : ""}
      <div class="demo-rail">
        ${(["dash", "actions", "comms", "tablet", "settings"] as const).map((id, index) => `<button type="button" data-demo-page="${id === "dash" ? "dashboard" : id}" class="${active === id ? "active" : ""}"><span>0${index + 1}</span>${esc(t.nav[id])}</button>`).join("")}
        <div class="rail-meta">${esc(t.inGame)} · ${esc(t.armistice)} · ${esc(t.flight)}</div>
      </div>
      <div class="demo-main">${body(page, t)}</div>
      <div class="demo-foot"><span>${esc(t.footer)} · ${esc(t.maker)}</span><span>${esc(t.pilot)} / ${esc(t.flight)}</span></div>
    </div>
  </div>`;
}

function paintBars(root: HTMLElement) {
  const data = live();
  const ratios: Record<string, number> = {
    h2: data.h2,
    qt: data.qt,
    shields: data.shields,
    hull: data.hull,
    health: data.health,
    oxygen: data.oxygen,
  };
  root.querySelectorAll<HTMLElement>("[data-bar]").forEach((node) => {
    const ratio = ratios[node.dataset.bar ?? ""] ?? data.h2;
    node.style.width = pct(ratio);
    const value = node.closest(".bar")?.querySelector(".v");
    if (value) value.textContent = pct(ratio);
  });
}

function paintLive(root: HTMLElement, lang: Lang, page: DemoPage) {
  const t = COPY[lang];
  const data = live();
  const set = (key: string, value: string) => {
    root.querySelectorAll(`[data-live="${key}"]`).forEach((node) => {
      node.textContent = value;
    });
  };
  set(t.speed, `${data.speed.toFixed(1)} m/s`);
  set(t.alt, `${Math.round(data.alt)} m`);
  set(t.heading, `${String(Math.round(data.heading)).padStart(3, "0")}°`);
  set(t.fuel, pct(data.h2));
  set(t.shields, pct(data.shields));
  set("radar", `${Math.round(data.radar)} m`);
  set("panel-shields", pct(data.shields));
  set("panel-fuel", pct(data.h2));
  set("hud-speed", data.speed.toFixed(1));
  set("hud-alt", String(Math.round(data.alt)));
  set("hud-radar", String(Math.round(data.radar)));
  set("hud-heading", String(Math.round(data.heading)).padStart(3, "0"));
  root.querySelectorAll(".seg").forEach((seg, index) => {
    const ratios = [data.h2, data.qt, data.shields, data.hull, data.health];
    const ratio = ratios[index] ?? data.h2;
    const on = Math.round(ratio * 16);
    seg.querySelectorAll("i").forEach((bit, bitIndex) => bit.classList.toggle("on", bitIndex < on));
  });
  const rail = root.querySelector("[data-ann-rail]");
  if (rail) {
    const next = lamps(t, page);
    const wrap = document.createElement("div");
    wrap.innerHTML = next;
    const fresh = wrap.firstElementChild;
    if (fresh) rail.replaceWith(fresh);
  }
  paintBars(root);
}

function paintSiteLive() {
  const data = live();
  const set = (key: string, value: string) => {
    document.querySelectorAll(`[data-site-live="${key}"]`).forEach((node) => {
      node.textContent = value;
    });
  };
  set("speed", data.speed.toFixed(1));
  set("alt", String(Math.round(data.alt)));
  set("heading", String(Math.round(data.heading)).padStart(3, "0"));
  set("shields", pct(data.shields));
  set("fuel", pct(data.h2));
}

export function heroHudHtml(lang: Lang) {
  const t = COPY[lang];
  const data = live();
  return `<div class="hero-hud" data-hero-hud>
    <div class="hero-hud-top"><span>SCT</span><b>${esc(t.scm)}</b><small>${esc(routeLive ? t.demo : t.paused)}</small></div>
    <div class="hero-scope" aria-hidden="true">
      <div class="scope-ring"></div>
      <div class="scope-ring-2"></div>
      <div class="scope-sweep"></div>
      <div class="scope-core"><b data-site-live="heading">${String(Math.round(data.heading)).padStart(3, "0")}</b><small>HDG</small></div>
    </div>
    <div class="hero-hud-grid">
      <div><span>${esc(t.speed)}</span><div class="readout"><b data-site-live="speed">${data.speed.toFixed(1)}</b><small>m/s</small></div></div>
      <div><span>${esc(t.alt)}</span><div class="readout"><b data-site-live="alt">${Math.round(data.alt)}</b><small>m</small></div></div>
      <div><span>${esc(t.heading)}</span><div class="readout"><b data-site-live="heading">${String(Math.round(data.heading)).padStart(3, "0")}</b><small>°</small></div></div>
      <div><span>${esc(t.shields)}</span><div class="readout"><b data-site-live="shields">${pct(data.shields)}</b></div></div>
    </div>
    <div class="hero-hud-bars">
      <i style="width:${pct(data.h2)}" data-site-bar="fuel"></i>
      <i style="width:${pct(data.shields)}" data-site-bar="shields"></i>
    </div>
    <p>RSI Aurora Mk I MR · Port Olisar</p>
  </div>`;
}

export function bindDemo(handlers: {
  onPage: (page: DemoPage) => void;
  onTheme: (theme: DemoTheme) => void;
  onLang: (lang: Lang) => void;
  onLocal: () => void;
}) {
  document.querySelectorAll<HTMLButtonElement>("[data-demo-page]").forEach((button) => {
    button.addEventListener("click", () => {
      toast = "";
      handlers.onPage((button.dataset.demoPage as DemoPage) || "dashboard");
    });
  });
  document.querySelectorAll("[data-demo-theme]").forEach((node) => {
    node.addEventListener("change", (event) => {
      const next = (event.target as { value?: string }).value ?? "";
      handlers.onTheme(DEMO_THEMES.includes(next as DemoTheme) ? (next as DemoTheme) : "bridge");
    });
  });
  document.querySelectorAll("[data-demo-lang]").forEach((node) => {
    node.addEventListener("change", (event) => {
      handlers.onLang(((event.target as { value?: string }).value ?? "zh-CN") as Lang);
    });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-demo-action]").forEach((button) => {
    button.addEventListener("click", () => {
      lastAction = button.dataset.demoAction ?? "";
      handlers.onLocal();
    });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-demo-style]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.styleIndex ?? "0");
      if (button.dataset.demoStyle === "arrival") arrivalStyle = index;
      else if (button.dataset.demoStyle === "board") boardStyle = index;
      else if (button.dataset.demoStyle === "favorite") favoriteStyle = index;
      else overlayStyle = index;
      handlers.onLocal();
    });
  });
  document.querySelectorAll<HTMLInputElement>("[data-demo-field]").forEach((input) => {
    input.addEventListener("change", () => {
      const id = input.dataset.demoField ?? "";
      if (input.checked) overlayFields.add(id);
      else overlayFields.delete(id);
      handlers.onLocal();
    });
  });
  document.querySelectorAll<HTMLInputElement>("[data-demo-callout]").forEach((input) => {
    input.addEventListener("change", () => {
      const index = Number(input.dataset.demoCallout ?? "0");
      if (input.checked) calloutsOn.add(index);
      else calloutsOn.delete(index);
      handlers.onLocal();
    });
  });
  document.querySelector("[data-demo-route]")?.addEventListener("click", () => {
    routeLive = !routeLive;
    handlers.onLocal();
  });
  document.querySelector("[data-demo-send]")?.addEventListener("click", () => {
    chatSent = true;
    handlers.onLocal();
  });
  document.querySelector("[data-demo-chat]")?.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Enter") {
      chatSent = true;
      handlers.onLocal();
    }
  });
  document.querySelector("[data-demo-update]")?.addEventListener("click", () => {
    const langNode = document.querySelector("[data-demo-lang]") as HTMLSelectElement | null;
    const lang = (langNode?.value as Lang) || "zh-CN";
    toast = COPY[lang].updateReady;
    handlers.onLocal();
  });
  document.querySelectorAll("[data-demo-win]").forEach((button) => {
    button.addEventListener("click", () => {
      const langNode = document.querySelector("[data-demo-lang]") as HTMLSelectElement | null;
      const lang = (langNode?.value as Lang) || "zh-CN";
      toast = COPY[lang].winDemo;
      handlers.onLocal();
    });
  });
}

export function stopDemo() {
  if (timer) window.clearInterval(timer);
  timer = 0;
}

export function mountTape() {
  stopDemo();
  paintSiteLive();
  timer = window.setInterval(() => {
    if (routeLive) tick += 1;
    paintSiteLive();
  }, 280);
}

export function mountDemo(lang: Lang, page: DemoPage) {
  stopDemo();
  document.querySelectorAll<HTMLElement>(".sct-demo").forEach((root) => {
    paintLive(root, lang, (root.dataset.page as DemoPage) || page);
    paintBars(root);
  });
  paintSiteLive();
  timer = window.setInterval(() => {
    if (routeLive) tick += 1;
    document.querySelectorAll<HTMLElement>(".sct-demo").forEach((root) => {
      paintLive(root, lang, (root.dataset.page as DemoPage) || page);
    });
    paintSiteLive();
    const fuel = document.querySelector<HTMLElement>("[data-site-bar='fuel']");
    const shields = document.querySelector<HTMLElement>("[data-site-bar='shields']");
    const data = live();
    if (fuel) fuel.style.width = pct(data.h2);
    if (shields) shields.style.width = pct(data.shields);
  }, 280);
}

