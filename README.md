# nexus-companion

Even G2 向けのコンパニオンプラグインです。ローカル環境の情報を Even Realities グラス上から参照するための Even Hub アプリとして開発します。

本リポジトリは TypeScript + Vite で構成され、[`@evenrealities/even_hub_sdk`](https://www.npmjs.com/package/@evenrealities/even_hub_sdk) を用いて Even App との橋渡しを行います。

## 開発

```bash
npm install
npm run dev
npm run build
```

Node.js 20 系を使用してください（`.nvmrc` 参照）。

## 環境変数

ビルド時に Vite が読み込む環境変数です。`.env` ファイルまたはシェルで設定します。

| 変数 | デフォルト | 用途 |
|------|-----------|------|
| `VITE_CHARGE_SERVER_URL` | `http://localhost:8088` | charge_server（日記・消費進捗） |
| `VITE_GHDAG_UI_URL` | `http://localhost:8080` | ghdag_ui（タスク集計） |

**実機（Even G2）向け** は開発 PC の LAN IP を指定してください。グラス経由の Even Hub アプリから localhost には到達できません。

```bash
# 例: 開発 PC の IP が 192.168.1.42 の場合
VITE_CHARGE_SERVER_URL=http://192.168.1.42:8088 \
VITE_GHDAG_UI_URL=http://192.168.1.42:8080 \
npm run build
```

サーバ側の起動方法は nexus リポジトリ [Issue #1614](https://github.com/sumipan/nexus/issues/1614) を参照してください（`charge_server` を `0.0.0.0:8088`、`ghdag_ui` を `0.0.0.0:8080` で起動）。

## ビュー切替

2 ビュー構成です。デフォルトは **ステータス表示**（LLM usage + issuesmith キュー + ghdag タスク集計）。

- 右テンプル **シングルタップ** で ステータス表示 ⇄ メッセージ表示 をトグル
- 新着メッセージを検知すると自動的に **メッセージ表示** へ切り替わります
- メッセージ表示は **30 秒** 経過でステータス表示へ自動で戻ります（手動タップで開いた場合も同様）
- メッセージは受信した内容を次のメッセージが来るまで表示し続けます

## iPhone 側の表示

Even アプリでプラグインを開くと、iPhone の画面に次の 2 つが出ます。

- **メッセージ（起動後に受信）**: 起動してから受け取ったメッセージを新しい順に全文で並べます（最大 100 件）。グラスを着けていない間に届いたものを後から読むためのものです。メモリに持つだけなので、アプリを再起動すると消えます
- **ログ**: 起動の各段階と `/events` の接続状態

### ステータス表示の項目

| 行 | 内容 | データ源 |
|----|------|---------|
| Claude wk / Claude 5h | Claude 週次・5 時間枠の使用率バー | `/usage-data.json` |
| Cursor Au / Cursor Ap | Cursor Auto・API の使用率バー | `/usage-data.json` |
| Codex 5h / Codex wk | Codex 5 時間枠・週次の使用率バー（`codex` が応答に含まれる場合のみ） | `/usage-data.json` |
| キュー行 | `Q #N phase > …`（先頭 3 件、超過は `(+N)`）。空なら `Q -` | `/issuesmith/queue` |
| 状態行 | `run engine#issue` / `pause engine~HH:MM` / `HALT` / `idle` | `/issuesmith/queue` |
| ghdag 集計 | 実行中 / 待機中 / 完了 / 失敗 | `/ghdag/rows` |

## Update mechanism

The display subscribes to charge_server `GET /events` (SSE). A single connection is opened at startup and the 4 event types `message` / `usage` / `rows` / `queue` are fanned out to each view (updates land within about 1-2 seconds).

- The subscription transport is chosen in order: `EventSource`, then a `fetch` stream. The `fetch` stream reconnects 3 seconds after a disconnect
- **While connected**, no polling of `/message` / `/ghdag/rows` etc. is performed
- **While disconnected** (connect failure / dropped), or where neither transport is available, a fallback poll every **60 seconds** fetches from the existing endpoints
- On returning to the foreground (`visibilitychange` / SDK launch source / `FOREGROUND_ENTER_EVENT`), it reconnects if disconnected and fetches each view once

## `.ehpk` ビルド & サイドロード

Even Hub への配布には `app.json` マニフェストと `.ehpk` パッケージが必要です。

### 1. マニフェスト作成（初回のみ）

```bash
npx evenhub init
```

`app.json` を編集し、`permissions` に LAN 向け `network` を追加してください（`whitelist` は空配列 `[]` で LAN 全体を許可できます）。

### 2. ビルド & パッケージング

```bash
npm run build:ehpk
```

`dist/` をビルドし、`nexus-companion.ehpk` を生成します。内部では `evenhub pack app.json dist -o nexus-companion.ehpk` を実行しています。

### 3. サイドロード

1. ビルド済み `dist/` を LAN 内 HTTP サーバで公開する

   ```bash
   npx serve dist/ --listen 3000
   ```

2. 公開 URL を QR コード化する（URL は環境ごとに異なるため、都度生成する）

   ```bash
   npx qrcode-terminal "http://192.168.1.42:3000"
   ```

3. Even G2 とペアリング済みスマホの Even Hub アプリで QR をスキャンしてサイドロードする

## 既知の制約

- **LAN 限定**: サーバは同一 LAN 内の HTTP のみ。インターネット経由の接続は想定していない
- **表示専用**: グラス上からメッセージ・消費量を変更する API は呼ばない

## エラー表示

サーバ未起動や LAN 接続失敗時、各ビューは以下のメッセージを表示します。

| ビュー | エラーメッセージ |
|--------|----------------|
| メッセージ | 「サーバに接続できません」 |
| ステータス | 「進捗データ取得失敗」「queue: offline」「ghdag UI に接続できません」 |

## スクリーンショット

### シミュレータ起動手順

```bash
# nexus 側（charge_server + ghdag_ui）
overmind start -l charge_server,ghdag_ui

# nexus-companion 側
npm install && npm run build
npm run preview -- --host 127.0.0.1 --port 4173

# 別ターミナル
npx @evenrealities/evenhub-simulator http://127.0.0.1:4173 --automation-port 9898
```

Charge ビューは `OffscreenCanvas` + `updateImageRawData` で描画する。シミュレータ v0.7.x では Canvas API が利用可能であり、単体テスト（`tests/views/charge.test.ts`）でも描画を検証済み。
