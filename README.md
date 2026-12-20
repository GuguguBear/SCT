# SCT（StarCitizenTools）

SCT 是面向《Star Citizen》的非官方桌面工具，提供实时遥测仪表、游戏覆盖层、可确认的动作触发，以及本地/云端 AI 语音助手。

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games.

## 功能

- 连接游戏本机遥测服务（默认 `127.0.0.1:2942`）
- 实时仪表：飞行、舰船、飞行员、合同
- 游戏覆盖层
- 仅在玩家确认后触发官方允许的非战斗动作
- AI 助手：本地 OpenAI 兼容接口（如 Ollama）或云端接口
- 语音输入与回复朗读
- 无游戏时可用演示模式

## 使用前

1. 在游戏中打开 **Options > Comms, FOIP, VR & Head Tracking**
2. 将 **Game Telemetry** 设为 Yes
3. 如需动作触发，将 **Game Telemetry Actions** 设为 Yes
4. 复制 **Game Telemetry Passphrase** 到 SCT

覆盖层在无边框窗口或窗口化时效果最好。独占全屏可能挡住覆盖层。

## 自动更新

源码仓库是私人的。客户端从公开更新通道检查新版本：

`https://github.com/GuguguBear/SCT-releases/releases/latest/download/latest.json`

发布新版本时先提高 `package.json`、`src-tauri/tauri.conf.json` 和 `src-tauri/Cargo.toml` 中的版本号，再运行：

```powershell
.\publish-update.ps1 -Notes "更新说明"
```

签名私钥保存在本机 `%USERPROFILE%\.tauri\sct.key`，不要提交到仓库。丢失后，已安装的客户端将无法验证后续更新。

## 开发

```bash
npm install
npm run tauri dev
```

构建：

```bash
npm run tauri build
```

## 许可与数据

- 本工具免费、非商业。
- 遥测默认留在本机。只有你打开“允许向云端 AI 发送遥测摘要”后，云端模式才会带上当前状态。
- 游戏动作必须由你点击或确认，AI 只能提议，不能自行执行。
- 所使用的 Star Citizen SDK 材料遵循 Star Citizen Developer Terms and Licence，见 `vendor/starcitizen-sdk/LICENSE`。
