# SCT (StarCitizenTools)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [Deutsch](README.de.md) · [한국어](README.ko.md) · **日本語** · [Русский](README.ru.md)

SCT は、Roberts Space Industries が公開している Star Citizen SDK / Telemetry API を基にした Star Citizen 向けの非公式コンパニオンです。リアルタイムのテレメトリ表示、ゲーム内オーバーレイ、プレイヤー自身が実行する現在許可された公式操作、ローカルまたはクラウドの AI 音声アシスタント、同じローカルネットワーク上のタブレット操作を提供します。

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games.

公式サイト: https://starcitizentools.app
予備サイト: https://sct.cltbbs.com
使い方: https://starcitizentools.app/ja/guide

## 制作: GuguguBear

SCT（StarCitizenTools）は **GuguguBear** が制作しています。

- Discord: https://discord.com/invite/nK3shTrhx4
- このプロジェクトについて: https://starcitizentools.app/ja/about

要望、機能の提案、意見を歓迎します。

## 関連サイト

これらのサイトは SCT とは別に運営されています。

- Cheras Liberation Pirate Group: https://spacexmod.com
- CODE ZERO: https://cz.cltbbs.com
- StarIndex: https://sci.cltbbs.com
- SC LMW: https://sclmw.cltbbs.com
- Star Citizen 掲示板: https://cltbbs.com/b/starcitizen

## プロジェクト声明

本プロジェクトは、Cloud Imperium Games / Roberts Space Industries の現行開発者条項、Star Citizen Developer Terms and Licence、および RSI Terms of Service にある第三者ツール要件に従って作られた SDK コンパニオンです。

- 本プロジェクトは無料、非商用、オープンソースです。上記条項を守る範囲で、閲覧、学習、二次開発ができます。
- RSI が第三者に提供するローカル Telemetry インターフェースだけを使います。ゲームファイルを変更せず、許可されていないデータを読まず、プレイを自動化しません。
- テレメトリ表示はゲーム状態に合わせて自動更新されることがあります。艦船操作は、プレイヤーがクリック、長押し、または確認した後にだけ送信されます。AI は操作を提案できるだけであり、自分では実行できません。
- ゲームが現在一覧に出し、公式インターフェースが許可している操作だけを実行します。インターフェースが提供しない機能を作り出したり回避したりしません。
- ツール、文書、すべての機能は無料のままです。料金、広告、スポンサー制限、有料セット、強制購入はありません。
- 独自の名称 SCT / StarCitizenTools を使います。RSI、CIG、Star Citizen のロゴ、公式アート、公式名称を本プロジェクトのブランドには使いません。
- 「について」ページには、RSI ファンキットの公式 Star Citizen Made By The Community マークと、非公式であることの説明、必要な商標表示を置きます。このマークは SCT のブランドではありません。
- 二次開発や公開フォークは、非公式かつ独立であることの表示と、同じ無料・プレイヤー操作の要件を維持する必要があります。フォークは新しい名前を使い、Star Citizen SDK や Telemetry Viewer をフォーク名にしないでください。
- このリポジトリに含まれる Star Citizen SDK 資料は、引き続き `vendor/starcitizen-sdk/LICENSE` の対象です。SDK 資料の受領者は RSI から該当ライセンスを直接受け取ります。本プロジェクトは、それらの RSI 資料に矛盾する制限を追加しません。

Star Citizen、Squadron 42、Roberts Space Industries、Cloud Imperium Games および関連名称は、それぞれの権利者に帰属します。本プロジェクトは、それらの権利者と所属、許諾、支援の関係にありません。

## 機能と制限

- ゲームのローカルテレメトリサービスへ接続（既定 `127.0.0.1:2942`）
- 飛行、艦船、パイロット、契約のリアルタイム計器
- ゲーム内オーバーレイ。パネル、コンパクト、ホロ、飛行バーを選べる
- お気に入りはホイール、ダイヤル、分類ポップアップで開ける。ホイールとダイヤルは留めた項目を出し、ポップアップは現在の操作を分類して全部出す
- HUD 設定は画面ごとに分かれる。見た目が複数ある画面だけ切り替えでき、カードからその場で確認できる
- ゲームが現在許可している公式操作だけを実行
- ローカルの OpenAI 互換エンドポイント、またはプレイヤーが設定したクラウドエンドポイントによる AI アシスタント
- 音声入力と返答の読み上げ
- ゲームがないときのデモモード
- プレイヤーが有効にした後、同じローカルネットワーク上のタブレットやスマートフォンがペアリングコードでテレメトリを見て、現在使える操作を実行できる
- スマホとタブレット向けの Android APK は公式サイトからダウンロードできます。PC に表示されたアドレスもブラウザで開けます

本プロジェクトは、公式インターフェースが提供しない情報、たとえば付近のプレイヤー一覧、他プレイヤーのロック状態、公開されていない戦闘操作を提供できません。Telemetry API はゲームのバージョンによって変わることがあります。

## データ

- テレメトリは既定でプレイヤー自身のコンピューター内に留まります。
- プレイヤーが LAN 操作を有効にし、ペアリングを完了した後にだけ、ペアリング済みの周辺機器がそのローカルネットワーク内で現在のテレメトリを見て、プレイヤーが実行した操作を送れます。
- プレイヤーがクラウド AI へのテレメトリ要約送信を許可した後にだけ、クラウドモードが現在の状態要約を含めます。
- クラウド API キー、ゲームのテレメトリパスフレーズ、ペアリングコードはプレイヤーのコンピューターにだけ保存され、このリポジトリには書き込まれません。
- 本プロジェクトはプレイヤーデータを販売、集計、広告分析に使いません。

サポートと不具合報告は、このリポジトリの GitHub Issues へお願いします。公開ページにテレメトリパスフレーズ、API キー、ペアリングコードを貼らないでください。

## 使用前

1. ゲームで **Options > Comms, FOIP, VR & Head Tracking** を開く
2. **Game Telemetry** を Yes にする
3. 操作を実行する場合は **Game Telemetry Actions** を Yes にする
4. **Game Telemetry Passphrase** を SCT にコピーする

オーバーレイはボーダーレスまたはウィンドウ表示で最もよく動作します。排他フルスクリーンでは隠れることがあります。

インストールまたは使用の前に、この節と上のプロジェクト声明を読み、このツールが何をするか、何ができないか、データがどう使われるかを確認してください。

## 自動更新

デスクトップアプリはオープンソースのリポジトリのリリースから新しいバージョンを確認します。

`https://github.com/GuguguBear/SCT/releases/latest/download/latest.json`

古いインストールは引き続き `https://github.com/GuguguBear/SCT-releases` を確認します。まだ上げていないクライアントが更新できるよう、このリポジトリはしばらく公開のままにします。新しい版へ移ったあとの更新は、オープンソースのリポジトリから受け取ります。

スマホとタブレット向けの Android APK は公式サイトからダウンロードできます。スマホやタブレットのブラウザで PC に表示されたアドレスを開いてペアリングする方法も使えます。APK には、現時点で独自の自動更新はありません。画面はコンピューター上の SCT がローカルネットワーク経由で提供します。デスクトップアプリを更新した後、画面を開き直すと新しい画面が表示されます。APK 本体は新しいバージョンを入れ直す必要があります。

新しいバージョンを公開するときは、次のコマンドを実行します。スクリプトが先にバージョンを上げます。上げないと、インストール済みの旧プログラムは更新されません。

```powershell
.\publish-update.ps1 -Notes "更新内容"
```

署名用の秘密鍵はローカルに置き、リポジトリへ入れないでください。失うと、インストール済みクライアントは以後の更新を検証できません。

## 開発

```bash
npm install
npm run tauri dev
```

デスクトップアプリとタブレット APK をビルドします。完成したパッケージは `release\` にまとまります:

```powershell
.\build.ps1
```

## ライセンス

- SCT 自身のコードと文書は無料で提供し、非商用の Star Citizen 関連用途に限ります。
- 二次開発では、この声明、非公式であることの表示、SDK ライセンスと NOTICE を残す必要があります。
- Star Citizen SDK 資料は Star Citizen Developer Terms and Licence に従います。`vendor/starcitizen-sdk/LICENSE`、`NOTICE`、`TRADEMARKS.md` を参照してください。
