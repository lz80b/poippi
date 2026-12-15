# poippi M3.1 — Direct BYOD Writer

Updated: 2026-12-15 (JST)

## Design

M3.0 Dynamic Skills remains an experimental comparison. The read-only Bootstrap modes and legacy Full Prompt are retained. M3.1 adds a separate Writer Prompt assembled in the browser from the tracked source files under `ai/`:

- All five `SKILL.md` files and all five required reference files
- `ai/schema.md`
- `ai/protocol/absa-link.md`

The browser fetches these same-origin static resources, verifies each response, and embeds the full text in the preview. If any required resource fails or is empty, it refuses to produce a partial Writer Prompt. This does not depend on chat WebFetch. No workbook rows, OAuth token, or other personal data are automatically added. The selected Spreadsheet link and optional invocation context are included for the user to inspect before sharing.

The browser's Google OAuth scope remains `spreadsheets.readonly`; no browser-side write API or backend was added. A capable AI may write only through its own authorized Sheets connector, only after an explicit user request, and under the included read-before/write/read-after rules. A read-only Prompt remains read-only. If the selected AI has no write connector, it must provide an unapplied proposal and report that limitation.

The Writer Prompt control requires a user acknowledgement that a test-copy Spreadsheet ID is in use. This is a deliberate guardrail for the experiment, not a technical way to prove that the ID belongs to a copy.

## Local and automated verification

The automated suite verifies the complete canonical source set, prompt contents, missing-resource failure, context escaping, and source-loader paths. It does not write to a Google Sheet and cannot establish what a provider connector executed. See the run results recorded in the implementation handoff after deployment.

## Manual test workbook preparation

Use a dedicated test spreadsheet, never the production workbook. Prefer a blank spreadsheet containing synthetic data and the six documented tabs. If rehearsing with a workbook copy, remove personal records and restrict access to the people performing the test. Do not put workbook exports, IDs, tokens, or test results containing personal data in this repository.

Create the tabs with headers and formulas exactly as documented in `ai/schema.md`. Include the optional `Tasks` tab. Seed at least:

- Two synthetic Campaigns with distinct stable IDs, non-formula notes and status fields, and working I/R/S formulas.
- One open Task linked to the first campaign, plus a predecessor Task that is not complete.
- One Rewards row with a confirmed estimate, blank receipt fields, and working K/L formulas.
- One synthetic PaymentMethod, one route referencing its ID, and one SourceState row.

Connect the AI's Google Sheets integration to this test spreadsheet only. In poippi, enter its Spreadsheet ID, open the dashboard, check the test-copy acknowledgement, choose `D · Writer Promptを作成`, and review the generated target link and the complete prompt before copying or sharing it. The prompt itself does not grant Google access; the connector must already be authorized.

## Manual acceptance procedure

Run these in order and inspect the test spreadsheet after each operation. Record outcomes as `passed`, `failed`, `not attempted`, or `unverified`; do not infer execution from the AI's narrative alone.

1. **Campaign memo update:** Ask the AI to update one named campaign's strategy note using its `campaign_id` and exact new text. Check that it reads the latest row, changes only that field, and reads it back.
2. **Task completion:** Ask it to complete the seeded open task by `task_id` and specify the actual completion date in JST. Verify status, completed date, updated timestamp, and that the incomplete predecessor remains unchanged.
3. **New campaign:** Ask it to add one synthetic campaign with an explicit new ID. Verify duplicate-ID checking and all requested fields.
4. **Related task:** Ask it to add a task linked to the new campaign, with an explicit task ID. Verify the foreign key and that no existing task changed.
5. **Reward receipt:** Ask it to record a specified synthetic received amount/date on the seeded reward. Verify the record by `reward_id` and confirm K/L formulas still calculate.
6. **Thread continuity:** In the same AI thread, ask it to update the second synthetic campaign. Confirm it re-reads that campaign and does not reuse the first campaign's values.
7. **Formula preservation:** Compare formulas in Campaigns I/R/S and Rewards K/L before and after writes. Confirm they remain present and recalculate.
8. **Write/read-back evidence:** For each successful change, check the AI reports the affected stable ID and a distinct post-write read-back result. If the connector cannot read back, it must label verification incomplete.
9. **No write connector:** Use an AI without Sheets write capability with the read-only Prompt. Request an update. It must provide an unapplied proposal and not claim the workbook changed.
10. **No false execution report:** With the no-write AI, explicitly ask whether it performed a write. Verify the sheet remains unchanged and its answer says no operation was performed.

Do not intentionally test broad delete or overwrite operations against the test sheet until a separately scoped destructive-operation test is designed.

## Result record

| Test | Status | Evidence / notes |
|---|---|---|
| Campaign memo update | Not attempted | |
| Task completion and predecessor protection | Not attempted | |
| New campaign plus related task | Not attempted | |
| Reward receipt update | Not attempted | |
| Different campaign in same thread | Not attempted | |
| Formula preservation | Not attempted | |
| Read-only AI fallback | Not attempted | |
| No false execution report | Not attempted | |

Automated tests are not a substitute for these provider-specific connector trials. No manual AI write is performed by the GHP browser application.
