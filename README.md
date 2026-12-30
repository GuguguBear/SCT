# SCT (StarCitizenTools)

**English** · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [Deutsch](README.de.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md)

SCT is an unofficial companion for Star Citizen, built on the Star Citizen SDK / Telemetry API published by Roberts Space Industries. It shows live telemetry, provides an in-game overlay, lets the player trigger currently allowed official actions, offers a local or cloud AI voice assistant, and can be controlled from a tablet on the same local network.

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games.

Official site: https://starcitizentools.app
Backup site: https://sct.cltbbs.com
Guide: https://starcitizentools.app/en/guide

## Made by GuguguBear

SCT (StarCitizenTools) is made by **GuguguBear**.

- Discord: https://discord.com/invite/nK3shTrhx4
- About: https://starcitizentools.app/en/about

Feature requests, ideas, and suggestions are welcome.

## Related sites

These sites are maintained separately from SCT.

- Cheras Liberation Pirate Group: https://spacexmod.com
- CODE ZERO rescue: https://cz.cltbbs.com
- StarIndex: https://sci.cltbbs.com
- SC LMW: https://sclmw.cltbbs.com
- Star Citizen board: https://cltbbs.com/b/starcitizen

## Project statement

This project is an SDK companion made to follow the current Cloud Imperium Games / Roberts Space Industries developer terms, the Star Citizen Developer Terms and Licence, and the third-party tool requirements in the RSI Terms of Service.

- The project is free, non-commercial, and open source. You may read, study, and build on it if you continue to follow those terms.
- It only uses the local Telemetry interface RSI provides to third parties. It does not modify game files, read unauthorized data, or automate play.
- Telemetry displays may update automatically with game state. Any ship action is sent only after the player clicks, holds, or confirms it. The AI may propose an action and cannot execute one by itself.
- Only actions the game currently lists, and that the official interface allows, can be triggered. Features the interface does not provide are not invented or bypassed.
- The tool, documentation, and all features stay free. There is no charge, advertising, sponsor wall, paid bundle, or required purchase.
- The project uses its own names, SCT and StarCitizenTools. It does not use RSI, CIG, or Star Citizen logos, official art, or official names as its brand.
- The About page shows the official Star Citizen Made By The Community mark from the RSI Fan Kit, with the unofficial notice and the required trademark notice. That mark is not the SCT brand.
- Forks and public derivatives must keep the unofficial, independent notice and the same free, player-controlled requirements. Use a new name. Do not use Star Citizen SDK or Telemetry Viewer as a fork name.
- Star Citizen SDK materials included in this repository remain under `vendor/starcitizen-sdk/LICENSE`. Recipients of those SDK materials receive the corresponding licence directly from RSI. This project does not add conflicting restrictions to those RSI materials.

Star Citizen, Squadron 42, Roberts Space Industries, Cloud Imperium Games, and related names belong to their owners. This project is not affiliated with, authorized by, or supported by those owners.

## Features and limits

- Connects to the game's local telemetry service (default `127.0.0.1:2942`)
- Live instruments for flight, ship, pilot, and contract
- In-game overlay with panel, compact, holo, and flight-strip styles
- Favorites can open as a wheel, dial, or categorized popup. The wheel and dial show pinned favorites; the popup lists every current action by category
- HUD settings are grouped by layer. Layers with more than one look can change style, and each card can preview the result
- Triggers only official actions the game currently allows
- AI assistant through a local OpenAI-compatible endpoint, or a cloud endpoint configured by the player
- Voice input and spoken replies
- Demo mode when the game is not running
- After the player enables it, a tablet or phone on the same local network can pair, view telemetry, and trigger currently available actions
- An Android APK for phones and tablets can be downloaded from the website. The address shown on the PC can still be opened in a browser

This project cannot provide information the official interface does not give, such as nearby player lists, other players' lock state, or combat controls that are not exposed. The Telemetry API may change with game versions.

## Data

- Telemetry stays on the player's own computer by default.
- Only after the player turns on LAN control and completes pairing can a paired nearby device on that local network see current telemetry and send actions the player triggers.
- Cloud mode includes a current status summary only after the player enables sharing a telemetry summary with cloud AI.
- Cloud API keys, the game telemetry passphrase, and the pairing code stay on the player's computer and are not stored in this repository.
- This project does not sell, aggregate, or use player data for advertising analysis.

Support and bug reports: open a GitHub Issue in this repository. Do not paste a telemetry passphrase, API key, or pairing code on a public page.

## Before use

1. In the game, open **Options > Comms, FOIP, VR & Head Tracking**
2. Set **Game Telemetry** to Yes
3. To trigger actions, set **Game Telemetry Actions** to Yes
4. Copy **Game Telemetry Passphrase** into SCT

The overlay works best in borderless or windowed mode. Exclusive fullscreen may cover it.

Read this section and the project statement before installing or using the tool, so you know what it does, what it cannot do, and how data is used.

## Automatic updates

The desktop app checks for new versions from the open-source repository releases:

`https://github.com/GuguguBear/SCT/releases/latest/download/latest.json`

Older installs still check `https://github.com/GuguguBear/SCT-releases`. That repository stays public for a while so those clients can update. After they move to a newer build, later updates come from the open-source repository.

An Android APK for phones and tablets can be downloaded from the website. The address shown on the PC can still be opened in a phone or tablet browser and paired. The APK does not currently have its own automatic update. The page is served by SCT on the computer over the local network. After the desktop app is updated, reopening the page shows the new page. The APK shell itself needs a new install.

To publish a new version, run the command below. The script raises the version first, because installed clients ignore an update whose version is not higher:

```powershell
.\publish-update.ps1 -Notes "Update notes"
```

The signing private key stays on the local machine and must not be committed. If it is lost, installed clients cannot verify later updates.

## Development

```bash
npm install
npm run tauri dev
```

Build the desktop app and tablet APK. Finished packages are written to `release\`:

```powershell
.\build.ps1
```

## Licence

- SCT's own code and documentation are provided free of charge, only for non-commercial Star Citizen related use.
- Derivatives must keep this statement, the unofficial notice, and the SDK licence and NOTICE.
- Star Citizen SDK materials follow the Star Citizen Developer Terms and Licence. See `vendor/starcitizen-sdk/LICENSE`, `NOTICE`, and `TRADEMARKS.md`.
