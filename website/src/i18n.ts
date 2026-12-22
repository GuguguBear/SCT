import { ru } from "./i18n-ru";

export type Lang = "en" | "de" | "ko" | "ja" | "ru" | "zh-CN" | "zh-TW";

export const LANGS: { id: Lang; name: string }[] = [
  { id: "zh-CN", name: "简体中文" },
  { id: "zh-TW", name: "繁體中文" },
  { id: "en", name: "English" },
  { id: "de", name: "Deutsch" },
  { id: "ko", name: "한국어" },
  { id: "ja", name: "日本語" },
  { id: "ru", name: "Русский" },
];

export type Copy = {
  title: string;
  description: string;
  navFeatures: string;
  navShots: string;
  navSetup: string;
  navGuide: string;
  navAbout: string;
  navDownload: string;
  langLabel: string;
  kicker: string;
  heroTitle: string;
  heroLead: string;
  heroReel: string;
  enterBridge: string;
  heroHud: string;
  openFeature: string;
  tapeLive: string;
  download: string;
  github: string;
  releases: string;
  alphaBadge: string;
  alphaTitle: string;
  alphaBody: string;
  versionLabel: string;
  featuresTitle: string;
  featuresLead: string;
  features: { title: string; body: string }[];
  shotsTitle: string;
  shotsLead: string;
  shots: { id: string; title: string; body: string }[];
  setupTitle: string;
  setupLead: string;
  setup: string[];
  limitsTitle: string;
  limits: string[];
  downloadTitle: string;
  downloadLead: string;
  windows: string;
  apk: string;
  apkSoon: string;
  apkBody: string;
  source: string;
  updateChannel: string;
  communityTitle: string;
  communityLead: string;
  maker: string;
  qq: string;
  discord: string;
  legalTitle: string;
  legal: string[];
  footer: string;
  seoTitle: string;
  skipNav: string;
  menu: string;
  trustTitle: string;
  trust: { title: string; body: string }[];
  versionPending: string;
};

const zhCN: Copy = {
  title: "SCT · StarCitizenTools",
  description: "面向《Star Citizen》的非官方伴随程序：实时遥测、覆盖层、分级告警，以及由玩家确认后触发的舰船动作。",
  navFeatures: "功能",
  navShots: "界面",
  navSetup: "开始使用",
  navGuide: "使用说明",
  navAbout: "关于",
  navDownload: "下载",
  langLabel: "语言",
  kicker: "非官方工具",
  heroTitle: "把舰桥仪表带到你眼前",
  heroLead: "SCT 读取 RSI 向第三方开放的本机遥测，显示飞行、舰船与任务状态，并提供覆盖层、分级告警、语音播报和局域网平板控制。任何舰船动作都只在你点击或确认后发出。",
  heroReel: "即将提供。",
  enterBridge: "进入舰桥示范",
  heroHud: "实时仪表",
  openFeature: "打开示范",
  tapeLive: "示范航线",
  download: "下载 Windows 版",
  github: "GitHub 仓库",
  releases: "更新通道",
  alphaBadge: "ALPHA · 抢先体验",
  alphaTitle: "程序仍在 Alpha 阶段",
  alphaBody: "SCT 目前属于抢先体验。后续会继续加入更多功能，并随官方 SDK / Telemetry API 的更新同步调整。界面、告警和动作列表都可能随游戏版本变化。",
  versionLabel: "当前版本",
  featuresTitle: "为飞行中的判断而做",
  featuresLead: "信息留在你自己的电脑上。显示可以自动刷新，操作必须由你主动完成。",
  features: [
    { title: "实时仪表", body: "速度、高度、航向、燃料、护盾、船体、生命与任务进度集中显示。" },
    { title: "游戏覆盖层", body: "可开关的 HUD 悬浮层，可换面板、紧凑、全息或飞行横条，位置、透明度和字段都能改。" },
    { title: "分级告警", body: "燃料、护盾、船体、氧气和饮食可按阈值提示。抵达和登船提醒可换成中央面板、全息字、上沿横幅或左侧读出。" },
    { title: "官方允许动作", body: "只触发游戏当前列出、且官方接口允许的动作。可点击，也可长按。" },
    { title: "通讯助手", body: "可接本地或自备云端模型。AI 只能提议，不能自行执行动作。" },
    { title: "平板舰桥", body: "同一局域网配对后，平板或手机可查看遥测并发送你触发的动作。Android APK 即将到来。" },
    { title: "飞行记录", body: "连接后记录地点、量子、着陆和合同变化，并可导出摘要。" },
    { title: "登机与舱门", body: "进入舰船、舱门开关或解锁时给出提示。登船提醒有四种显示效果。" },
    { title: "关于", body: "设置里可以查看制作信息，以及同一社区的相关站点。" },
  ],
  shotsTitle: "界面示范",
  shotsLead: "这里按正在运行的 SCT 来示范。可以切换主题、点开各个页面和设置分类，款式与显示项也能试。它不会连接游戏，也不会发送动作。",
  shots: [
    { id: "dashboard", title: "仪表台", body: "飞行、舰船、飞行员与任务状态。" },
    { id: "overlay", title: "飞行 HUD", body: "游戏内覆盖层，显示关键仪表。" },
    { id: "actions", title: "舰船动作", body: "仅显示当前官方允许的动作。" },
    { id: "threat", title: "威胁告警", body: "锁定、犯罪等级等战斗提示。" },
    { id: "diet", title: "饮食告警", body: "口渴与饥饿按阈值分级提示。" },
    { id: "arrival", title: "抵达提示", body: "进入空间站、城市或地点时播报。显示效果在 HUD 页里这块提醒自己的卡片上更换。" },
    { id: "alerts", title: "告警设置", body: "抵达、威胁、登船、舱门和饮食都在 HUD 页按卡片分开。有款式的才能换样子。" },
    { id: "hud-settings", title: "HUD 布局", body: "每一块界面单独一张卡片。飞行仪表、最爱菜单、抵达和登船可以换款式，舱门和饮食只有一种样子。" },
    { id: "comms", title: "通讯助手", body: "询问状态，动作仍需你确认。" },
    { id: "voice-settings", title: "语音设置", body: "声音、混合和舰载音效按组分列，滑条右侧显示当前数值。" },
    { id: "settings", title: "系统设置", body: "左侧分类进入连接、HUD 和语音。语言和主题在标题栏切换。" },
    { id: "about", title: "关于", body: "制作信息，以及相关社区站点。" },
  ],
  setupTitle: "开始使用",
  setupLead: "覆盖层更适合无边框或窗口模式。独占全屏可能会挡住悬浮层。",
  setup: [
    "在游戏中打开 Options > Comms, FOIP, VR & Head Tracking。",
    "将 Game Telemetry 设为 Yes。若要触发动作，再将 Game Telemetry Actions 设为 Yes。",
    "把 Game Telemetry Passphrase 填入 SCT，然后连接游戏。",
    "首次启动时，SCT 会按系统语言选择界面语言，之后可在设置中更改。",
    "若要用手机或平板，先在 SCT 顶部的平板页打开局域网控制。现在可用浏览器打开该页显示的地址并输入配对码。Android APK 即将到来。",
  ],
  limitsTitle: "能力边界",
  limits: [
    "不能提供官方接口没有给出的信息，例如附近玩家名单或未开放的战斗控制。",
    "不修改游戏文件，不读取未授权数据，不自动化游玩。",
    "遥测默认只留在本机。局域网控制和云端摘要都需要你主动打开。",
  ],
  downloadTitle: "下载与源代码",
  downloadLead: "桌面端支持自动更新。安装包与更新清单位于公开的 GitHub 更新通道。手机和平板用的 Android APK 即将到来。",
  windows: "Windows 安装包",
  apk: "Android APK",
  apkSoon: "即将到来",
  apkBody: "APK 会支持手机和平板。装好后与电脑连同一局域网，打开舰桥并输入配对码，即可查看遥测并发送你确认过的动作。公开下载即将到来。在此之前，也可以先用手机或平板的浏览器打开电脑显示的地址。",
  source: "源代码仓库",
  updateChannel: "公开更新通道",
  communityTitle: "制作与反馈",
  communityLead: "欢迎提出需求、功能建议和其他意见。请不要在公开页面粘贴遥测口令、API 密钥或配对码。",
  maker: "GuguguBear",
  qq: "QQ群 1137174074",
  discord: "Discord",
  legalTitle: "项目声明",
  legal: [
    "SCT 是非官方、独立的第三方工具，与 Roberts Space Industries、Cloud Imperium Games 没有隶属、授权或支持关系。",
    "本项目免费、非商业、开源，并遵循现行开发者条款与 RSI 服务条款中关于第三方工具的要求。",
    "Star Citizen、Roberts Space Industries、Cloud Imperium Games 及相关名称归其权利人所有。",
  ],
  footer: "SCT · StarCitizenTools · Alpha 抢先体验",
  seoTitle: "SCT · Star Citizen 非官方遥测与舰桥工具",
  skipNav: "跳到主要内容",
  menu: "菜单",
  trustTitle: "使用前可以确认的几点",
  trust: [
    { title: "遥测留在本机", body: "默认只读取你电脑上的官方遥测，不上传飞行数据。" },
    { title: "动作由你确认", body: "舰船动作必须点击、长按或确认后才会发出。" },
    { title: "安装包可核验", body: "Windows 安装包走公开更新通道，并带签名校验。" },
    { title: "免费且开源", body: "程序、文档和更新都不收费，也不接入广告。" },
  ],
  versionPending: "正在读取",
};

const zhTW: Copy = {
  ...zhCN,
  description: "面向《Star Citizen》的非官方伴隨程式：即時遙測、覆蓋層、分級告警，以及由玩家確認後觸發的艦船動作。",
  navFeatures: "功能",
  navShots: "介面",
  navSetup: "開始使用",
  navGuide: "使用說明",
  navAbout: "關於",
  navDownload: "下載",
  langLabel: "語言",
  heroTitle: "把艦橋儀表帶到你眼前",
  heroLead: "SCT 讀取 RSI 向第三方開放的本機遙測，顯示飛行、艦船與任務狀態，並提供覆蓋層、分級告警、語音播報和區域網路平板控制。任何艦船動作都只在你點擊或確認後發出。",
  heroReel: "即將提供。",
  enterBridge: "進入艦橋示範",
  heroHud: "即時儀表",
  openFeature: "打開示範",
  tapeLive: "示範航線",
  download: "下載 Windows 版",
  github: "GitHub 倉庫",
  releases: "更新通道",
  alphaBadge: "ALPHA · 搶先體驗",
  alphaTitle: "程式仍在 Alpha 階段",
  alphaBody: "SCT 目前屬於搶先體驗。後續會繼續加入更多功能，並隨官方 SDK / Telemetry API 的更新同步調整。介面、告警和動作列表都可能隨遊戲版本變化。",
  versionLabel: "目前版本",
  featuresTitle: "為飛行中的判斷而做",
  featuresLead: "資訊留在你自己的電腦上。顯示可以自動重新整理，操作必須由你主動完成。",
  features: [
    { title: "即時儀表", body: "速度、高度、航向、燃料、護盾、船體、生命與任務進度集中顯示。" },
    { title: "遊戲覆蓋層", body: "可開關的 HUD 懸浮層，可換面板、緊湊、全息或飛行橫條，位置、透明度和欄位都能改。" },
    { title: "分級告警", body: "燃料、護盾、船體、氧氣和飲食可按閾值提示。抵達和登機提醒可換成中央面板、全息字、上緣橫幅或左側讀出。" },
    { title: "官方允許動作", body: "只觸發遊戲目前列出、且官方介面允許的動作。可點擊，也可長按。" },
    { title: "通訊助手", body: "可接本地或自備雲端模型。AI 只能提議，不能自行執行動作。" },
    { title: "平板艦橋", body: "同一區域網路配對後，平板或手機可查看遙測並發送你觸發的動作。Android APK 即將推出。" },
    { title: "飛行紀錄", body: "連線後記錄地點、量子、著陸和合約變化，並可匯出摘要。" },
    { title: "登機與艙門", body: "進入艦船、艙門開關或解鎖時給出提示。登機提醒有四種顯示效果。" },
    { title: "關於", body: "設定裡可以查看製作資訊，以及同一社群的相關站點。" },
  ],
  shotsTitle: "介面示範",
  shotsLead: "這裡按正在執行的 SCT 來示範。可以切換主題、點開各個頁面和設定分類，款式與顯示項也能試。它不會連接遊戲，也不會發送動作。",
  shots: [
    { id: "dashboard", title: "儀表台", body: "飛行、艦船、飛行員與任務狀態。" },
    { id: "overlay", title: "飛行 HUD", body: "遊戲內覆蓋層，顯示關鍵儀表。" },
    { id: "actions", title: "艦船動作", body: "僅顯示目前官方允許的動作。" },
    { id: "threat", title: "威脅告警", body: "鎖定、犯罪等級等戰鬥提示。" },
    { id: "diet", title: "飲食告警", body: "口渴與飢餓按閾值分級提示。" },
    { id: "arrival", title: "抵達提示", body: "進入空間站、城市或地點時播報。顯示效果在 HUD 頁裡這塊提醒自己的卡片上更換。" },
    { id: "alerts", title: "告警設定", body: "抵達、威脅、登機、艙門和飲食都在 HUD 頁按卡片分開。有款式的才能換樣子。" },
    { id: "hud-settings", title: "HUD 佈局", body: "每一塊介面單獨一張卡片。飛行儀表、最愛選單、抵達和登機可以換款式，艙門和飲食只有一種樣子。" },
    { id: "comms", title: "通訊助手", body: "詢問狀態，動作仍需你確認。" },
    { id: "voice-settings", title: "語音設定", body: "聲音、混合和艦載音效按組排列，滑桿右側顯示目前數值。" },
    { id: "settings", title: "系統設定", body: "左側分類進入連線、HUD 和語音。語言和主題在標題列切換。" },
    { id: "about", title: "關於", body: "製作資訊，以及相關社群站點。" },
  ],
  setupTitle: "開始使用",
  setupLead: "覆蓋層更適合無邊框或視窗模式。獨佔全螢幕可能會擋住懸浮層。",
  setup: [
    "在遊戲中打開 Options > Comms, FOIP, VR & Head Tracking。",
    "將 Game Telemetry 設為 Yes。若要觸發動作，再將 Game Telemetry Actions 設為 Yes。",
    "把 Game Telemetry Passphrase 填入 SCT，然後連接遊戲。",
    "首次啟動時，SCT 會按系統語言選擇介面語言，之後可在設定中更改。",
    "若要用手機或平板，先在 SCT 頂部的平板頁打開區域網路控制。現在可用瀏覽器打開該頁顯示的位址並輸入配對碼。Android APK 即將推出。",
  ],
  limitsTitle: "能力邊界",
  limits: [
    "不能提供官方介面沒有給出的資訊，例如附近玩家名單或未開放的戰鬥控制。",
    "不修改遊戲檔案，不讀取未授權資料，不自動化遊玩。",
    "遙測預設只留在本機。區域網路控制和雲端摘要都需要你主動打開。",
  ],
  downloadTitle: "下載與原始碼",
  downloadLead: "桌面端支援自動更新。安裝包與更新清單位於公開的 GitHub 更新通道。手機和平板用的 Android APK 即將推出。",
  windows: "Windows 安裝包",
  apk: "Android APK",
  apkSoon: "即將推出",
  apkBody: "APK 會支援手機和平板。安裝後與電腦連同一個區域網路，打開艦橋並輸入配對碼，就能查看遙測並發送你確認過的動作。公開下載即將推出。在這之前，也可以先用手機或平板的瀏覽器打開電腦顯示的位址。",
  source: "原始碼倉庫",
  updateChannel: "公開更新通道",
  communityTitle: "製作與回饋",
  communityLead: "歡迎提出需求、功能建議和其他意見。請不要在公開頁面貼上遙測口令、API 金鑰或配對碼。",
  maker: "GuguguBear",
  qq: "QQ群 1137174074",
  legalTitle: "專案聲明",
  legal: [
    "SCT 是非官方、獨立的第三方工具，與 Roberts Space Industries、Cloud Imperium Games 沒有隸屬、授權或支援關係。",
    "本專案免費、非商業、開源，並遵循現行開發者條款與 RSI 服務條款中關於第三方工具的要求。",
    "Star Citizen、Roberts Space Industries、Cloud Imperium Games 及相關名稱歸其權利人所有。",
  ],
  footer: "SCT · StarCitizenTools · Alpha 搶先體驗",
  kicker: "非官方工具",
  seoTitle: "SCT · Star Citizen 非官方遙測與艦橋工具",
  skipNav: "跳到主要內容",
  menu: "選單",
  trustTitle: "使用前可以確認的幾點",
  trust: [
    { title: "遙測留在本機", body: "預設只讀取你電腦上的官方遙測，不上傳飛行資料。" },
    { title: "動作由你確認", body: "艦船動作必須點擊、長按或確認後才會發出。" },
    { title: "安裝包可核驗", body: "Windows 安裝包走公開更新通道，並帶簽名校驗。" },
    { title: "免費且開源", body: "程式、文件和更新都不收費，也不接入廣告。" },
  ],
  versionPending: "正在讀取",
};

const en: Copy = {
  title: "SCT · StarCitizenTools",
  description: "Unofficial Star Citizen tool for live telemetry, overlay, tiered alerts, and ship actions confirmed by the player.",
  navFeatures: "Features",
  navShots: "Interface",
  navSetup: "Setup",
  navGuide: "Guide",
  navAbout: "About",
  navDownload: "Download",
  langLabel: "Language",
  kicker: "UNOFFICIAL TOOL",
  heroTitle: "Keep the ship instruments in view",
  heroLead: "SCT reads the local telemetry interface RSI publishes for third parties. It shows flight, ship, and contract state, with an overlay, tiered alerts, spoken callouts, and optional tablet control on your local network. Ship actions are sent only after you click or confirm them.",
  heroReel: "Coming soon.",
  enterBridge: "Open the bridge demo",
  heroHud: "Live instruments",
  openFeature: "Open demo",
  tapeLive: "Demo route",
  download: "Download for Windows",
  github: "GitHub repository",
  releases: "Update channel",
  alphaBadge: "ALPHA · EARLY ACCESS",
  alphaTitle: "SCT is still in Alpha",
  alphaBody: "This is an early-access release. More features will follow, and SCT will keep pace with official SDK / Telemetry API updates. The interface, alerts, and available actions may change with game versions.",
  versionLabel: "Current version",
  featuresTitle: "What you see while flying",
  featuresLead: "Telemetry stays on your computer. Displays may refresh on their own. You still trigger every action.",
  features: [
    { title: "Live instruments", body: "Speed, altitude, heading, fuel, shields, hull, vitals, and contract progress in one view." },
    { title: "In-game overlay", body: "A toggleable HUD with panel, compact, holo, or flight-strip styles, plus movable place, opacity, and fields." },
    { title: "Tiered alerts", body: "Fuel, shields, hull, oxygen, and diet warnings use your thresholds. Arrival and boarding notices can use a center panel, holo text, top banner, or left readout." },
    { title: "Allowed actions", body: "Only actions the game currently lists and the official interface allows. Click or hold." },
    { title: "Comms assistant", body: "Use a local model or your own cloud endpoint. The AI may propose an action and cannot execute one." },
    { title: "Tablet deck", body: "After pairing on the same local network, a tablet or phone can view telemetry and send actions you trigger. The Android APK is coming soon." },
    { title: "Flight log", body: "After connecting, SCT records location, quantum, landing, and contract changes, and can export a summary." },
    { title: "Boarding and doors", body: "Shows a notice when you enter a ship, or when doors open, close, lock, or unlock. Boarding has four display styles." },
    { title: "About", body: "Settings includes maker notes and related community sites." },
  ],
  shotsTitle: "Interface demo",
  shotsLead: "This demo runs like SCT itself. Switch themes, open each page and settings group, and try styles and fields. It does not connect to the game or send actions.",
  shots: [
    { id: "dashboard", title: "Dashboard", body: "Flight, ship, pilot, and contract state." },
    { id: "overlay", title: "Flight HUD", body: "In-game overlay with key instruments." },
    { id: "actions", title: "Ship actions", body: "Only currently allowed official actions." },
    { id: "threat", title: "Threat alerts", body: "Lock-on, crime level, and combat warnings." },
    { id: "diet", title: "Diet alerts", body: "Thirst and hunger warnings by threshold." },
    { id: "arrival", title: "Arrival callout", body: "Spoken notice when you reach a station, city, or site. Change that alert's look on its own card on the HUD page." },
    { id: "alerts", title: "Alert settings", body: "Arrival, threat, boarding, doors, and diet each have their own card on the HUD page. Only HUDs with more than one look show styles." },
    { id: "hud-settings", title: "HUD layout", body: "Each on-screen HUD has its own card. Flight HUD, favorites, arrival, and boarding can change style. Doors and diet have one look." },
    { id: "comms", title: "Comms", body: "Ask about status. Actions still need your confirm." },
    { id: "voice-settings", title: "Voice settings", body: "Voices, blending, and ship-AI effects sit in groups, with the current value beside each slider." },
    { id: "settings", title: "Settings", body: "The left list opens connection, HUD, and voice. Language and theme switch from the title bar." },
    { id: "about", title: "About", body: "Maker notes and related community sites." },
  ],
  setupTitle: "Before you fly",
  setupLead: "The overlay works best in borderless or windowed mode. Exclusive fullscreen may cover it.",
  setup: [
    "In the game, open Options > Comms, FOIP, VR & Head Tracking.",
    "Set Game Telemetry to Yes. To trigger actions, also set Game Telemetry Actions to Yes.",
    "Paste Game Telemetry Passphrase into SCT, then connect.",
    "On first launch, SCT chooses the interface language from your system language. You can change it later in Settings.",
    "To use a phone or tablet, turn on LAN control on the Tablet page in SCT. For now, open the address shown there in a browser and enter the pairing code. The Android APK is coming soon.",
  ],
  limitsTitle: "What it will not do",
  limits: [
    "It cannot show information the official interface does not provide, such as nearby player lists or unexposed combat controls.",
    "It does not modify game files, read unauthorized data, or automate play.",
    "Telemetry stays on this computer by default. LAN control and cloud summaries stay off until you enable them.",
  ],
  downloadTitle: "Download and source",
  downloadLead: "The desktop app can update itself. Installers and the update manifest live on the public GitHub update channel. The Android APK for phones and tablets is coming soon.",
  windows: "Windows installer",
  apk: "Android APK",
  apkSoon: "Coming soon",
  apkBody: "The APK will support phones and tablets. After install, join the same local network as the PC, open the deck, and enter the pairing code to view telemetry and send actions you confirm. A public download is coming soon. Until then, open the address shown on the PC in the phone or tablet browser.",
  source: "Source repository",
  updateChannel: "Public update channel",
  communityTitle: "Made by and feedback",
  communityLead: "Feature requests and suggestions are welcome. Do not paste a telemetry passphrase, API key, or pairing code on a public page.",
  maker: "GuguguBear",
  qq: "QQ group 1137174074",
  discord: "Discord",
  legalTitle: "Project statement",
  legal: [
    "SCT is unofficial and independent. It is not affiliated with, authorized by, or supported by Roberts Space Industries or Cloud Imperium Games.",
    "The project is free, non-commercial, and open source, and follows the current developer terms and the third-party tool requirements in the RSI Terms of Service.",
    "Star Citizen, Roberts Space Industries, Cloud Imperium Games, and related names belong to their owners.",
  ],
  footer: "SCT · StarCitizenTools · Alpha early access",
  seoTitle: "SCT · Unofficial Star Citizen telemetry and bridge tools",
  skipNav: "Skip to content",
  menu: "Menu",
  trustTitle: "What you can check before installing",
  trust: [
    { title: "Telemetry stays local", body: "By default SCT only reads the official telemetry on your computer." },
    { title: "You confirm every action", body: "Ship actions are sent only after you click, hold, or confirm them." },
    { title: "Signed installers", body: "Windows packages come from the public update channel and are signature-checked." },
    { title: "Free and open source", body: "The app, docs, and updates stay free, with no ads." },
  ],
  versionPending: "Checking",
};

const de: Copy = {
  ...en,
  description: "Inoffizieller Star-Citizen-Begleiter für Live-Telemetrie, Overlay, abgestufte Warnungen und vom Spieler bestätigte Schiffsaktionen.",
  navFeatures: "Funktionen",
  navShots: "Oberfläche",
  navSetup: "Einrichtung",
  navGuide: "Anleitung",
  navAbout: "Über uns",
  navDownload: "Download",
  langLabel: "Sprache",
  heroTitle: "Die Brückeninstrumente im Blick",
  heroLead: "SCT liest die lokale Telemetrie-Schnittstelle, die RSI Dritten bereitstellt. Es zeigt Flug-, Schiff- und Auftragsstatus, mit Overlay, abgestuften Warnungen, Sprachansagen und optionaler Tablet-Steuerung im lokalen Netz. Schiffsaktionen werden erst nach Klick oder Bestätigung gesendet.",
  heroReel: "Folgt in Kürze.",
  enterBridge: "Brückendemo öffnen",
  heroHud: "Live-Instrumente",
  openFeature: "Demo öffnen",
  tapeLive: "Demoroute",
  download: "Für Windows herunterladen",
  github: "GitHub-Repository",
  releases: "Update-Kanal",
  alphaBadge: "ALPHA · FRÜHZUGANG",
  alphaTitle: "SCT befindet sich noch in der Alpha",
  alphaBody: "Dies ist eine Vorabversion. Weitere Funktionen folgen, und SCT wird an Updates der offiziellen SDK / Telemetry API angepasst. Oberfläche, Warnungen und verfügbare Aktionen können sich mit Spielversionen ändern.",
  versionLabel: "Aktuelle Version",
  featuresTitle: "Für Entscheidungen im Flug",
  featuresLead: "Telemetrie bleibt auf Ihrem Rechner. Anzeigen dürfen sich automatisch aktualisieren. Aktionen warten auf Sie.",
  features: [
    { title: "Live-Instrumente", body: "Tempo, Höhe, Kurs, Treibstoff, Schilde, Hülle, Vitalwerte und Auftragsfortschritt in einer Ansicht." },
    { title: "Spiel-Overlay", body: "Zuschaltbares HUD mit Tafel, Kompakt, Holo oder Flugleiste. Lage, Deckkraft und Felder bleiben einstellbar." },
    { title: "Abgestufte Warnungen", body: "Treibstoff, Schilde, Hülle, Sauerstoff und Versorgung warnen an Ihren Schwellen. Ankunft und Einstieg können Mittelfeld, Holo-Schrift, oberes Banner oder linke Anzeige nutzen." },
    { title: "Erlaubte Aktionen", body: "Nur Aktionen, die das Spiel gerade listet und die offizielle Schnittstelle erlaubt." },
    { title: "Kommunikationsassistent", body: "Lokales Modell oder eigener Cloud-Endpunkt. Die KI darf vorschlagen, aber nichts selbst ausführen." },
    { title: "Tablet-Brücke", body: "Nach der Kopplung im selben Netz können Tablet oder Telefon Telemetrie sehen und von Ihnen ausgelöste Aktionen senden. Die Android-APK folgt in Kürze." },
    { title: "Flugprotokoll", body: "Nach dem Verbinden merkt sich SCT Ort, Quantensprung, Landung und Auftragswechsel und kann eine Zusammenfassung exportieren." },
    { title: "Einstieg und Türen", body: "Hinweis beim Betreten eines Schiffs sowie beim Öffnen, Schließen, Verriegeln oder Entriegeln der Türen. Der Einstieg hat vier Anzeigestile." },
    { title: "Über uns", body: "In den Einstellungen stehen Angaben zur Herstellung und verwandte Community-Seiten." },
  ],
  shotsTitle: "Oberflächen-Demo",
  shotsLead: "Diese Demo läuft wie SCT selbst. Wechseln Sie das Design, öffnen Sie Seiten und Einstellungsgruppen und probieren Sie Stile und Felder. Sie verbindet sich nicht mit dem Spiel und sendet keine Aktionen.",
  shots: [
    { id: "dashboard", title: "Dashboard", body: "Flug-, Schiff-, Piloten- und Auftragsstatus." },
    { id: "overlay", title: "Flug-HUD", body: "Overlay im Spiel mit den wichtigsten Instrumenten." },
    { id: "actions", title: "Schiffsaktionen", body: "Nur aktuell erlaubte offizielle Aktionen." },
    { id: "threat", title: "Bedrohungswarnung", body: "Aufschaltung, Fahndungsstufe und Kampfhinweise." },
    { id: "diet", title: "Versorgungswarnung", body: "Durst und Hunger nach Schwellenwerten." },
    { id: "arrival", title: "Ankunftsansage", body: "Hinweis bei Station, Stadt oder Ort. Das Aussehen ändern Sie auf der eigenen Karte dieser Warnung auf der HUD-Seite." },
    { id: "alerts", title: "Warneinstellungen", body: "Ankunft, Bedrohung, Einstieg, Türen und Versorgung haben auf der HUD-Seite je eine eigene Karte. Stile gibt es nur, wenn ein HUD mehr als ein Aussehen hat." },
    { id: "hud-settings", title: "HUD-Layout", body: "Jedes HUD auf dem Bild hat eine eigene Karte. Flug-HUD, Favoriten, Ankunft und Einstieg können den Stil wechseln. Türen und Versorgung haben ein Aussehen." },
    { id: "comms", title: "Kommunikation", body: "Status fragen. Aktionen brauchen weiter Ihre Bestätigung." },
    { id: "voice-settings", title: "Stimmeinstellungen", body: "Stimmen, Mischung und Schiffs-KI-Effekte stehen in Gruppen, der aktuelle Wert steht neben jedem Regler." },
    { id: "settings", title: "Einstellungen", body: "Die linke Liste öffnet Verbindung, HUD und Stimme. Sprache und Design wechseln Sie in der Titelleiste." },
    { id: "about", title: "Über uns", body: "Angaben zur Herstellung und verwandte Community-Seiten." },
  ],
  setupTitle: "Vor dem Start",
  setupLead: "Das Overlay funktioniert am besten im randlosen oder Fenstermodus. Exklusives Vollbild kann es verdecken.",
  setup: [
    "Öffnen Sie im Spiel Options > Comms, FOIP, VR & Head Tracking.",
    "Setzen Sie Game Telemetry auf Yes. Für Aktionen zusätzlich Game Telemetry Actions auf Yes.",
    "Fügen Sie die Game Telemetry Passphrase in SCT ein und verbinden Sie sich.",
    "Beim ersten Start wählt SCT die Oberflächensprache anhand der Systemsprache. Später änderbar in den Einstellungen.",
    "Für Handy oder Tablet zuerst die LAN-Steuerung auf der Tablet-Seite von SCT einschalten. Vorerst die dort angezeigte Adresse im Browser öffnen und den Kopplungscode eingeben. Die Android-APK folgt in Kürze.",
  ],
  limitsTitle: "Grenzen",
  limits: [
    "Es zeigt keine Informationen, die die offizielle Schnittstelle nicht liefert, etwa Listen naher Spieler oder nicht freigegebene Kampfsteuerung.",
    "Es verändert keine Spieldateien, liest keine unautorisierten Daten und spielt nicht automatisiert.",
    "Telemetrie bleibt standardmäßig auf diesem Rechner. LAN-Steuerung und Cloud-Zusammenfassungen bleiben aus, bis Sie sie einschalten.",
  ],
  downloadTitle: "Download und Quellcode",
  downloadLead: "Die Desktop-App kann sich selbst aktualisieren. Installer und Update-Manifest liegen im öffentlichen GitHub-Update-Kanal. Die Android-APK für Handy und Tablet folgt in Kürze.",
  windows: "Windows-Installer",
  apk: "Android-APK",
  apkSoon: "Demnächst",
  apkBody: "Die APK wird Handys und Tablets unterstützen. Nach der Installation im selben Netz wie der PC die Brücke öffnen und den Kopplungscode eingeben, um Telemetrie zu sehen und bestätigte Aktionen zu senden. Der öffentliche Download folgt in Kürze. Bis dahin reicht der Browser auf Handy oder Tablet mit der am PC angezeigten Adresse.",
  source: "Quellcode-Repository",
  updateChannel: "Öffentlicher Update-Kanal",
  communityTitle: "Kontakt und Feedback",
  communityLead: "Wünsche und Vorschläge sind willkommen. Fügen Sie keine Telemetrie-Passphrase, keinen API-Schlüssel und keinen Kopplungscode auf einer öffentlichen Seite ein.",
  qq: "QQ-Gruppe 1137174074",
  legalTitle: "Projekterklärung",
  legal: [
    "SCT ist inoffiziell und unabhängig. Es ist nicht mit Roberts Space Industries oder Cloud Imperium Games verbunden, von ihnen autorisiert oder unterstützt.",
    "Das Projekt ist kostenlos, nicht kommerziell und Open Source und folgt den aktuellen Entwicklerbedingungen sowie den Regeln für Drittanbieter-Tools in den RSI-Nutzungsbedingungen.",
    "Star Citizen, Roberts Space Industries, Cloud Imperium Games und zugehörige Namen gehören ihren Inhabern.",
  ],
  footer: "SCT · StarCitizenTools · Alpha-Frühzugang",
  kicker: "Inoffizielles Werkzeug",
  seoTitle: "SCT · Inoffizielle Star-Citizen-Telemetrie und Brückenwerkzeuge",
  skipNav: "Zum Inhalt springen",
  menu: "Menü",
  trustTitle: "Was Sie vor der Installation prüfen können",
  trust: [
    { title: "Telemetrie bleibt lokal", body: "Standardmäßig liest SCT nur die offizielle Telemetrie auf Ihrem Rechner." },
    { title: "Aktionen brauchen Ihre Bestätigung", body: "Schiffsaktionen gehen erst nach Klick, Halten oder Bestätigung raus." },
    { title: "Signierte Installer", body: "Windows-Pakete kommen aus dem öffentlichen Update-Kanal und werden auf die Signatur geprüft." },
    { title: "Kostenlos und Open Source", body: "Programm, Dokumentation und Updates bleiben kostenlos, ohne Werbung." },
  ],
  versionPending: "Wird gelesen",
};

const ko: Copy = {
  ...en,
  description: "실시간 텔레메트리, 오버레이, 단계별 경고, 플레이어가 확인한 함선 동작을 제공하는 비공식 Star Citizen 동반 프로그램.",
  navFeatures: "기능",
  navShots: "화면",
  navSetup: "시작하기",
  navGuide: "사용 안내",
  navAbout: "소개",
  navDownload: "다운로드",
  langLabel: "언어",
  heroTitle: "함교 계기를 눈앞으로",
  heroLead: "SCT는 RSI가 서드파티에 공개한 로컬 텔레메트리를 읽습니다. 비행, 함선, 계약 상태를 보여 주고, 오버레이, 단계별 경고, 음성 안내, 같은 로컬 네트워크의 태블릿 제어를 제공합니다. 함선 동작은 클릭하거나 확인한 뒤에만 전송됩니다.",
  heroReel: "곧 제공합니다.",
  enterBridge: "함교 데모 열기",
  heroHud: "실시간 계기",
  openFeature: "데모 열기",
  tapeLive: "데모 항로",
  download: "Windows 다운로드",
  github: "GitHub 저장소",
  releases: "업데이트 채널",
  alphaBadge: "ALPHA · 앞서 해보기",
  alphaTitle: "SCT는 아직 Alpha 단계입니다",
  alphaBody: "현재는 앞서 해보기 버전입니다. 이후 기능이 더해지고, 공식 SDK / Telemetry API 업데이트에 맞춰 계속 조정됩니다. 화면, 경고, 사용 가능한 동작은 게임 버전에 따라 달라질 수 있습니다.",
  versionLabel: "현재 버전",
  featuresTitle: "비행 중 판단을 위해",
  featuresLead: "텔레메트리는 자신의 컴퓨터에 남습니다. 표시는 자동으로 갱신될 수 있고, 조작은 직접 해야 합니다.",
  features: [
    { title: "실시간 계기", body: "속도, 고도, 방위, 연료, 실드, 선체, 생명 수치, 계약 진행을 한곳에서 봅니다." },
    { title: "게임 오버레이", body: "켜고 끌 수 있는 HUD. 패널, 컴팩트, 홀로, 비행 가로줄을 고를 수 있고 위치, 투명도, 항목도 바꿀 수 있습니다." },
    { title: "단계별 경고", body: "연료, 실드, 선체, 산소, 식음은 정한 임계값에서 알립니다. 도착과 탑승 알림은 중앙 패널, 홀로 글자, 위쪽 배너, 왼쪽 표시 중에서 고를 수 있습니다." },
    { title: "허용된 동작", body: "게임이 현재 나열하고 공식 인터페이스가 허용한 동작만 실행합니다." },
    { title: "통신 보조", body: "로컬 모델 또는 직접 설정한 클라우드를 사용할 수 있습니다. AI는 제안만 하고 스스로 실행하지 않습니다." },
    { title: "태블릿 함교", body: "같은 로컬 네트워크에서 페어링하면 태블릿이나 휴대폰으로 텔레메트리를 보고 직접 실행한 동작을 보낼 수 있습니다. Android APK는 곧 제공됩니다." },
    { title: "비행 기록", body: "연결 후 위치, 양자 도약, 착륙, 계약 변화를 기록하고 요약을 내보낼 수 있습니다." },
    { title: "탑승과 출입문", body: "함선에 들어가거나 출입문이 열리고 닫히거나 잠금이 바뀔 때 알려 줍니다. 탑승 알림은 네 가지 표시 방식이 있습니다." },
    { title: "소개", body: "설정에서 제작 정보와 같은 커뮤니티의 관련 사이트를 볼 수 있습니다." },
  ],
  shotsTitle: "화면 데모",
  shotsLead: "여기서는 SCT가 실행 중인 것처럼 보여 줍니다. 테마를 바꾸고 각 화면과 설정 분류를 열 수 있으며, 스타일과 표시 항목도 눌러 볼 수 있습니다. 게임에 연결하거나 동작을 보내지는 않습니다.",
  shots: [
    { id: "dashboard", title: "대시보드", body: "비행, 함선, 파일럿, 계약 상태." },
    { id: "overlay", title: "비행 HUD", body: "게임 안 오버레이의 핵심 계기." },
    { id: "actions", title: "함선 동작", body: "현재 허용된 공식 동작만 표시." },
    { id: "threat", title: "위협 경고", body: "조준 고정, 범죄 등급 등 전투 알림." },
    { id: "diet", title: "식음 경고", body: "갈증과 허기를 임계값별로 알림." },
    { id: "arrival", title: "도착 안내", body: "정거장, 도시, 지점 도착 시 안내. 표시 방식은 HUD 화면에서 그 알림 카드에서 바꿉니다." },
    { id: "alerts", title: "경고 설정", body: "도착, 위협, 탑승, 출입문, 식음 경고는 HUD 화면에서 카드마다 나뉩니다. 모양이 여러 개인 HUD만 스타일을 바꿉니다." },
    { id: "hud-settings", title: "HUD 배치", body: "화면의 HUD마다 카드가 따로 있습니다. 비행 HUD, 즐겨찾기, 도착, 탑승은 스타일을 바꿀 수 있고, 출입문과 식음은 모양이 하나입니다." },
    { id: "comms", title: "통신", body: "상태를 묻고, 동작은 직접 확인합니다." },
    { id: "voice-settings", title: "음성 설정", body: "음성, 혼합, 함선 AI 효과를 묶어 보여 주고, 슬라이더 옆에 현재 값이 표시됩니다." },
    { id: "settings", title: "설정", body: "왼쪽 목록에서 연결, HUD, 음성을 엽니다. 언어와 테마는 제목 표시줄에서 바꿉니다." },
    { id: "about", title: "소개", body: "제작 정보와 관련 커뮤니티 사이트." },
  ],
  setupTitle: "사용 전 준비",
  setupLead: "오버레이는 테두리 없음 또는 창 모드에서 가장 잘 동작합니다. 전체 화면은 오버레이를 가릴 수 있습니다.",
  setup: [
    "게임에서 Options > Comms, FOIP, VR & Head Tracking을 엽니다.",
    "Game Telemetry를 Yes로 설정합니다. 동작을 쓰려면 Game Telemetry Actions도 Yes로 설정합니다.",
    "Game Telemetry Passphrase를 SCT에 붙여 넣고 게임에 연결합니다.",
    "첫 실행 시 SCT는 시스템 언어에 맞춰 인터페이스 언어를 고릅니다. 이후 설정에서 바꿀 수 있습니다.",
    "휴대폰이나 태블릿을 쓰려면 SCT 상단의 태블릿 페이지에서 LAN 제어를 켜세요. 지금은 브라우저로 그 페이지에 표시된 주소를 열고 페어링 코드를 입력하면 됩니다. Android APK는 곧 제공됩니다.",
  ],
  limitsTitle: "할 수 없는 일",
  limits: [
    "근처 플레이어 목록이나 공개되지 않은 전투 조작처럼 공식 인터페이스가 주지 않는 정보는 제공할 수 없습니다.",
    "게임 파일을 수정하거나 허가되지 않은 데이터를 읽거나 플레이를 자동화하지 않습니다.",
    "텔레메트리는 기본적으로 이 컴퓨터에만 남습니다. LAN 제어와 클라우드 요약은 직접 켜야 합니다.",
  ],
  downloadTitle: "다운로드와 소스",
  downloadLead: "데스크톱 앱은 자동 업데이트를 지원합니다. 설치 파일과 업데이트 목록은 공개 GitHub 업데이트 채널에 있습니다. 휴대폰과 태블릿용 Android APK는 곧 제공됩니다.",
  windows: "Windows 설치 파일",
  apk: "Android APK",
  apkSoon: "곧 제공",
  apkBody: "APK는 휴대폰과 태블릿을 지원할 예정입니다. 설치한 뒤 PC와 같은 네트워크에서 함교를 열고 페어링 코드를 입력하면 텔레메트리를 보고, 직접 확인한 동작을 보낼 수 있습니다. 공개 다운로드는 곧 제공됩니다. 그전에는 휴대폰이나 태블릿 브라우저로 PC에 표시된 주소를 열면 됩니다.",
  source: "소스 저장소",
  updateChannel: "공개 업데이트 채널",
  communityTitle: "제작과 피드백",
  communityLead: "요청과 제안을 환영합니다. 공개 페이지에 텔레메트리 암호, API 키, 페어링 코드를 붙여 넣지 마세요.",
  qq: "QQ 그룹 1137174074",
  legalTitle: "프로젝트 선언",
  legal: [
    "SCT는 비공식 독립 도구이며 Roberts Space Industries, Cloud Imperium Games와 제휴, 승인, 지원 관계가 없습니다.",
    "이 프로젝트는 무료, 비상업, 오픈 소스이며 현행 개발자 약관과 RSI 이용 약관의 서드파티 도구 요구를 따릅니다.",
    "Star Citizen, Roberts Space Industries, Cloud Imperium Games 및 관련 명칭은 각 권리자에게 있습니다.",
  ],
  footer: "SCT · StarCitizenTools · Alpha 앞서 해보기",
  kicker: "비공식 도구",
  seoTitle: "SCT · 비공식 Star Citizen 텔레메트리 및 함교 도구",
  skipNav: "본문으로 건너뛰기",
  menu: "메뉴",
  trustTitle: "설치 전에 확인할 수 있는 점",
  trust: [
    { title: "텔레메트리는 내 컴퓨터에", body: "기본적으로 SCT는 자신의 컴퓨터에 있는 공식 텔레메트리만 읽습니다." },
    { title: "동작은 직접 확인", body: "함선 동작은 클릭, 길게 누르기 또는 확인한 뒤에만 전송됩니다." },
    { title: "서명된 설치 파일", body: "Windows 설치 파일은 공개 업데이트 채널에서 받으며 서명을 확인합니다." },
    { title: "무료 오픈 소스", body: "프로그램, 문서, 업데이트는 무료이며 광고가 없습니다." },
  ],
  versionPending: "확인 중",
};

const ja: Copy = {
  ...en,
  description: "ライブテレメトリ、オーバーレイ、段階的な警告、プレイヤー確認後の艦船操作を提供する非公式 Star Citizen コンパニオン。",
  navFeatures: "機能",
  navShots: "画面",
  navSetup: "導入",
  navGuide: "使い方",
  navAbout: "について",
  navDownload: "ダウンロード",
  langLabel: "言語",
  heroTitle: "艦橋の計器を手元へ",
  heroLead: "SCT は RSI が第三者向けに公開しているローカルテレメトリを読み取ります。飛行、艦船、契約の状態を表示し、オーバーレイ、段階的な警告、音声案内、同一 LAN のタブレット操作に対応します。艦船操作はクリックまたは確認の後にだけ送信されます。",
  heroReel: "まもなく公開します。",
  enterBridge: "艦橋デモを開く",
  heroHud: "リアルタイム計器",
  openFeature: "デモを開く",
  tapeLive: "デモ航路",
  download: "Windows 版をダウンロード",
  github: "GitHub リポジトリ",
  releases: "更新チャンネル",
  alphaBadge: "ALPHA · 早期アクセス",
  alphaTitle: "SCT はまだ Alpha 段階です",
  alphaBody: "現在は早期アクセス版です。今後も機能を追加し、公式 SDK / Telemetry API の更新に合わせて調整します。画面、警告、利用できる操作はゲームのバージョンで変わることがあります。",
  versionLabel: "現在のバージョン",
  featuresTitle: "飛行中の判断のために",
  featuresLead: "テレメトリは自分の PC に留まります。表示は自動更新できますが、操作は必ず自分で行います。",
  features: [
    { title: "ライブ計器", body: "速度、高度、方位、燃料、シールド、船体、生命値、契約進行をまとめて表示します。" },
    { title: "ゲームオーバーレイ", body: "切り替え可能な HUD。パネル、コンパクト、ホロ、飛行バーを選べ、位置、透明度、項目も変えられます。" },
    { title: "段階的な警告", body: "燃料、シールド、船体、酸素、飲食は設定した閾値で知らせます。到着と搭乗の表示は中央パネル、ホロ文字、上のバナー、左の表示から選べます。" },
    { title: "許可された操作", body: "ゲームが現在列挙し、公式インターフェースが許可した操作だけを実行します。" },
    { title: "通信アシスタント", body: "ローカルモデル、または自分で設定したクラウドを使えます。AI は提案のみで、自ら実行しません。" },
    { title: "タブレット艦橋", body: "同じ LAN でペアリングすると、タブレットやスマートフォンでテレメトリを見て、自分で起こした操作を送れます。Android APK は近日公開です。" },
    { title: "飛行記録", body: "接続後、場所、量子航行、着陸、契約の変化を記録し、要約を書き出せます。" },
    { title: "搭乗とドア", body: "艦船に乗ったときや、ドアの開閉・ロックが変わったときに知らせます。搭乗表示は四つの見た目から選べます。" },
    { title: "について", body: "設定から制作情報と、同じコミュニティの関連サイトを確認できます。" },
  ],
  shotsTitle: "画面デモ",
  shotsLead: "ここでは SCT が動いているように見せます。テーマを切り替え、各画面と設定の分類を開き、見た目や表示項目も試せます。ゲームには接続せず、操作も送りません。",
  shots: [
    { id: "dashboard", title: "ダッシュボード", body: "飛行、艦船、パイロット、契約の状態。" },
    { id: "overlay", title: "飛行 HUD", body: "ゲーム内オーバーレイの主要計器。" },
    { id: "actions", title: "艦船操作", body: "現在許可されている公式操作のみ。" },
    { id: "threat", title: "脅威警告", body: "ロックオンや犯罪レベルの戦闘通知。" },
    { id: "diet", title: "飲食警告", body: "渇きと空腹を閾値ごとに通知。" },
    { id: "arrival", title: "到着案内", body: "ステーション、都市、地点への到着を案内。表示の見た目は HUD ページのその警告カードで変えられます。" },
    { id: "alerts", title: "警告設定", body: "到着、脅威、搭乗、ドア、飲食の警告は HUD ページでカードごとに分かれます。見た目が複数ある HUD だけスタイルを変えられます。" },
    { id: "hud-settings", title: "HUD 配置", body: "画面上の HUD ごとにカードがあります。飛行 HUD、お気に入り、到着、搭乗はスタイルを変えられ、ドアと飲食は見た目が一つです。" },
    { id: "comms", title: "通信", body: "状態を尋ね、操作は自分で確認します。" },
    { id: "voice-settings", title: "音声設定", body: "音声、重ね合わせ、艦載AI効果をグループごとに並べ、スライダーの横に現在値を表示します。" },
    { id: "settings", title: "設定", body: "左の一覧から接続、HUD、音声を開きます。言語とテーマはタイトルバーで切り替えます。" },
    { id: "about", title: "について", body: "制作情報と関連コミュニティサイト。" },
  ],
  setupTitle: "使い始める前に",
  setupLead: "オーバーレイはボーダーレスまたはウィンドウモードが適しています。排他フルスクリーンでは隠れることがあります。",
  setup: [
    "ゲームで Options > Comms, FOIP, VR & Head Tracking を開きます。",
    "Game Telemetry を Yes にします。操作を使う場合は Game Telemetry Actions も Yes にします。",
    "Game Telemetry Passphrase を SCT に貼り付け、ゲームへ接続します。",
    "初回起動時、SCT はシステム言語に合わせて表示言語を選びます。後から設定で変更できます。",
    "スマホやタブレットを使う場合は、SCT 上部のタブレットページで LAN 操作をオンにします。今はブラウザでそのページに表示されたアドレスを開き、ペアリングコードを入力します。Android APK は近日公開です。",
  ],
  limitsTitle: "できないこと",
  limits: [
    "付近のプレイヤー一覧や公開されていない戦闘操作など、公式インターフェースが提供しない情報は出せません。",
    "ゲームファイルの改変、未許可データの読み取り、プレイの自動化は行いません。",
    "テレメトリは既定でこの PC に留まります。LAN 操作とクラウド要約は、自分で有効にするまでオフです。",
  ],
  downloadTitle: "ダウンロードとソース",
  downloadLead: "デスクトップ版は自動更新に対応しています。インストーラーと更新情報は公開 GitHub 更新チャンネルにあります。スマホとタブレット向けの Android APK は近日公開です。",
  windows: "Windows インストーラー",
  apk: "Android APK",
  apkSoon: "近日公開",
  apkBody: "APK はスマートフォンとタブレットに対応する予定です。入れたあと PC と同じネットワークで艦橋を開き、ペアリングコードを入力すると、テレメトリを見て、自分で確認した操作を送れます。公開ダウンロードは近日公開です。それまでは、スマホやタブレットのブラウザで PC に表示されたアドレスを開いて使えます。",
  source: "ソースリポジトリ",
  updateChannel: "公開更新チャンネル",
  communityTitle: "制作とフィードバック",
  communityLead: "要望や提案を歓迎します。公開ページにテレメトリのパスフレーズ、API キー、ペアリングコードを貼らないでください。",
  qq: "QQグループ 1137174074",
  legalTitle: "プロジェクト声明",
  legal: [
    "SCT は非公式かつ独立したツールであり、Roberts Space Industries および Cloud Imperium Games との提携、承認、支援関係はありません。",
    "本プロジェクトは無料・非商用・オープンソースであり、現行の開発者規約と RSI 利用規約の第三者ツール要件に従います。",
    "Star Citizen、Roberts Space Industries、Cloud Imperium Games および関連名称は各権利者に帰属します。",
  ],
  footer: "SCT · StarCitizenTools · Alpha 早期アクセス",
  kicker: "非公式ツール",
  seoTitle: "SCT · 非公式 Star Citizen テレメトリ／艦橋ツール",
  skipNav: "本文へ移動",
  menu: "メニュー",
  trustTitle: "入れる前に確認できること",
  trust: [
    { title: "テレメトリは手元に残る", body: "初期状態では、自分の PC にある公式テレメトリだけを読み取ります。" },
    { title: "操作は自分で確認", body: "艦船操作はクリック、長押し、または確認の後にだけ送られます。" },
    { title: "署名付きインストーラー", body: "Windows 版は公開更新チャンネルから配布し、署名を確認します。" },
    { title: "無料のオープンソース", body: "アプリ、文書、更新は無料で、広告もありません。" },
  ],
  versionPending: "確認中",
};

export const COPY: Record<Lang, Copy> = {
  en,
  de,
  ko,
  ja,
  ru,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};

function mapLang(raw?: string | null): Lang | null {
  const value = (raw || "").toLowerCase();
  if (!value) return null;
  if (value.startsWith("zh-tw") || value.startsWith("zh-hk") || value.startsWith("zh-mo") || value.startsWith("zh-hant")) return "zh-TW";
  if (value.startsWith("zh")) return "zh-CN";
  if (value.startsWith("de")) return "de";
  if (value.startsWith("ko")) return "ko";
  if (value.startsWith("ja")) return "ja";
  if (value.startsWith("ru")) return "ru";
  if (value.startsWith("en")) return "en";
  return null;
}

export function detectLang(): Lang {
  const list = [...(navigator.languages ?? []), navigator.language];
  for (const item of list) {
    const mapped = mapLang(item);
    if (mapped) return mapped;
  }
  return "en";
}

export function normalizeLang(value?: string | null): Lang {
  if (value === "en" || value === "de" || value === "ko" || value === "ja" || value === "ru" || value === "zh-CN" || value === "zh-TW") return value;
  return detectLang();
}
