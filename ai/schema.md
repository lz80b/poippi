# poippi workbook schema (M3.0 PoC)

The user's selected Google Spreadsheet is BYOD and the external source of truth. This document records structure only; it contains no personal rows, spreadsheet ID, OAuth token, or real campaign data.

Common rules: row 1 contains headers, row 1 is frozen, rows 2 onward contain records, and a blank ID means there is no record. Preserve blank versus numeric zero. Do not combine yen and points without an explicit conversion rule. Formula columns are read-only. The app requests `spreadsheets.readonly` and performs no workbook writes.

## Campaigns (A:T, sheetId 0)

Headers in order: `campaign_id`, キャンペーン名, 決済手段ID, 攻略状態, エントリー, 利用期限, 目標利用額（円）, 確認済対象額（円）, 残り必要額（自動）, 条件・攻略手順, 次のアクション, 公式URL, 情報源・確認状況, 更新日, 還元率（%）, 還元上限, 消化済還元枠, 残り還元枠（自動）, 必要決済額（概算）, 還元単位.

- Formula columns: I, R, S. Dates: F, N.
- 攻略状態: 攻略予定 / 攻略中 / 条件達成 / 付与待ち / 完了 / 断念.
- エントリー: 未確認 / 未 / 済 / 不要.
- I2: `=IF(OR(A2="",G2="",H2=""),"",MAX(0,G2-H2))`
- R2: `=IF(OR(A2="",P2="",Q2=""),"",MAX(0,P2-Q2))`
- S2: `=IF(OR(A2="",O2="",O2<=0,R2=""),"",ROUNDUP(R2*100/O2,0))`
- Use the spreadsheet result as the source value; do not recalculate over blank cells.

## Rewards (A:N, sheetId 101)

Headers in order: `reward_id`, `campaign_id`, 付与先, 単位, 見込額, 見込区分, 付与開始予定, 付与期限予定, 受領額, 受領日, 未受領差額（自動）, 照合状態（自動）, 備考・確認方法, 更新日.

- Formula columns: K, L. Dates: G, H, J, N.
- 単位: 円 / pt / その他. 見込区分: 上限のみ / 条件未確認 / 条件達成 / 確定 / 取消.
- P:Q is an auxiliary receipt summary, not part of the A:N record schema.

## PaymentMethods (A:H, sheetId 102)

Headers: `method_id`, 名称・識別名, 種類, 保有状態, 通常還元率（%）, 利用方針・メモ, 確認状況, 更新日. Date: H. No formula columns.

## ChargeRoutes (A:I, sheetId 103)

Headers: `route_id`, 起点ID, 終点ID, 経路状態, 還元率（%）, 還元確認状態, 最終確認日, 条件・備考, 情報源. Date: G. 起点ID/終点ID reference PaymentMethods.method_id. No formula columns.

## SourceState (A:G, sheetId 104)

Headers: `source_id`, 情報源, URL, 参照範囲, 確認済み項目, 最終確認日, 更新・利用方針. Date: F. No formula columns.

## Tasks (A:K, optional, sheetId is not fixed)

This sixth tab is optional for compatibility with the older five-tab workbook. Headers: `task_id`, `campaign_id`, `title`, `task_type`, `status`, `scheduled_date`, `deadline`, `depends_on`, `completed_date`, `notes`, `updated_at`.

- Dates are interpreted as JST. Blank dates are allowed. `depends_on` is a comma-separated list of task IDs.
- task_type: 利用 / 設定 / 支払い / 確認 / 受取 / その他.
- status: 未着手 / 進行中 / 完了 / 保留 / 取消.
- The GHP app reads Tasks only when the optional tab passes schema validation. It does not create the tab or write rows.

## Not implemented

Conditions and Transactions are not implemented or part of the current six-tab workbook schema. Do not describe them as available features.
