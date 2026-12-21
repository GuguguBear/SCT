import type { Lang } from "./i18n";
import { ru } from "./about-ru";

export const ABOUT_SITES = [
  { id: "clt", href: "https://spacexmod.com" },
  { id: "rescue", href: "https://cz.cltbbs.com" },
  { id: "index", href: "https://sci.cltbbs.com" },
  { id: "livemap", href: "https://sclmw.cltbbs.com" },
  { id: "board", href: "https://cltbbs.com/b/starcitizen" },
] as const;

export type AboutSiteId = (typeof ABOUT_SITES)[number]["id"];

export type AboutCopy = {
  seoTitle: string;
  description: string;
  kicker: string;
  title: string;
  lead: string;
  makerTitle: string;
  makerBody: string;
  sitesTitle: string;
  sitesLead: string;
  visit: string;
  communityAlt: string;
  unofficial: string;
  trademark: string;
  official: string;
  conductTitle: string;
  conductLead: string;
  conductCite: string;
  conduct: string[];
  sites: Record<AboutSiteId, { name: string; body: string }>;
};

export const CONDUCT_URL = "https://support.robertsspaceindustries.com/hc/en-us/articles/4409491235351-Rules-of-Conduct";

const TRADEMARK =
  "This site is not endorsed by or affiliated with the Cloud Imperium or Roberts Space Industries group of companies. All game content and materials are copyright Cloud Imperium Rights LLC and Cloud Imperium Rights Ltd. Star Citizen®, Squadron 42®, Roberts Space Industries®, and Cloud Imperium® are registered trademarks of Cloud Imperium Rights LLC. All rights reserved.";

export const ABOUT: Record<Lang, AboutCopy> = {
  "zh-CN": {
    seoTitle: "关于 SCT · 制作与相关站点",
    description: "SCT 由 GuguguBear 制作。这一页说明项目来源，并介绍同一社区里常用的星际公民站点。",
    kicker: "关于",
    title: "SCT 由 GuguguBear 制作",
    lead: "这是一个非官方的《Star Citizen》伴随程序。遥测留在本机，舰船动作要你确认后才会发出。程序免费，源代码公开。",
    makerTitle: "联系",
    makerBody: "欢迎提出需求、功能建议和其他意见。请不要在公开页面粘贴遥测口令、API 密钥或配对码。",
    sitesTitle: "相关站点",
    sitesLead: "这些站点和 SCT 分开维护。查资料、找救援、组队或闲聊时可以打开。",
    visit: "打开",
    communityAlt: "Star Citizen Made By The Community",
    unofficial: "这是非官方的《Star Citizen》社区项目，与 Cloud Imperium 及 Roberts Space Industries 集团无关。",
    trademark: TRADEMARK,
    official: "星际公民官网",
    conductTitle: "行为守则",
    conductLead: "RSI 的行为守则把恶意撞停机坪、利用漏洞反复骚扰别人列为不可接受的行为。下面是本舰队对自由和底线的说明。",
    conductCite: "查看 RSI 行为守则",
    conduct: [
      "故意撞毁别人的船，不是海盗战术，也不是正常的玩家对抗。这是在利用游戏当前阶段的机制空白，单方面毁掉别人的时间。取船、重整装备的成本很高。",
      "自由指的是你可以自己决定怎么在宇宙里生存：做海盗、抢货、走私、当赏金猎人、挖矿、跑商、救人，也可以在非安全区偷袭别人、潜入别人的飞船。这些都在游戏机制和规则允许的范围内，有的甚至被鼓励。",
      "你可以当宇宙海盗，但不能把堵在复活点或安全区恶意撞船当成海盗玩法。",
      "真正的自由，止于没有理由地毁掉别人的基本游戏体验。",
      "本舰队否定一切恶意玩家行为。这是底线。海盗可以有风范，不是恐怖组织，也不是胡闹。",
    ],
    sites: {
      clt: { name: "切拉斯解放盗贼团", body: "CLT 组织官网。舰队、信息流和聊天都在这里。" },
      rescue: { name: "零号急救", body: "星际公民医疗救援网络。失压或倒地后可以发信标，由值班救援员接应。" },
      index: { name: "星港索引", body: "查物品、舰船、地点和市价，也能做配装与货运规划。" },
      livemap: { name: "SC LMW 星图", body: "队伍房间星图。进房后队友能互相看到位置，也可以在图上标记自己。" },
      board: { name: "星际公民讨论区", body: "cltbbs 上的星际公民版块。攻略、新闻、招募和闲聊都在这里。" },
    },
  },
  "zh-TW": {
    seoTitle: "關於 SCT · 製作與相關站點",
    description: "SCT 由 GuguguBear 製作。這一頁說明專案來源，並介紹同一社群裡常用的星際公民站點。",
    kicker: "關於",
    title: "SCT 由 GuguguBear 製作",
    lead: "這是一個非官方的《Star Citizen》伴隨程式。遙測留在本機，艦船動作要你確認後才會發出。程式免費，原始碼公開。",
    makerTitle: "聯絡",
    makerBody: "歡迎提出需求、功能建議和其他意見。請不要在公開頁面貼上遙測口令、API 金鑰或配對碼。",
    sitesTitle: "相關站點",
    sitesLead: "這些站點和 SCT 分開維護。查資料、找救援、組隊或閒聊時可以打開。",
    visit: "打開",
    communityAlt: "Star Citizen Made By The Community",
    unofficial: "這是非官方的《Star Citizen》社群專案，與 Cloud Imperium 及 Roberts Space Industries 集團無關。",
    trademark: TRADEMARK,
    official: "星際公民官網",
    conductTitle: "行為守則",
    conductLead: "RSI 的行為守則把惡意撞停機坪、利用漏洞反覆騷擾別人列為不可接受的行為。下面是本艦隊對自由和底線的說明。",
    conductCite: "查看 RSI 行為守則",
    conduct: [
      "故意撞毀別人的船，不是海盜戰術，也不是正常的玩家對抗。這是在利用遊戲目前階段的機制空白，單方面毀掉別人的時間。取船、重整裝備的成本很高。",
      "自由指的是你可以自己決定怎麼在宇宙裡生存：做海盜、搶貨、走私、當賞金獵人、挖礦、跑商、救人，也可以在非安全區偷襲別人、潛入別人的飛船。這些都在遊戲機制和規則允許的範圍內，有的甚至被鼓勵。",
      "你可以當宇宙海盜，但不能把堵在復活點或安全區惡意撞船當成海盜玩法。",
      "真正的自由，止於沒有理由地毀掉別人的基本遊戲體驗。",
      "本艦隊否定一切惡意玩家行為。這是底線。海盜可以有風範，不是恐怖組織，也不是胡鬧。",
    ],
    sites: {
      clt: { name: "切拉斯解放盜賊團", body: "CLT 組織官網。艦隊、資訊流和聊天都在這裡。" },
      rescue: { name: "零號急救", body: "星際公民醫療救援網路。失壓或倒地後可以發信標，由值班救援員接應。" },
      index: { name: "星港索引", body: "查物品、艦船、地點和市價，也能做配裝與貨運規劃。" },
      livemap: { name: "SC LMW 星圖", body: "隊伍房間星圖。進房後隊友能互相看到位置，也可以在圖上標記自己。" },
      board: { name: "星際公民討論區", body: "cltbbs 上的星際公民版塊。攻略、新聞、招募和閒聊都在這裡。" },
    },
  },
  en: {
    seoTitle: "About SCT · Maker and related sites",
    description: "SCT is made by GuguguBear. This page covers the project and a few Star Citizen community sites from the same circle.",
    kicker: "About",
    title: "SCT is made by GuguguBear",
    lead: "SCT is an unofficial Star Citizen companion. Telemetry stays on your computer, and ship actions go out only after you confirm them. The app is free, and the source is public.",
    makerTitle: "Contact",
    makerBody: "Feature requests and suggestions are welcome. Do not paste a telemetry passphrase, API key, or pairing code on a public page.",
    sitesTitle: "Related sites",
    sitesLead: "These sites are maintained separately from SCT. Open them when you need a lookup, a rescue, a group map, or a place to talk.",
    visit: "Open",
    communityAlt: "Star Citizen Made By The Community",
    unofficial: "This is an unofficial Star Citizen Fan Site. SCT is not endorsed by or affiliated with the Cloud Imperium or Roberts Space Industries group of companies.",
    trademark: TRADEMARK,
    official: "Official Star Citizen site",
    conductTitle: "Code of conduct",
    conductLead: "The RSI Rules of Conduct list pad ramming and using bugs to grief or harass others as unacceptable. This is how this fleet draws the line between freedom and that kind of play.",
    conductCite: "Read the RSI Rules of Conduct",
    conduct: [
      "Deliberately ramming someone else's ship is not a pirate tactic, and it is not ordinary player combat. It uses a gap in the current game to waste another person's time. Reclaiming a ship and replacing gear costs a great deal.",
      "Freedom means you choose how to live in the universe: pirate, steal cargo, smuggle, hunt bounties, mine, trade, rescue, ambush outside safe space, or board another ship. Those fights sit inside the game's rules, and some of them are encouraged.",
      "You can play as a pirate. Camping a respawn point or a safe zone to ram ships is not piracy.",
      "Real freedom stops before you destroy someone else's basic play for no reason.",
      "This fleet rejects griefing. That is the line. A pirate can have a code. This is not a terror cell, and it is not chaos for its own sake.",
    ],
    sites: {
      clt: { name: "Cheras Liberation Pirate Group", body: "The CLT organisation site, with the fleet list, feed, and chat." },
      rescue: { name: "CODE ZERO", body: "A Star Citizen medical rescue network. Send a beacon when you are down, and a rescuer on duty can answer." },
      index: { name: "StarIndex", body: "Look up items, ships, places, and prices, and plan loadouts or cargo runs." },
      livemap: { name: "SC LMW", body: "A live map for a crew room. After you join, teammates can see each other, or you can mark your own position." },
      board: { name: "Star Citizen board", body: "The Star Citizen board on cltbbs, with guides, news, recruitment posts, and general talk." },
    },
  },
  de: {
    seoTitle: "Über SCT · Herstellung und verwandte Seiten",
    description: "SCT wird von GuguguBear gemacht. Diese Seite nennt den Ursprung des Projekts und einige Star-Citizen-Seiten aus demselben Umfeld.",
    kicker: "Über uns",
    title: "SCT wird von GuguguBear gemacht",
    lead: "SCT ist ein inoffizieller Star-Citizen-Begleiter. Die Telemetrie bleibt auf Ihrem Rechner, Schiffsaktionen gehen erst nach Ihrer Bestätigung raus. Das Programm ist kostenlos, der Quellcode öffentlich.",
    makerTitle: "Kontakt",
    makerBody: "Wünsche und Vorschläge sind willkommen. Fügen Sie keine Telemetrie-Passphrase, keinen API-Schlüssel und keinen Kopplungscode auf einer öffentlichen Seite ein.",
    sitesTitle: "Verwandte Seiten",
    sitesLead: "Diese Seiten werden getrennt von SCT gepflegt. Öffnen Sie sie zum Nachschlagen, für eine Rettung, eine Gruppenkarte oder zum Austausch.",
    visit: "Öffnen",
    communityAlt: "Star Citizen Made By The Community",
    unofficial: "Dies ist ein inoffizielles Star-Citizen-Fanprojekt und steht in keiner Verbindung zur Unternehmensgruppe von Cloud Imperium oder Roberts Space Industries.",
    trademark: TRADEMARK,
    official: "Offizielle Star-Citizen-Seite",
    conductTitle: "Verhaltensregeln",
    conductLead: "Die RSI-Verhaltensregeln nennen das Rammen auf der Landeplattform und das Ausnutzen von Fehlern zum Schikanieren als unzulässig. So zieht diese Flotte die Grenze zwischen Freiheit und solchem Spiel.",
    conductCite: "RSI-Verhaltensregeln lesen",
    conduct: [
      "Ein fremdes Schiff absichtlich zu rammen ist keine Piratentaktik und kein gewöhnlicher Kampf unter Spielern. Es nutzt eine Lücke im aktuellen Spielstand und nimmt anderen die Zeit. Schiff und Ausrüstung zurückzuholen ist teuer.",
      "Freiheit heißt, selbst zu entscheiden, wie man im Universum lebt: als Pirat, Frachtdieb, Schmuggler, Kopfgeldjäger, Miner, Händler oder Retter. Auch ein Hinterhalt außerhalb der Sicherheitszone oder das Entern eines fremden Schiffs gehört dazu, soweit Regeln und Spielmechanik das zulassen.",
      "Man darf Pirat sein. An einem Wiedereinstiegspunkt oder in einer Sicherheitszone Schiffe zu rammen, ist aber kein Piratenleben.",
      "Echte Freiheit endet dort, wo man ohne Grund das grundlegende Spielerlebnis anderer zerstört.",
      "Diese Flotte lehnt Griefing ab. Das ist die Grenze. Ein Pirat kann Haltung haben. Das hier ist keine Terrorzelle und kein bloßes Chaos.",
    ],
    sites: {
      clt: { name: "Cheras Liberation Pirate Group", body: "Die Seite der Organisation CLT mit Flotte, Feed und Chat." },
      rescue: { name: "CODE ZERO", body: "Ein medizinisches Rettungsnetz für Star Citizen. Nach einem Notruf kann ein Retter im Dienst antworten." },
      index: { name: "StarIndex", body: "Gegenstände, Schiffe, Orte und Preise nachschlagen, außerdem Loadouts und Fracht planen." },
      livemap: { name: "SC LMW", body: "Live-Karte für einen Gruppenraum. Nach dem Beitritt sehen Teammitglieder einander, oder Sie markieren Ihre eigene Position." },
      board: { name: "Star-Citizen-Brett", body: "Das Star-Citizen-Brett auf cltbbs mit Guides, Neuigkeiten, Rekrutierung und Gesprächen." },
    },
  },
  ko: {
    seoTitle: "SCT 소개 · 제작과 관련 사이트",
    description: "SCT는 GuguguBear가 제작합니다. 이 페이지는 프로젝트 출처와 같은 커뮤니티에서 쓰는 Star Citizen 사이트를 소개합니다.",
    kicker: "소개",
    title: "SCT는 GuguguBear가 제작합니다",
    lead: "SCT는 비공식 Star Citizen 동반 프로그램입니다. 텔레메트리는 자신의 컴퓨터에 남고, 함선 동작은 확인한 뒤에만 전송됩니다. 프로그램은 무료이며 소스도 공개되어 있습니다.",
    makerTitle: "연락",
    makerBody: "요청과 제안을 환영합니다. 공개 페이지에 텔레메트리 암호, API 키, 페어링 코드를 붙여 넣지 마세요.",
    sitesTitle: "관련 사이트",
    sitesLead: "아래 사이트는 SCT와 따로 운영됩니다. 자료를 찾거나, 구조를 요청하거나, 파티 지도를 보거나, 이야기를 나눌 때 열면 됩니다.",
    visit: "열기",
    communityAlt: "Star Citizen Made By The Community",
    unofficial: "이 프로그램은 비공식 Star Citizen 팬 프로젝트이며 Cloud Imperium 및 Roberts Space Industries 그룹과 관련이 없습니다.",
    trademark: TRADEMARK,
    official: "Star Citizen 공식 사이트",
    conductTitle: "행동 수칙",
    conductLead: "RSI 행동 수칙은 착륙장에서 고의로 들이받거나 버그를 이용해 다른 사람을 괴롭히는 일을 허용하지 않습니다. 아래는 이 함대가 자유와 그 선을 어떻게 나누는지에 대한 설명입니다.",
    conductCite: "RSI 행동 수칙 보기",
    conduct: [
      "다른 사람의 배를 고의로 들이받아 부수는 일은 해적 전술도, 평범한 플레이어 대전도 아닙니다. 지금 게임의 빈틈을 이용해 다른 사람의 시간을 일방적으로 빼앗는 일입니다. 배를 다시 찾고 장비를 맞추는 비용도 큽니다.",
      "자유란 우주에서 어떻게 살지 스스로 정하는 일입니다. 해적, 화물 약탈, 밀수, 현상금 사냥, 채굴, 무역, 구조가 있고, 비안전 구역에서 기습하거나 다른 사람의 배에 잠입하는 일도 있습니다. 이런 대결은 게임 규칙 안에 있고, 일부는 권장되기도 합니다.",
      "우주 해적이 될 수는 있습니다. 다만 부활 지점이나 안전 구역에서 배를 고의로 들이받는 일을 해적 놀이로 삼을 수는 없습니다.",
      "진짜 자유는 이유 없이 다른 사람의 기본적인 플레이를 망가뜨리기 전에 멈춥니다.",
      "이 함대는 악의적인 플레이를 부정합니다. 이것이 선입니다. 해적에게도 풍모가 있습니다. 테러 조직도, 이유 없는 난동도 아닙니다.",
    ],
    sites: {
      clt: { name: "Cheras Liberation Pirate Group", body: "CLT 조직 사이트입니다. 함대, 피드, 채팅이 여기에 있습니다." },
      rescue: { name: "CODE ZERO", body: "Star Citizen 의료 구조 네트워크입니다. 쓰러지면 신호를 보내고, 근무 중인 구조 대원이 응답할 수 있습니다." },
      index: { name: "StarIndex", body: "아이템, 함선, 장소, 시세를 찾고 장비와 화물 계획을 세울 수 있습니다." },
      livemap: { name: "SC LMW", body: "파티 방 실시간 지도입니다. 방에 들어가면 대원이 서로의 위치를 볼 수 있고, 지도에 자신의 위치를 표시할 수도 있습니다." },
      board: { name: "Star Citizen 게시판", body: "cltbbs의 Star Citizen 게시판입니다. 공략, 소식, 모집, 잡담이 올라옵니다." },
    },
  },
  ja: {
    seoTitle: "SCT について · 制作と関連サイト",
    description: "SCT は GuguguBear が制作しています。このページではプロジェクトの由来と、同じコミュニティで使われている Star Citizen のサイトを紹介します。",
    kicker: "このプロジェクト",
    title: "SCT は GuguguBear が制作しています",
    lead: "SCT は非公式の Star Citizen コンパニオンです。テレメトリは自分の PC に留まり、艦船操作は確認の後にだけ送られます。アプリは無料で、ソースも公開されています。",
    makerTitle: "連絡",
    makerBody: "要望や提案を歓迎します。公開ページにテレメトリのパスフレーズ、API キー、ペアリングコードを貼らないでください。",
    sitesTitle: "関連サイト",
    sitesLead: "これらのサイトは SCT とは別に運営されています。調べもの、救助、パーティの地図、雑談のときに開けます。",
    visit: "開く",
    communityAlt: "Star Citizen Made By The Community",
    unofficial: "これは非公式の Star Citizen ファンプロジェクトであり、Cloud Imperium および Roberts Space Industries グループとは関係ありません。",
    trademark: TRADEMARK,
    official: "Star Citizen 公式サイト",
    conductTitle: "行動規範",
    conductLead: "RSI の行動規範は、駐機場での故意の衝突や、不具合を使った嫌がらせを許していません。以下は、この艦隊が自由と一線をどう分けているかの説明です。",
    conductCite: "RSI の行動規範を見る",
    conduct: [
      "他人の船を故意に衝突させて壊すことは、海賊の戦術でも、普通のプレイヤー同士の戦いでもありません。今のゲームの隙間を使い、相手の時間を一方的に奪う行為です。船の再取得や装備の立て直しにも大きな手間がかかります。",
      "自由とは、宇宙でどう生きるかを自分で決めることです。海賊、積荷の強奪、密輸、賞金稼ぎ、採掘、交易、救助があり、非安全宙域での奇襲や他人の船への潜入もあります。これらはゲームの仕組みと規則の範囲内で、奨励されるものもあります。",
      "宇宙海賊になることはできます。ただし、復活地点や安全宙域で船を故意に衝突させることを海賊の遊びにはしません。",
      "本当の自由は、理由もなく他人の基本的なプレイ体験を壊す手前で止まります。",
      "この艦隊は悪意あるプレイを認めません。それが一線です。海賊にも矜持があります。テロ組織でも、ただの無茶でもありません。",
    ],
    sites: {
      clt: { name: "Cheras Liberation Pirate Group", body: "CLT 組織のサイトです。艦隊、フィード、チャットがここにあります。" },
      rescue: { name: "CODE ZERO", body: "Star Citizen の医療救助ネットワークです。倒れたらビーコンを送り、当番の救助者が応答できます。" },
      index: { name: "StarIndex", body: "アイテム、艦船、場所、相場を調べ、装備や貨物の計画もできます。" },
      livemap: { name: "SC LMW", body: "パーティ部屋のライブマップです。入室すると隊員同士の位置が見え、地図上に自分の位置を置くこともできます。" },
      board: { name: "Star Citizen 掲示板", body: "cltbbs の Star Citizen 板です。攻略、ニュース、募集、雑談が集まります。" },
    },
  },
  ru,
};
