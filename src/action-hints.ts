import { actionLabel, categoryLabel, getLang } from "./i18n";

type HintLang = "zh-CN" | "zh-TW" | "en" | "de" | "ko" | "ja" | "ru";

const HOLD: Record<HintLang, string> = {
  "zh-CN": "这个动作可以按住。",
  "zh-TW": "這個動作可以按住。",
  en: "This action can be held.",
  de: "Diese Aktion kann gehalten werden.",
  ko: "이 동작은 누르고 있을 수 있습니다.",
  ja: "この操作は長押しできます。",
  ru: "Это действие можно удерживать.",
};

const DRAG: Record<HintLang, string> = {
  "zh-CN": "拖到上方「我的最爱」即可固定。",
  "zh-TW": "拖到上方「我的最愛」即可固定。",
  en: "Drag it to Favorites at the top to keep it there.",
  de: "Ziehen Sie sie nach oben zu Favoriten, um sie dort zu behalten.",
  ko: "위쪽 즐겨찾기로 끌어다 놓으면 고정됩니다.",
  ja: "上の「お気に入り」へドラッグすると残せます。",
  ru: "Перетащите вверх в «Избранное», чтобы закрепить.",
};

function lang(): HintLang {
  const current = getLang();
  if (current === "zh-TW" || current === "en" || current === "de" || current === "ko" || current === "ja" || current === "ru") return current;
  return "zh-CN";
}

function specific(id: string): string | null {
  const L = lang();
  const table: Record<string, Record<HintLang, string>> = {
    v_lights: {
      "zh-CN": "切换舰船外部灯光。点一下打开，再点一下关闭。",
      "zh-TW": "切換艦船外部燈光。點一下打開，再點一下關閉。",
      en: "Toggle the ship exterior lights. Click once to turn them on, again to turn them off.",
      de: "Schaltet die Außenlichter um. Ein Klick an, der nächste aus.",
      ko: "함선 외부 조명을 전환합니다. 한 번 누르면 켜지고, 다시 누르면 꺼집니다.",
      ja: "艦船の外部ライトを切り替えます。一度押すと点き、もう一度押すと消えます。",
      ru: "Переключает внешние огни корабля. Нажатие включает, следующее выключает.",
    },
    v_toggle_landing_system: {
      "zh-CN": "放下或收起起落架。",
      "zh-TW": "放下或收起起落架。",
      en: "Deploy or retract the landing gear.",
      de: "Fahrwerk ausfahren oder einfahren.",
      ko: "착륙 장치를 내리거나 접습니다.",
      ja: "ランディングギアを出す、または格納します。",
      ru: "Выпускает или убирает шасси.",
    },
    v_toggle_qdrive_engagement: {
      "zh-CN": "启动或取消量子驱动。",
      "zh-TW": "啟動或取消量子驅動。",
      en: "Engage or cancel the quantum drive.",
      de: "Quantenantrieb einschalten oder abbrechen.",
      ko: "양자 드라이브를 켜거나 취소합니다.",
      ja: "量子ドライブを起動、または解除します。",
      ru: "Включает или отменяет квантовый двигатель.",
    },
    v_invoke_ping: {
      "zh-CN": "发出扫描脉冲。按住可以蓄力。",
      "zh-TW": "發出掃描脈衝。按住可以蓄力。",
      en: "Send a scan ping. Hold to charge it.",
      de: "Scan-Impuls senden. Halten lädt ihn auf.",
      ko: "스캔 핑을 보냅니다. 누르고 있으면 충전됩니다.",
      ja: "スキャンピングを送ります。長押しでチャージできます。",
      ru: "Посылает скан-импульс. Удержание заряжает его.",
    },
    v_self_destruct: {
      "zh-CN": "启动自毁。这是危险动作，点下去前请确认。",
      "zh-TW": "啟動自毀。這是危險動作，點下去前請確認。",
      en: "Start self-destruct. This is dangerous; confirm before you click.",
      de: "Selbstzerstörung starten. Das ist gefährlich, vorher prüfen.",
      ko: "자폭을 시작합니다. 위험한 동작이니 누르기 전에 확인하세요.",
      ja: "自爆を開始します。危険な操作なので、押す前に確認してください。",
      ru: "Запускает самоуничтожение. Это опасно, сначала убедитесь.",
    },
    v_eject: {
      "zh-CN": "弹射离座。确认周围安全后再用。",
      "zh-TW": "彈射離座。確認周圍安全後再用。",
      en: "Eject from the seat. Use only when it is safe.",
      de: "Aus dem Sitz ausschleusen. Nur wenn es sicher ist.",
      ko: "좌석에서 사출합니다. 안전할 때만 사용하세요.",
      ja: "座席から射出します。安全なときだけ使ってください。",
      ru: "Катапультирует из кресла. Только когда это безопасно.",
    },
  };
  return table[id]?.[L] ?? null;
}

function categoryHint(category: string, name: string): string {
  const L = lang();
  const cat = categoryLabel(category);
  const lines: Record<HintLang, string> = {
    "zh-CN": `${name}。属于${cat}，点一下就会向游戏发送这个动作。`,
    "zh-TW": `${name}。屬於${cat}，點一下就會向遊戲發送這個動作。`,
    en: `${name}. This is a ${cat} action. Click to send it to the game.`,
    de: `${name}. Gehört zu ${cat}. Ein Klick sendet die Aktion an das Spiel.`,
    ko: `${name}. ${cat} 동작입니다. 누르면 게임으로 전송됩니다.`,
    ja: `${name}。${cat}の操作です。押すとゲームへ送ります。`,
    ru: `${name}. Это действие из раздела «${cat}». Нажатие отправляет его в игру.`,
  };
  return lines[L];
}

export function actionHint(id: string, options: { holdable?: boolean; category?: string } = {}) {
  const name = actionLabel(id);
  const L = lang();
  const body = specific(id) ?? categoryHint(options.category ?? "", name);
  const hold = options.holdable ? ` ${HOLD[L]}` : "";
  return `${body}${hold} ${DRAG[L]}`.trim();
}

