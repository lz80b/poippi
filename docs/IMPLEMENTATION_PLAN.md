# ポイ活 MVP-1.1 実装計画

## ハンドオフレビュー (2026-12-14)

`docs/HANDOFF.md` と `20261213-ABSA’n 基本アーキテクチャ.md` を照合した。BBPuHsは次の原則として扱う。

- Bring Your Own AI / Bring Your Own Browser: 専用LLM APIやアプリ用推論サーバーを設けない。
- Prompt as Application / URL as Interface: 起動プロンプトが操作契約を示し、URLは明示的に選択する操作要求を運ぶ。
- Human-in-the-loop / Static-first: GitHub Pagesを基本とし、保存・外部操作には人の確認を挟む。
- 4層構造: Knowledge、State、Logic、Intelligenceを分ける。LLMは計算の正本にならず、Logic Layerの結果を説明する。
- Bring Your Own ContextはBYOAI由来の価値。必要な情報だけを利用者が選んで引き渡し、個人の会話文脈を開発者側へ集約しない。
- 利用者の補足方針として、BYOD (Bring Your Own Data) を加える方向。今回のGoogle Sheetsは利用者が所有・管理する外部の正データとし、アプリはそれを読み取るクライアントとして動作する。

整合事項: handoffの静的配信、read-only Sheets、手動でのAI更新案適用、個人データ非保存はBBPuHsに沿う。

未解決事項・矛盾/不足:
1. 既存5タブのスキーマは利用者提供資料と実ブックの読み取り専用照合で確認済み。Tasks / Conditions / Transactionsの物理列・ライフサイクル・移行対応は、コピーで検証するまで未確定。
2. ABSA'n基本アーキテクチャでPrompt=Browser→AI、Link=AI→Browserの方向とBBPuHsの意味を確認済み。ポイ活v1の形式・対応action・失敗時の動作は`docs/ABSA_PROTOCOL.md`で定義済み。他アプリとのシリアライズ互換性は未確認。
3. GISアクセストークンをメモリだけで扱う要件とSheets読み取りは両立する。OAuth更新時にユーザー操作を求め、トークンを永続化しない。
4. OAuthスコープはSheets read-onlyに限定する。Picker/Drive一覧は追加スコープを招くためMVPでは使わず、利用者がSpreadsheet IDを指定し、アプリが既知スキーマから読取範囲を導出する。Cloud Console設定と実機認可は利用者が完了。
5. 当初資料の「ブラウザ状態が正本」という説明は今回のBYOD方針と矛盾するため、ポイ活のユーザー固有の正データについてはBYODを優先する。Google Sheetsを利用者の外部正本とし、MVP-1.1では読み取り専用で直接参照する。アプリ内状態は表示・一時処理に限り、正本へ同期したように見せない。将来のブラウザ内コピーは別の明示的なキャッシュ/オフライン仕様が決まるまで導入しない。
6. GitHub公開先 `lz80b/poippi` とPages URLは確定し、mainへ公開済み。OAuth Clientの本番Authorized JavaScript origin `https://lz80b.github.io` はCloud Consoleで追加確認が必要。
7. 追加するTasks / Conditions / Transactionsの単位、符号、ライフサイクル、関係が未確定。実シートと移行コピーの検証前に既存データ移行はしない。
8. 実ブックの新規Link/Prompt操作を含む回帰確認は未実施。再確認時も本番ブックは読み取り専用とし、内容を記録せず構造/動作結果だけを確認する。

## フェーズと完了条件

進捗: フェーズ1〜4は完了し、利用者がread-only実ブック接続・スキーマ照合を確認済み。新UIのLink/Promptは合成データテスト済みで、実ブック回帰は未確認。フェーズ5は既存5タブのメモリ内ダッシュボードまで実装済み。Tasks / Conditions / Transactionsの物理列・コピー移行検証は未完了。フェーズ6〜7は実装済み。フェーズ8のNode/Python検査とGitHub Actions Pages workflowは成功し、`https://lz80b.github.io/poippi/`へ公開済み。残作業はOAuth Clientの公開originをCloud Consoleで確認すること。

1. ハンドオフ・既存資料をレビューし、矛盾と未確認事項を記録する。完了: 本書のレビュー節と質問を更新。
2. `AGENTS.md` と本計画を作成。完了: リポジトリでのセキュリティ・データ保護規則を明記。
3. 静的GIS OAuth + Sheets APIの最小PoC。完了: ダミー設定で起動でき、利用者操作によるreadonly認可、指定範囲の取得、メモリ内のみのトークン、テキスト表示、エラー/解除を実装。
4. 実データ接続確認。完了: 利用者がCloud設定し、本人が認可した後、実ブック内容を記録せず接続と列構造を確認し、匿名化スキーマ台帳を作る。
5. データモデル拡張とダッシュボード。既存5タブの読み取り専用表示は実装済み。Tasks / Conditions / Transactionsは論理モデル案まで。実ブックにない追加タブの作成・表示はコピー上で物理列を検証するまで保留。
6. ABSA'n Link / Prompt。実装済み: Promptは対象Campaignと関連Rewardsの許可リスト項目だけを画面プレビューし、利用者操作後にコピーする。Linkはバージョンと画面移動actionだけを受け付け、hashを消してからデータを読み、対象表示前に利用者の確認を求める。操作案は自動適用しない。
7. AI側起動プロンプト改訂。実装済み: BYODの出典、データ/指示境界、画面移動契約、計算境界、書き込み禁止を`docs/AI_START_PROMPT.md`へ記載。
8. テストとGitHub Pages。Nodeテスト、Python安全性検査、GitHub Actions build/deployは成功。`https://lz80b.github.io/poippi/`で公開ページの表示を確認済み。OAuth認可は公開originをCloud Consoleへ追加後に確認する。

## BYOD運用ルール

- 利用者が選んだGoogle Spreadsheetを当該データセットの外部正本として扱う。どのブック/タブ/列が正本かは本人が指定し、確認後に匿名化したスキーマだけ記録する。
- アプリは原本を読み取り専用で参照する。タブ追加、列変更、式変更、移行、更新は行わない。
- 読取値は表示と利用者が明示的に選択したABSA'nコンテキスト生成にのみ使う。自動で開発者/AIサービスへ送信しない。
- 古い/未取得/一部切り詰めのデータを最新の正本状態と誤認しない。取得範囲と取得時刻を示し、完全性を確認できるまでは集計を確定値として扱わない。

## 安全なPoC運用

- OAuth設定はGitHub Pagesの許可オリジンに限定する。Client IDは公開識別子だが、ローカル値はGit管理しない。公開時はGitHub Actions variableからPages成果物へ注入する。
- Spreadsheet IDと範囲は実行中に入力し、保存しない。API応答/シート値/トークンをログに出さない。
- Sheets APIは値取得のみ。書き込みコード、同期、移行は含めない。
- PoC完了後、接続可否と匿名化した列構造だけを文書化する。データ行は共有・追跡しない。
