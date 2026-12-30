# SCT (StarCitizenTools)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [Deutsch](README.de.md) · **한국어** · [日本語](README.ja.md) · [Русский](README.ru.md)

SCT는 Roberts Space Industries가 공개한 Star Citizen SDK / Telemetry API를 바탕으로 만든 Star Citizen용 비공식 동반 프로그램입니다. 실시간 텔레메트리 표시, 게임 오버레이, 플레이어가 직접 실행하는 현재 허용된 공식 동작, 로컬 또는 클라우드 AI 음성 도우미, 같은 로컬 네트워크의 태블릿 제어를 제공합니다.

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games.

공식 사이트: https://starcitizentools.app
예비 사이트: https://sct.cltbbs.com
사용 안내: https://starcitizentools.app/ko/guide

## 제작: GuguguBear

SCT(StarCitizenTools)는 **GuguguBear**가 제작했습니다.

- Discord: https://discord.com/invite/nK3shTrhx4
- 소개: https://starcitizentools.app/ko/about

요청, 기능 아이디어, 제안을 환영합니다.

## 관련 사이트

아래 사이트는 SCT와 따로 운영됩니다.

- Cheras Liberation Pirate Group: https://spacexmod.com
- CODE ZERO: https://cz.cltbbs.com
- StarIndex: https://sci.cltbbs.com
- SC LMW: https://sclmw.cltbbs.com
- Star Citizen 게시판: https://cltbbs.com/b/starcitizen

## 프로젝트 선언

이 프로젝트는 Cloud Imperium Games / Roberts Space Industries의 현행 개발자 약관, Star Citizen Developer Terms and Licence, 그리고 RSI Terms of Service의 서드파티 도구 요구를 따라 만든 SDK 동반 프로그램입니다.

- 이 프로젝트는 무료, 비상업, 오픈소스입니다. 위 약관을 지키는 범위에서 읽고, 배우고, 2차 개발할 수 있습니다.
- RSI가 서드파티에 제공한 로컬 Telemetry 인터페이스만 사용합니다. 게임 파일을 수정하지 않고, 허가되지 않은 데이터를 읽지 않으며, 플레이를 자동화하지 않습니다.
- 텔레메트리 표시는 게임 상태에 따라 자동으로 갱신될 수 있습니다. 모든 함선 동작은 플레이어가 클릭, 길게 누르기 또는 확인한 뒤에만 전송됩니다. AI는 동작을 제안할 수만 있고 스스로 실행할 수 없습니다.
- 게임이 현재 나열하고 공식 인터페이스가 허용하는 동작만 실행합니다. 인터페이스가 제공하지 않는 기능은 만들어 내거나 우회하지 않습니다.
- 도구, 문서, 모든 기능은 무료로 유지됩니다. 요금, 광고, 후원 장벽, 유료 묶음, 강제 구매가 없습니다.
- 자체 이름 SCT / StarCitizenTools를 사용합니다. RSI, CIG, Star Citizen의 로고, 공식 아트, 공식 이름을 이 프로젝트의 브랜드로 사용하지 않습니다.
- 소개 페이지에는 RSI 팬 키트의 공식 Star Citizen Made By The Community 표시와 비공식 안내, 필수 상표 고지를 함께 둡니다. 이 표시는 SCT의 브랜드가 아닙니다.
- 2차 개발이나 공개 포크는 비공식·독립 표시와 같은 무료 및 플레이어 제어 요구를 계속 지켜야 합니다. 포크는 새 이름을 사용하고, Star Citizen SDK 또는 Telemetry Viewer를 포크 이름으로 쓰지 마십시오.
- 이 저장소에 포함된 Star Citizen SDK 자료는 계속 `vendor/starcitizen-sdk/LICENSE`의 적용을 받습니다. SDK 자료의 수신자는 RSI로부터 해당 허가를 직접 받습니다. 이 프로젝트는 그 RSI 자료에 충돌하는 제한을 추가로 두지 않습니다.

Star Citizen, Squadron 42, Roberts Space Industries, Cloud Imperium Games 및 관련 이름은 해당 권리자에게 있습니다. 이 프로젝트는 그 권리자와 소속, 허가, 지원 관계가 없습니다.

## 기능과 제한

- 게임의 로컬 텔레메트리 서비스에 연결(기본값 `127.0.0.1:2942`)
- 비행, 함선, 조종사, 계약의 실시간 계기
- 게임 오버레이. 패널, 컴팩트, 홀로, 비행 가로줄을 고를 수 있음
- 즐겨찾기는 휠, 다이얼, 분류 팝업으로 열 수 있음. 휠과 다이얼은 고정한 즐겨찾기를 보여 주고, 팝업은 현재 동작을 분류별로 모두 보여 줌
- HUD 설정은 화면별로 나뉨. 모양이 여러 개인 화면만 스타일을 바꿀 수 있고, 카드에서 바로 미리볼 수 있음
- 게임이 현재 허용하는 공식 동작만 실행
- 로컬 OpenAI 호환 주소 또는 플레이어가 설정한 클라우드 주소를 통한 AI 도우미
- 음성 입력과 답변 읽기
- 게임이 없을 때 사용할 수 있는 데모 모드
- 플레이어가 켠 뒤, 같은 로컬 네트워크의 태블릿이나 휴대폰이 페어링 코드로 텔레메트리를 보고 현재 가능한 동작을 실행할 수 있음
- 휴대폰과 태블릿용 Android APK는 웹사이트에서 받을 수 있습니다. PC에 표시된 주소도 브라우저로 열 수 있습니다

이 프로젝트는 공식 인터페이스가 주지 않는 정보, 예를 들어 주변 플레이어 목록, 다른 플레이어의 조준 상태, 공개되지 않은 전투 제어를 제공할 수 없습니다. Telemetry API는 게임 버전에 따라 바뀔 수 있습니다.

## 데이터

- 텔레메트리는 기본적으로 플레이어 자신의 컴퓨터에만 남습니다.
- 플레이어가 LAN 제어를 켜고 페어링을 마친 뒤에만, 페어링된 주변 기기가 그 로컬 네트워크에서 현재 텔레메트리를 보고 플레이어가 실행한 동작을 보낼 수 있습니다.
- 플레이어가 클라우드 AI에 텔레메트리 요약 전송을 허용한 뒤에만 클라우드 모드가 현재 상태 요약을 포함합니다.
- 클라우드 API 키, 게임 텔레메트리 암호, 페어링 코드는 플레이어 컴퓨터에만 저장되며 이 저장소에 기록되지 않습니다.
- 이 프로젝트는 플레이어 데이터를 판매하거나 모으거나 광고 분석에 사용하지 않습니다.

지원과 문제 신고: 이 저장소의 GitHub Issues로 남겨 주세요. 공개 페이지에 텔레메트리 암호, API 키, 페어링 코드를 붙여 넣지 마십시오.

## 사용 전

1. 게임에서 **Options > Comms, FOIP, VR & Head Tracking**을 엽니다
2. **Game Telemetry**를 Yes로 설정합니다
3. 동작 실행이 필요하면 **Game Telemetry Actions**를 Yes로 설정합니다
4. **Game Telemetry Passphrase**를 SCT에 복사합니다

오버레이는 테두리 없는 창 또는 창 모드에서 가장 잘 동작합니다. 전체 화면 독점 모드는 오버레이를 가릴 수 있습니다.

설치하거나 사용하기 전에 이 절과 위의 프로젝트 선언을 읽고, 이 도구가 무엇을 하는지, 어떤 제한이 있는지, 데이터가 어떻게 쓰이는지 확인하십시오.

## 자동 업데이트

데스크톱 프로그램은 오픈 소스 저장소의 릴리스에서 새 버전을 확인합니다.

`https://github.com/GuguguBear/SCT/releases/latest/download/latest.json`

이전 설치본은 계속 `https://github.com/GuguguBear/SCT-releases`에서 업데이트를 확인합니다. 아직 올리지 않은 클라이언트가 업데이트할 수 있도록 이 저장소는 한동안 공개로 둡니다. 새 버전으로 올라간 뒤에는 이후 업데이트를 오픈 소스 저장소에서 받습니다.

휴대폰과 태블릿용 Android APK는 웹사이트에서 받을 수 있습니다. 휴대폰이나 태블릿 브라우저로 PC에 표시된 주소를 열고 페어링하는 방법도 그대로 쓸 수 있습니다. APK에는 아직 별도의 자동 업데이트가 없습니다. 페이지는 컴퓨터의 SCT가 로컬 네트워크로 제공합니다. 데스크톱 프로그램을 업데이트한 뒤 페이지를 다시 열면 새 페이지가 보입니다. APK 자체는 새 버전을 다시 설치해야 합니다.

새 버전을 게시하려면 아래 명령을 실행합니다. 스크립트가 먼저 버전을 올리며, 그렇지 않으면 설치된 이전 프로그램이 업데이트를 받지 않습니다.

```powershell
.\publish-update.ps1 -Notes "업데이트 설명"
```

서명 개인 키는 로컬 컴퓨터에만 두고 저장소에 올리지 마십시오. 잃어버리면 설치된 클라이언트가 이후 업데이트를 검증할 수 없습니다.

## 개발

```bash
npm install
npm run tauri dev
```

데스크톱 프로그램과 태블릿 APK를 빌드합니다. 완성된 패키지는 `release\`에 모입니다:

```powershell
.\build.ps1
```

## 라이선스

- SCT 자체 코드와 문서는 무료로 제공되며, 비상업적인 Star Citizen 관련 용도로만 사용합니다.
- 2차 개발은 이 선언, 비공식 안내, SDK 라이선스와 NOTICE를 유지해야 합니다.
- Star Citizen SDK 자료는 Star Citizen Developer Terms and Licence를 따릅니다. `vendor/starcitizen-sdk/LICENSE`, `NOTICE`, `TRADEMARKS.md`를 보십시오.
