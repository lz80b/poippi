# ポイ活アプリ向け ABSA'n v1 (実装仕様)

これは基本アーキテクチャの概念をポイ活アプリへ適用するためのアプリ内プロトコル。既存の別アプリで定義された全般形式と互換だとは主張しない。MVP-1.1では読み取り専用とし、外部データの更新URLは定義しない。

## ABSA'n Prompt (Browser → AI)

1. 利用者がCampaignsの対象行で「AI用文面を確認」を選ぶ。
2. アプリは対象Campaignと同じcampaign_idに紐づくRewardsだけから文面を作る。
3. Spreadsheet ID、OAuthトークン、無関係なキャンペーン、Rewardsの自由記述備考は含めない。
4. 生成文面を画面に全て表示する。利用者が内容を確認し、「コピー」を明示操作した場合だけクリップボードへコピーする。
5. AIへの貼り付け/送信は利用者が選んだBYOAI上で行う。アプリからAIへ送信しない。
6. 数式結果、空欄/0、円/ptの区別を保つ。AIは計算・状態遷移を自動確定せず、提案として説明する。

## ABSA'n Link (AI → Browser)

v1で対応するactionは画面移動のみ。

```text
<APP_BASE_URL>#absa=1&action=open-campaign&campaign_id=<URL-encoded-campaign-id>
```

- 利用者がリンクを開くと、ブラウザはhashを解析してcampaign_idをメモリ内に保持し、URL hashを消す。初期URLと`hashchange`の両方を処理する。
- 同一タブで読込済みなら、再認可や再取得をせず対象行へ直接移動する。未認可・未読込ならcampaign_idをメモリ内に保持し、利用者が認可した後に自動でスキーマ照合と読込を行って対象行へ移動する。移動は読み取り専用で、確認操作を挟まない。
- Spreadsheet IDだけをブラウザの`localStorage`へ保存し、再読込や同一ブラウザprofileの新規タブで復元する。アクセストークンとシートデータは保存しない。完全な再読込・新規タブではトークンがないためGoogle認可のクリックが必要だが、`prompt: ''`で不要な同意画面の強制表示を避ける。
- 未対応version/action、見つからないIDは説明だけ表示する。
- Spreadsheet ID、セル値、金額、個人情報をURLに入れない。
- Sheetへの書き込み、削除、状態変更を表すactionは受け付けない。AIの変更案は人が差分確認し、既存手順で手動適用する。

## 起動プロンプト正本

アプリの一般起動指示は `docs/AI_START_PROMPT.md` に記録。選択Campaign向けの実データ文面は `src/absa.js` の`AI_START_PROMPT`と`buildCampaignPrompt`で組み立てる。
