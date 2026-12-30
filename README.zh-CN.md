# SCT（StarCitizenTools）

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [Deutsch](README.de.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md)

SCT 是面向《Star Citizen》的第三方伴随程序，基于 Roberts Space Industries 公布的 Star Citizen SDK / Telemetry API 制作。它提供实时遥测显示、游戏覆盖层、由玩家主动触发的官方允许动作、本地或云端 AI 语音助手，以及局域网平板控制。

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games.

官网：https://starcitizentools.app
备用站：https://sct.cltbbs.com
使用说明：https://starcitizentools.app/guide

## 制作与反馈

本项目由 **GuguguBear** 制作。

- QQ群：`1137174074`
- 关于：https://starcitizentools.app/about

欢迎提出需求、功能建议和其他意见。

## 相关站点

这些站点和 SCT 分开维护。

- 切拉斯解放盗贼团：https://spacexmod.com
- 零号急救：https://cz.cltbbs.com
- 星港索引：https://sci.cltbbs.com
- SC LMW 星图：https://sclmw.cltbbs.com
- 星际公民讨论区：https://cltbbs.com/b/starcitizen

## 项目声明

本项目是严格依据 Cloud Imperium Games / Roberts Space Industries 现行开发者条款、Star Citizen Developer Terms and Licence，以及 RSI Terms of Service 中与第三方工具相关的要求制作的 SDK 伴随程序。

- 本项目免费、非商业、开源。欢迎在遵守上述条款的前提下阅读、学习和二次开发。
- 本项目只使用 RSI 明确提供给第三方的本机 Telemetry 接口，不修改游戏文件，不读取未授权数据，不自动化游玩。
- 遥测显示可以随游戏状态自动更新。任何舰船动作都必须由玩家主动点击、长按或确认后才会发送。AI 只能提议，不能自行执行。
- 只触发游戏当前列出、且官方接口允许的动作。接口未提供的功能，本项目不会自行编造或绕过。
- 工具、文档和全部功能保持免费。不收费，不设广告、赞助墙、付费捆绑或强制购买。
- 使用自有名称 SCT / StarCitizenTools。不使用 RSI、CIG 或 Star Citizen 的标志、官方美术或官方名称作为本项目品牌。
- 关于页展示 RSI 粉丝包中的官方 Star Citizen Made By The Community 社区标，并附上非官方说明和规定的商标声明。该标志不作为 SCT 的品牌。
- 二次开发或公开分支必须继续标明非官方、独立，并遵守同一套免费与玩家控制要求。分支请使用新的名称，不要使用 Star Citizen SDK 或 Telemetry Viewer 作为分支名。
- 仓库中随附的 Star Citizen SDK 材料仍受 `vendor/starcitizen-sdk/LICENSE` 约束。SDK 材料的接收者直接从 RSI 获得相应许可。本项目不对这些 RSI 材料另行施加冲突限制。

Star Citizen, Squadron 42, Roberts Space Industries, Cloud Imperium Games 及相关名称为其权利人所有。本项目与这些权利人没有隶属、授权或支持关系。

## 功能与限制

- 连接游戏本机遥测服务（默认 `127.0.0.1:2942`）
- 实时仪表：飞行、舰船、飞行员、合同
- 游戏覆盖层，可换面板、紧凑、全息或飞行横条
- 我的最爱可用滚轮、转盘或分类弹窗。滚轮和转盘显示钉住的最爱；弹窗按分类列出当前全部动作
- HUD 设置按界面分成卡片，有多种样子的可以换款式，点预览就能看到实际效果
- 仅触发游戏当前开放的官方允许动作
- AI 助手：本地 OpenAI 兼容接口，或由玩家自行配置的云端接口
- 语音输入与回复朗读
- 无游戏时可用演示模式
- 玩家开启后，同一局域网内的平板或手机可通过配对码查看遥测并触发当前可用动作
- 面向手机和平板的 Android APK 可从官网下载。也可以继续用浏览器打开电脑显示的地址

本项目不能提供官方接口没有给出的信息，例如附近玩家名单、他人锁定状态或未开放的战斗控制。Telemetry API 可能随游戏版本变化。

## 数据说明

- 遥测默认只留在玩家自己的电脑上。
- 只有玩家打开局域网控制并完成配对后，已配对的本机周边设备才能在该局域网内看到当前遥测，并发送玩家主动触发的动作。
- 只有玩家打开“允许向云端 AI 发送遥测摘要”后，云端模式才会带上当前状态摘要。
- 云端 API Key、游戏遥测口令和配对码只保存在玩家本机，不写入本仓库。
- 本项目不出售、汇总或用于广告分析玩家数据。

支持与问题反馈：通过本仓库的 GitHub Issues 提出。请勿在公开页面粘贴遥测口令、API Key 或配对码。

## 使用前

1. 在游戏中打开 **Options > Comms, FOIP, VR & Head Tracking**
2. 将 **Game Telemetry** 设为 Yes
3. 如需动作触发，将 **Game Telemetry Actions** 设为 Yes
4. 复制 **Game Telemetry Passphrase** 到 SCT

覆盖层在无边框窗口或窗口化时效果最好。独占全屏可能挡住覆盖层。

安装或使用前请阅读本节和上面的项目声明，确认本工具做什么、有哪些限制，以及数据如何使用。

## 自动更新

电脑端程序从开源仓库的发布页检查新版本：

`https://github.com/GuguguBear/SCT/releases/latest/download/latest.json`

旧版本仍会从 `https://github.com/GuguguBear/SCT-releases` 检查更新。过渡期内这个仓库会继续保留，方便尚未升级的客户端更新。升到新版本后，后续更新改从开源仓库获取。

面向手机和平板的 Android APK 可从官网下载。也可以继续用手机或平板的浏览器打开电脑显示的地址并配对。APK 目前没有单独的自动更新。页面由电脑上的 SCT 通过局域网提供，更新电脑端程序后，重新打开即可看到新页面。APK 外壳本身需要重新安装新版本。

发布新版本时直接运行下面的命令。脚本会先把版本号升高，否则已安装的旧程序不会更新：

```powershell
.\publish-update.ps1 -Notes "更新说明"
```

签名私钥保存在本机，不要提交到仓库。丢失后，已安装的客户端将无法验证后续更新。

## 开发

```bash
npm install
npm run tauri dev
```

构建电脑端和平板 APK。打包结果统一放到 `release\`：

```powershell
.\build.ps1
```

## 许可

- SCT 自有代码和文档免费提供，仅用于非商业的 Star Citizen 相关用途。
- 二次开发须保留本声明、非官方说明，以及 SDK 许可与 NOTICE。
- Star Citizen SDK 材料遵循 Star Citizen Developer Terms and Licence，见 `vendor/starcitizen-sdk/LICENSE`、`NOTICE` 和 `TRADEMARKS.md`。
