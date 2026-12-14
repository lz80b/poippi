# ポイ活 MVP-1.1

GitHub Pages向けの静的アプリ。Google SheetsをBYOD (Bring Your Own Data) の外部正本として読み取り、シートの書き込みは行いません。

## Local OAuth setup

1. `docs/GOOGLE_CLOUD_SETUP.md` の手順でGoogle Sheets APIとOAuth Web Clientを用意する。
2. `cp config.example.js config.js` を実行し、`config.js` にClient IDを設定する。`config.js` はgitignore対象。
3. `python3 -m http.server 8000` を実行し、`http://localhost:8000` を開く。
4. 認可後にSpreadsheet IDを入力し、「既存5タブを検証」を実行する。Sheets APIからタブメタデータ、ヘッダー行、代表数式セルのみを読み、明細行は取得しない。検証成功後に「データを読み込む」を押すと、既存5タブのデータ行をメモリ内へ取得してダッシュボードを表示する。認可トークンと取得データはタブのメモリ内だけで扱われる。
5. キャンペーン行の「AI文面を確認」で対象Campaignと関連Rewardsだけを含むABSA'n Promptを表示する。確認後にコピーし、利用者が選んだAIへ手動で渡す。AIから戻る`open-campaign` ABSA'n Linkは表示要求だけを処理し、対象行へ移動する前に画面上で確認する。

## Checks

`npm test` runs schema comparison and read-only request-boundary tests.

## GitHub Pages

- リポジトリは [`lz80b/poippi`](https://github.com/lz80b/poippi)。**Settings → Pages → Build and deployment** は **GitHub Actions** に設定済み。
- **Settings → Secrets and variables → Actions → Variables** の `GOOGLE_CLIENT_ID` を使ってPages成果物を生成する。OAuth Client IDは公開識別子で、workflow成功により設定済みであることを確認済み。
- workflowは実行時に `/`, `/src` のアプリファイルだけを `_site` に生成し、Client IDを含む `config.js` を生成する。`docs/`やソース設定例は公開サイトへ含めない。
- 公開URLは `https://lz80b.github.io/poippi/`。Google OAuth ClientのAuthorized JavaScript originsには `https://lz80b.github.io` を登録する。
- 2026-12-14に初回公開済み。ローカルの`config.js`、Spreadsheet ID、シートの明細、OAuthトークンはリポジトリに含めない。

## Data safety

本番ブックへの書き込み・移行は実装していません。実スキーマは利用者の管理下で確認し、匿名化した構造だけを `docs/schema.md` に記録します。移行が必要なら本番ではなくコピーで検証します。
