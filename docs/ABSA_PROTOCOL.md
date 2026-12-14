# ポイ活アプリ向け ABSA'n v1 (実装仕様)

これは基本アーキテクチャの概念をポイ活アプリへ適用するためのアプリ内プロトコル。既存の別アプリで定義された全般形式と互換だとは主張しない。MVP-1.1では読み取り専用とし、外部データの更新URLは定義しない。

## ABSA'n Prompt (Browser → AI)

1. 利用者がCampaignsの対象行、またはタスク詳細から「AI文面を確認」を選ぶ。
2. アプリは選択Campaign、同じcampaign_idに紐づくRewardsとTasksだけから文面を作る。
3. Spreadsheet ID、OAuthトークン、無関係なキャンペーン/タスク、Rewardsの自由記述備考は含めない。
4. 生成文面を画面に全て表示する。個人利用実験として「AIに共有」「ChatGPTに戻る」「コピーして閉じる」「コピーのみ」の4操作を提供する。共有先へpromptが渡るのは利用者がOS共有メニューから送信先を選んだ場合だけ。
5. 「ChatGPTに戻る」はOpenAI管理ドメインがAndroid App Linksで`com.openai.chatgpt`に関連付けた`https://chatgpt.com/`を開く。特定会話の復元や入力欄への本文引き渡しは行わず、ChatGPT側の公式に確認できるschemeも未確認のため実験扱いとする。
6. 「コピーして閉じる」はコピー後に`window.close()`を試す。ブラウザが閉じることを拒否した場合は、利用者が手動でChatGPTへ戻る。
7. 従来のコピーのみも残す。アプリからGoogle Sheetsや外部AIへ自動送信しない。
8. 数式結果、空欄/0、円/ptの区別を保つ。AIは計算・状態遷移を自動確定せず、提案として説明する。

## ABSA'n Link (AI → Browser)

v1で対応するactionは画面移動のみ。

```text
<APP_BASE_URL>#absa=1&action=open-campaign&campaign_id=<URL-encoded-campaign-id>
<APP_BASE_URL>#absa=1&action=open-task&task_id=<URL-encoded-task-id>
<APP_BASE_URL>#absa=1&action=open-home
```

- 利用者がリンクを開くと、ブラウザはhashを解析してcampaign_idをメモリ内に保持し、URL hashを消す。初期URLと`hashchange`の両方を処理する。
- `open-campaign`と`open-task`は、同一タブで読込済みなら対象行/タスクへ直接移動する。未認可・未読込ならIDをメモリ内に保持し、利用者が認可した後に自動で照合と読込を行って移動する。`open-home`はホーム画面を表示する。いずれも読み取り専用で、確認操作を挟まない。
- Spreadsheet IDはブラウザの`localStorage`へ保存する。OAuthトークンと絶対有効期限の保存は初期OFFで、個人利用者が明示的に有効にした場合のみ行う。有効な保存済みトークンがあれば認可を省略して照合・読込し、Linkの対象行へ移動する。期限切れ、HTTP 401、認可解除、保持設定OFFで保存済みトークンを削除する。`prompt: ''`で不要な同意画面の強制表示を避ける。
- localStorageは同一オリジンJavaScriptから読めるため、トークン保持実験は個人利用限定。家族展開・一般公開前に脅威とreadonly権限範囲を再評価する。
- Android ChatGPTの共有メニュー表示、既存会話を選べるか、入力欄へ渡るか、ChatGPTリンクから元会話へ戻れるかは実機で個別確認する。ChatGPTのApp Links関連付けは確認済みだが、受け渡し動作は保証しない。
- 未対応version/action、見つからないID、Tasksタブがない場合の`open-task`は説明だけ表示する。
- Spreadsheet ID、セル値、金額、個人情報をURLに入れない。
- Sheetへの書き込み、削除、状態変更を表すactionは受け付けない。AIの変更案は人が差分確認し、既存手順で手動適用する。

## 起動プロンプト正本

全文埋め込み型の比較用Promptは`src/absa.js`の`AI_START_PROMPT`と`buildCampaignPrompt`で組み立て、アプリの一般指示は`docs/AI_START_PROMPT.md`に記録する。

## M3.0 Dynamic Agent Skills PoC

- ホームの「Bootstrap Prompt」はキャンペーン選択なしで起動できる。Invocation Contextは任意で、利用者が選んだCampaignまたはTaskのID/表示名だけを含める。
- Bootstrap Promptにはアプリ識別子/PoC版、絶対URLの公開スキル索引、入力済みSpreadsheetの参照URL、必要時のスキル取得指示、最小安全規約を含む。OAuth tokenやシート行データを含めない。
- 比較方式はA: Full Prompt · Legacy (CP選択必須)、B: 索引URLのみ、C: 索引URL+5機能スキル/共通スキーマ/ABSA'n Linkの完全URL直書き。B/CはリソースURL列挙だけを差分とし、必要分だけ取得する。
- 公開ソースは`ai/index.md`、各`ai/skills/*/SKILL.md`、`ai/schema.md`、`ai/protocol/absa-link.md`。Agent Skills構造の部分的なPoCで、完全準拠は主張しない。
- AIは必要スキルを取得し、複数スキルを組み合わせ、話題変更に応じて取得済みのものを再利用するよう指示される。取得不能やBYODアクセス不能を成功扱いしない。
- 既存の「Full Prompt · Legacy」は残し、キャンペーン単位で関連Rewards/Tasksを全文に含める比較方式とする。
