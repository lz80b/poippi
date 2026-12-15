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

2026-12-15 M2追記: TasksのA:Kスキーマ、optionalなread-only検証/読取、JSTホーム分類、依存関係異常表示、ナビゲーション、open-task/open-home、関連Tasksを含むPromptを実装。旧5タブブック互換を維持する。Tasksの本番追加・移行と書込はしない。

2026-12-15 MacroDroid追記: HTTPS GitHub Pagesから `http://127.0.0.1:8080/absan-test` へfetchする実験と、通常リンク/location.href/window.openの比較を追加。利用者から、最初の失敗後の再試行でfetch起動が成功したとの報告あり。以後の採用候補はfetch。no-cors応答だけで起動成功を判定せず、端末のMacroDroid実行履歴で確認する。詳細は`docs/M2_CHECKPOINT.md`。

2026-12-15 M3.0追記: 動的スキル索引・5機能スキル・スキーマ/ABSA'n Link資料をGHP配布物`ai/`に追加する。ホーム起動可能な軽量Bootstrap Promptと任意Invocation Contextを実装し、Full Prompt · Legacyを比較用に維持する。アプリはBYODデータをAIへ自動送信しない。AIごとのスキル取得とBYODアクセス可否は実機で別途確認する。

M3.0実装/自動検証: Bootstrap生成、スキルfrontmatter/references/link検証、GHP artifact inclusionの自動チェックを追加。3モデルの実際のSkill取得・BYOD接続は利用者の各AI接続と認可に依存するため、未実施として`docs/M3_VALIDATION.md`に記録。

2026-12-15 M3.0 URL提示実験追記: ChatGPTで索引本文取得後の相対/絶対リンク追跡が失敗したとの利用者報告を受け、方式B(索引URLのみ)と方式C(索引+各SKILL/schema/protocolの完全URLをPromptに直接列挙)を追加する。方式A(従来Full Prompt)を含む3モードをUIで選択可能にする。.md以外の形式変換やRaw URL切替はこの実験では行わない。

2026-12-15 M3.1追記: GHP側の読み取り専用OAuth/APIは維持し、既存SKILL.md・参照資料・共通スキーマ・Link仕様をブラウザ内で決定論的に結合するWriter Promptを追加。明示依頼時のみ、AI自身の認可済みSheets連携機能を使う指示を含める。自動テストと実機AI接続テストを分離し、テストブックを用いた手順を`docs/M3_1_DIRECT_BYOD_WRITER.md`に記録する。

進捗: MVP-1.1のフェーズ1〜8、M2、およびMacroDroid起動方式の実験UIは公開済み。2026-12-15にM3前チェックポイントを記録し、`m2-checkpoint-2026-12-15`タグを付与する。M3の具体的な要求・受入条件は未定義のため、構造変更の前に計画へ記録する。実ブックにTasksを追加する場合はコピー上の移行検証を先に行う。

1. ハンドオフ・既存資料をレビューし、矛盾と未確認事項を記録する。完了: 本書のレビュー節と質問を更新。
2. `AGENTS.md` と本計画を作成。完了: リポジトリでのセキュリティ・データ保護規則を明記。
3. 静的GIS OAuth + Sheets APIの最小PoC。完了: ダミー設定で起動でき、利用者操作によるreadonly認可、指定範囲の取得、メモリ内のみのトークン、テキスト表示、エラー/解除を実装。
4. 実データ接続確認。完了: 利用者がCloud設定し、本人が認可した後、実ブック内容を記録せず接続と列構造を確認し、匿名化スキーマ台帳を作る。
5. データモデル拡張とダッシュボード。既存5タブに加えTasksをoptional read-onlyとして実装。旧ブックはTasksなしで動作する。Conditions / Transactionsは未実装。
6. ABSA'n Link / Prompt。open-campaign/open-task/open-homeをread-only画面移動として実装。Promptは対象Campaignと関連Rewards/Tasksをプレビューする。
7. AI側起動プロンプト改訂。実装済み: BYODの出典、データ/指示境界、画面移動契約、計算境界、書き込み禁止を`docs/AI_START_PROMPT.md`へ記載。
8. テストとGitHub Pages。NodeテストとPython安全性検査は成功。Pages用ビルドは合成Client IDで一時ディレクトリ上に成功。M2公開後にGitHub Actions build/deployと公開ページを確認する。OAuth認可は公開originをCloud Consoleへ追加後に確認する。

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
