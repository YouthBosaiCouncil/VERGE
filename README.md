# VERGE

若者防災協議会の防災教育ゲームをブラウザで遊べるようにしたプロジェクトです。ペアで合意して答える防災クイズと、各自の考えを伝え合うVERGEタイムを交互に体験します。

## イベント版 1.0 RC1

| コース | 防災クイズ | VERGEタイム | 目安 |
| --- | ---: | ---: | ---: |
| 短縮版 | 3問 | 2題 | 12分 |
| 標準版 | 9問 | 5題 | 30分 |

**教材は監修待ちです。** ルーム作成とひとり体験には運営キーが必要です。参加者はQRまたは6文字のルームコードで参加できます。1ルーム20組まで、各組1台。スマホ・PCのブラウザで開きます。

- [イベントの進行と障害時の対応](docs/event-guide.md)
- [要件定義案](docs/requirements-ja.md)
- [将来の拡張案　記述式とストーリー生成](docs/future-ai.md)
- 試作版はコミット `fa91b11` に保存しています。

## ローカルでの動作確認

Node.js と npm を用意し、リポジトリ直下の Git 除外ファイル `.dev.vars` に `GM_KEY=` に続けてローカル専用のランダムな英数字を設定します。開発・検証・本番で同じキーを使い回さないでください。

```sh
npm ci
npm run dev
```

Wrangler が表示するローカル URL を開きます。フロントエンドを変更した場合は npm run build で再ビルドします。

```sh
npm run build
npm test
npx playwright install chromium webkit
npm run e2e
```

ブラウザテストは標準でローカルの8791番を使用します。ローカル負荷試験は別ターミナルで `npx wrangler dev --local --port 8791` を起動し、`node tests/local-load.mjs` を実行します。10ルームにGM・投影・20ペアずつ接続し、同時回答と公開結果を確認します。

## 構成

React、TypeScript、Vite、Cloudflare Workers、WebSocket、SQLite版Durable Objectsを使用しています。ルームごとに作成時点の教材を保存し、進行・票・LPをサーバーで管理します。教材は worker/lessons.json にあり、参加者の初期配信ファイルには正答や進行メモを含めません。ソースを公開すると設問と解答も閲覧できるため、試験等の機密性が必要な用途には使えません。

監修前のビルドはレビュー用です。Cloudflareの運営キーは Worker Secret の GM_KEY に登録し、環境ごとに分けます。公開運用の前に教材と運用の承認を記録し、承認された版に限って教材の status を approved に変更し、MODE を review から production に変更します。未監修の状態では production モードの新規作成を拒否します。アンケートは主催者が確認した HTTPS の SURVEY_URL を設定した場合だけ表示します。

原作のスライド・動画・音声は配信しません。背景は本プロジェクト用に生成したイラストです。

## ライセンス・権利情報

VERGE のソフトウェアは [Apache License 2.0](LICENSE) を維持します。教材とブランドはソフトウェアとは分けて管理します。

| 対象 | ライセンス・利用条件 |
| --- | --- |
| ソフトウェア | [Apache-2.0](LICENSE) ／ [NOTICE](NOTICE) |
| 防災教材 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（現行版 2026.12-r1）。詳細は [教材ライセンス](worker/LESSONS-LICENSE.md) を参照 |
| ブランド | [ブランド利用方針](BRAND.md) |
| アイコン・背景画像等 | [素材別の権利情報](public/ASSET-LICENSES.md) |

詳細は [ライセンスと適用範囲](LICENSES.md) を参照してください。既に適法に付与されたライセンスは維持します。教材の防災監修と再許諾権限の確認は別の手続きです。
