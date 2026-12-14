# Google Cloud Console 設定 (読み取りPoC)

この手順はGISのOAuth 2.0 token modelを使う静的Webアプリ向け。PoCはGoogle Sheets APIの値取得のみを要求する。Cloud Consoleの画面名は更新されることがあるため、画面が異なる場合はGoogle Auth PlatformのWebアプリ/GIS公式ガイドを参照する。

## Consoleでの設定

1. Google Cloud Consoleで個人用プロジェクトを選ぶか、新規作成する。プロジェクト名に個人データやブック名を含めない。
2. **APIs & Services → Library** から **Google Sheets API** を有効にする。
3. **Google Auth Platform** の Branding / App information を開き、アプリ名、サポート用メール、開発者連絡先を設定する。
4. Audienceを確認する。Workspace組織内だけならInternalを選べる場合がある。個人GoogleアカウントではExternalを選び、まずTestingのまま自分のGoogleアカウントをTest usersに登録する。公開/本番へ切り替える前に、表示されるGoogleのスコープ検証要件と公開警告を確認する。
5. AudienceをExternal / Testingにした場合は、同じ **Google Auth Platform → Audience → Test users** で、ブラウザで認可するGoogleアカウントを追加して保存する。アプリ名が表示されても、テストユーザー未登録なら `403 access_denied` でブロックされる。OAuth Client IDを作ったプロジェクトと同じCloudプロジェクトを選んでいることも確認する。
6. Data Access / Scopesで `https://www.googleapis.com/auth/spreadsheets.readonly` のみを要求対象にする。Driveの広いスコープや書き込みスコープを追加しない。
7. **Clients → Create client → Web application** でOAuth Client IDを作る。Authorized JavaScript originsにローカルPoCの `http://localhost:8000` を登録する。redirect URIはGIS popup方式では通常使わない。
8. 作成された **Client ID** をコピーする。Client Secretは作成してもアプリに使わず、Webへ置かない。
9. リポジトリのルートで `cp config.example.js config.js` を実行し、`config.js` 内のダミーClient IDだけを自分の値へ置き換える。`config.js` は `.gitignore` 対象で、コミットしない。
10. アプリを認可するGoogleアカウントから対象ブックに閲覧権限でアクセスできることを確認する。実シートIDはアプリ画面へ直接入力し、設定ファイルや資料に書かない。

## ローカル接続

リポジトリのルートで `python3 -m http.server 8000` を起動し、ブラウザで `http://localhost:8000` を開く。`file://` で直接開かない。Google認可後にSpreadsheet IDを入力して「既存5タブを検証」を実行する。検証ではメタデータ、ヘッダー行、定義済みの代表数式セルだけを取得し、明細行を取得しない。続けて「データを読み込む」を明示的に押した場合だけ、既存5タブのデータ行をダッシュボード用に取得する。取得成功と行/列数だけを必要に応じて共有し、ブックのセル値やIDをログ・スクリーンショット・Issueに貼らない。

## GitHub Pages公開時

公開URLは `https://lz80b.github.io/poippi/`。OAuth Web ClientのAuthorized JavaScript originsに `https://lz80b.github.io` を追加する（repo名を含むpathは入れない）。ローカルの`config.js`はコミットせず、Pages workflowはGitHub Actions repository variable `GOOGLE_CLIENT_ID` から公開Client IDを生成する。サイトは公開済みだが、このoriginでのGoogle認可は未確認。External audienceのテストユーザーと同意画面を確認する。

## プライバシー境界

Spreadsheet IDは`localStorage`に保存する。OAuthトークンと絶対有効期限は初期OFFのオプトインを有効にした場合に限り、期限まで`localStorage`へ保存する。トークンはURL、ログ、Prompt、tracked fileへ入れない。期限切れ・Sheets API HTTP 401・明示解除・保持OFFでトークン情報を削除する。読取データはJavaScriptメモリ内で扱う。localStorageは同一オリジンJavaScriptから読めるため、トークン保持機能は個人利用実験に限る。`spreadsheets.readonly`は保存されたSpreadsheet IDだけに制限されるscopeではなく、認可したGoogleユーザーがアクセスできるSheetsを読み取れる権限である。家族展開・一般公開前にこの範囲とXSS/同一オリジンリスクを再評価する。

## ブラウザ間の認可状態とABSA'n Link

同じタブでABSA'n Linkのhashだけが変わった場合、読込済みメモリ状態かオプトインで復元した有効トークンを使って対象行へ移動する。Android ChatGPTアプリ内ブラウザのlocalStorage永続性はPDA Readerで実機確認済み。Web Share APIでは利用者が共有先を選択した時にのみPromptがOS共有先へ渡る。ChatGPTの`https://chatgpt.com/`はOpenAI管理のassetlinksでAndroid package `com.openai.chatgpt`とのApp Links関連付けを確認した。独自scheme、特定会話への復帰、プロンプト入力欄への連携が公式サポートされるかは確認できていない。実機で共有先候補・既存会話・入力欄・window.closeの結果を個別に検証する。
