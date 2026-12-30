# SCT（StarCitizenTools）

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [Deutsch](README.de.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md)

SCT 是面向《Star Citizen》的第三方伴隨程式，依據 Roberts Space Industries 公布的 Star Citizen SDK / Telemetry API 製作。它提供即時遙測顯示、遊戲覆蓋層、由玩家主動觸發的官方允許動作、本機或雲端 AI 語音助手，以及區域網路平板控制。

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games.

官網：https://starcitizentools.app
備用站：https://sct.cltbbs.com
使用說明：https://starcitizentools.app/zh-tw/guide

## 製作與回饋

本專案由 **GuguguBear** 製作。

- Discord：https://discord.com/invite/nK3shTrhx4
- 關於：https://starcitizentools.app/zh-tw/about

歡迎提出需求、功能建議和其他意見。

## 相關站點

這些站點和 SCT 分開維護。

- 切拉斯解放盜賊團：https://spacexmod.com
- 零號急救：https://cz.cltbbs.com
- 星港索引：https://sci.cltbbs.com
- SC LMW 星圖：https://sclmw.cltbbs.com
- 星際公民討論區：https://cltbbs.com/b/starcitizen

## 專案聲明

本專案是嚴格依據 Cloud Imperium Games / Roberts Space Industries 現行開發者條款、Star Citizen Developer Terms and Licence，以及 RSI Terms of Service 中與第三方工具相關的要求製作的 SDK 伴隨程式。

- 本專案免費、非商業、開源。歡迎在遵守上述條款的前提下閱讀、學習和二次開發。
- 本專案只使用 RSI 明確提供給第三方的本機 Telemetry 介面，不修改遊戲檔案，不讀取未授權資料，不自動化遊玩。
- 遙測顯示可以隨遊戲狀態自動更新。任何艦船動作都必須由玩家主動點擊、長按或確認後才會送出。AI 只能提議，不能自行執行。
- 只觸發遊戲目前列出、且官方介面允許的動作。介面未提供的功能，本專案不會自行編造或繞過。
- 工具、文件和全部功能保持免費。不收費，不設廣告、贊助牆、付費捆綁或強制購買。
- 使用自有名稱 SCT / StarCitizenTools。不使用 RSI、CIG 或 Star Citizen 的標誌、官方美術或官方名稱作為本專案品牌。
- 關於頁展示 RSI 粉絲包中的官方 Star Citizen Made By The Community 社群標，並附上非官方說明和規定的商標聲明。該標誌不作為 SCT 的品牌。
- 二次開發或公開分支必須繼續標明非官方、獨立，並遵守同一套免費與玩家控制要求。分支請使用新的名稱，不要使用 Star Citizen SDK 或 Telemetry Viewer 作為分支名。
- 倉庫中隨附的 Star Citizen SDK 材料仍受 `vendor/starcitizen-sdk/LICENSE` 約束。SDK 材料的接收者直接從 RSI 獲得相應許可。本專案不對這些 RSI 材料另行施加衝突限制。

Star Citizen、Squadron 42、Roberts Space Industries、Cloud Imperium Games 及相關名稱為其權利人所有。本專案與這些權利人沒有隸屬、授權或支援關係。

## 功能與限制

- 連接遊戲本機遙測服務（預設 `127.0.0.1:2942`）
- 即時儀表：飛行、艦船、飛行員、合約
- 遊戲覆蓋層，可換面板、緊湊、全息或飛行橫條
- 我的最愛可用滾輪、轉盤或分類彈窗。滾輪和轉盤顯示釘住的最愛；彈窗按分類列出目前全部動作
- HUD 設定按介面分成卡片，有多種樣子的可以換款式，點預覽就能看到實際效果
- 僅觸發遊戲目前開放的官方允許動作
- AI 助手：本機 OpenAI 相容介面，或由玩家自行設定的雲端介面
- 語音輸入與回覆朗讀
- 無遊戲時可用示範模式
- 玩家開啟後，同一區域網路內的平板或手機可透過配對碼查看遙測並觸發目前可用動作
- 支援手機和平板的 Android APK 可從官網下載。也可以繼續用瀏覽器打開電腦顯示的位址

本專案不能提供官方介面沒有給出的資訊，例如附近玩家名單、他人鎖定狀態或未開放的戰鬥控制。Telemetry API 可能隨遊戲版本變化。

## 資料說明

- 遙測預設只留在玩家自己的電腦上。
- 只有玩家開啟區域網路控制並完成配對後，已配對的本機周邊裝置才能在該區域網路內看到目前遙測，並送出玩家主動觸發的動作。
- 只有玩家開啟「允許向雲端 AI 傳送遙測摘要」後，雲端模式才會帶上目前狀態摘要。
- 雲端 API Key、遊戲遙測口令和配對碼只保存在玩家本機，不寫入本倉庫。
- 本專案不出售、彙總或用於廣告分析玩家資料。

支援與問題回報：透過本倉庫的 GitHub Issues 提出。請勿在公開頁面貼上遙測口令、API Key 或配對碼。

## 使用前

1. 在遊戲中開啟 **Options > Comms, FOIP, VR & Head Tracking**
2. 將 **Game Telemetry** 設為 Yes
3. 如需動作觸發，將 **Game Telemetry Actions** 設為 Yes
4. 複製 **Game Telemetry Passphrase** 到 SCT

覆蓋層在無邊框視窗或視窗化時效果最好。獨佔全螢幕可能擋住覆蓋層。

安裝或使用前請閱讀本節和上面的專案聲明，確認本工具做什麼、有哪些限制，以及資料如何使用。

## 自動更新

電腦端程式從開源倉庫的發布頁檢查新版本：

`https://github.com/GuguguBear/SCT/releases/latest/download/latest.json`

舊版本仍會從 `https://github.com/GuguguBear/SCT-releases` 檢查更新。過渡期內這個倉庫會繼續保留，方便尚未升級的用戶端更新。升到新版本後，後續更新改從開源倉庫取得。

支援手機和平板的 Android APK 可從官網下載。也可以繼續用手機或平板的瀏覽器打開電腦顯示的位址並配對。APK 目前沒有單獨的自動更新。頁面由電腦上的 SCT 透過區域網路提供，更新電腦端程式後，重新開啟即可看到新頁面。APK 外殼本身需要重新安裝新版本。

發布新版本時直接執行下面的命令。腳本會先把版本號升高，否則已安裝的舊程式不會更新：

```powershell
.\publish-update.ps1 -Notes "更新說明"
```

簽章私鑰保存在本機，不要提交到倉庫。遺失後，已安裝的用戶端將無法驗證後續更新。

## 開發

```bash
npm install
npm run tauri dev
```

建置電腦端和平板 APK。打包結果統一放到 `release\`：

```powershell
.\build.ps1
```

## 授權

- SCT 自有程式碼和文件免費提供，僅用於非商業的 Star Citizen 相關用途。
- 二次開發須保留本聲明、非官方說明，以及 SDK 許可與 NOTICE。
- Star Citizen SDK 材料遵循 Star Citizen Developer Terms and Licence，見 `vendor/starcitizen-sdk/LICENSE`、`NOTICE` 和 `TRADEMARKS.md`。
