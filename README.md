# ポイ活 MVP-1.1

GitHub Pages向けの静的アプリ。Google SheetsをBYOD (Bring Your Own Data) の外部正本として読み取り、シートの書き込みは行いません。

## Local OAuth setup

1. `docs/GOOGLE_CLOUD_SETUP.md` の手順でGoogle Sheets APIとOAuth Web Clientを用意する。
2. `cp config.example.js config.js` を実行し、`config.js` にClient IDを設定する。`config.js` はgitignore対象。
3. `python3 -m http.server 8000` を実行し、`http://localhost:8000` を開く。
4. Spreadsheet IDを入力してGoogle認可すると、既存5タブのスキーマ照合とデータ読込を自動実行する。Spreadsheet IDはブラウザprofileのlocalStorageへ保存する。個人利用実験として、チェックボックスで明示的に有効化した場合だけOAuthトークンと絶対有効期限も同じlocalStorageに保存し、有効なら再認可を省略する。トークンは同一オリジンJavaScriptから読み取れるため、家族展開・一般公開前にリスクを再評価する。
5. キャンペーン行の「AI文面を確認」で対象Campaignと関連Rewardsだけを含むABSA'n Promptを表示する。「AIに共有」はOS共有メニュー、「ChatGPTに戻る」はChatGPT公式Web URL、「コピーして閉じる」はコピー後にwindow.close、「コピーのみ」は従来コピーを行う。最初の3つは実験機能で、ChatGPTへの既存会話復帰や入力欄のprefillは保証しない。PromptはURLに含めない。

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
