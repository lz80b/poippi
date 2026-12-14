# poippi M3.0 Dynamic Agent Skills PoC

GitHub Pages向けの静的アプリ。Google SheetsをBYOD (Bring Your Own Data) の外部正本として読み取り、シートの書き込みは行いません。

## Local OAuth setup

1. `docs/GOOGLE_CLOUD_SETUP.md` の手順でGoogle Sheets APIとOAuth Web Clientを用意する。
2. `cp config.example.js config.js` を実行し、`config.js` にClient IDを設定する。`config.js` はgitignore対象。
3. `python3 -m http.server 8000` を実行し、`http://localhost:8000` を開く。
4. Spreadsheet IDを入力してGoogle認可すると、スキーマ照合とデータ読込を自動実行し、ホームを表示する。Tasksタブは任意で、旧ブックでは追加不要。IDはbrowser profileのlocalStorageへ保存する。個人利用実験として、明示的に有効化した場合だけOAuthトークンと絶対有効期限も保存し、有効なら再認可を省略する。
5. ホームは期限超過、今日、7日以内、それ以降、日程未定のタスクをJSTで分類する。依存タスクの未完了、循環、存在しないIDは区別して示す。ナビゲーションはホーム・攻略・予定・着金・決済・設定。
6. タスク選択で関連キャンペーン情報を表示する。ABSA'n Promptには選択キャンペーンのTasksとRewardsを含め、プレビューで範囲を確認できる。Linkは`open-campaign`、`open-task`、`open-home`を読み取り専用で処理する。GHPからの書込や本番ブックの移行は行わない。
7. MacroDroidの実験ボタンでlocalhostへのfetchと画面遷移方式を比較できる。ユーザーの再試行でfetch起動成功が報告されたため、今後はfetchを採用候補とする。`no-cors`応答は起動完了を示さないため、MacroDroid実行履歴で確認する。M3着手前の状態は[`docs/M2_CHECKPOINT.md`](docs/M2_CHECKPOINT.md)を参照。
8. M3.0ではホームからBootstrap Promptを生成でき、必要な機能スキルを[公開索引](ai/index.md)から取得するPoCを行う。従来のキャンペーン全文Promptも比較用に維持する。自動検証結果と未実施のモデル別検証は[検証記録](docs/M3_VALIDATION.md)を参照。

## Checks

`npm test` runs schema comparison and read-only request-boundary tests.

## GitHub Pages

- リポジトリは [`lz80b/poippi`](https://github.com/lz80b/poippi)。**Settings → Pages → Build and deployment** は **GitHub Actions** に設定済み。
- **Settings → Secrets and variables → Actions → Variables** の `GOOGLE_CLIENT_ID` を使ってPages成果物を生成する。OAuth Client IDは公開識別子で、workflow成功により設定済みであることを確認済み。
- workflowは実行時にアプリファイル、`src/`、AI向け公開資料`ai/`を `_site` に生成し、Client IDを含む `config.js` を生成する。開発用の`docs/`やソース設定例は公開サイトへ含めない。
- 公開URLは `https://lz80b.github.io/poippi/`。Google OAuth ClientのAuthorized JavaScript originsには `https://lz80b.github.io` を登録する。
- 2026-12-14に初回公開済み。ローカルの`config.js`、Spreadsheet ID、シートの明細、OAuthトークンはリポジトリに含めない。

## Data safety

本番ブックへの書き込み・移行は実装していません。実スキーマは利用者の管理下で確認し、匿名化した構造だけを `docs/schema.md` に記録します。移行が必要なら本番ではなくコピーで検証します。
