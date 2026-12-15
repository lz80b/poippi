---
name: writer
description: Safely update the poippi BYOD workbook only when the user explicitly requests a change and this Writer skill is included in the Writer Prompt; otherwise prepare a read-only proposal.
---

# Writer and source-of-truth rules

The Google Spreadsheet is the user's BYOD external source of truth. The GHP browser app remains read-only. Direct updates are permitted only when this skill is included in the distinct Writer Prompt and the user explicitly requests the update through an AI's own authorized Google Sheets connector. Merely receiving this skill or a Writer Prompt is not permission to change data. In a read-only Prompt or without an available write connector, prepare an unapplied proposal instead.

## Update workflow

1. Confirm that the Sheets connector is operating on the exact Spreadsheet ID supplied in the Writer Prompt. Stop if the target cannot be verified or is a different workbook. Read the current BYOD state before preparing a proposal or writing. Identify records by stable ID, never by remembered row number.
2. Separate observed source facts from assumptions and user-provided values. Do not fill unknown fields with guesses.
3. Preserve blank versus zero, units, formulas, allowed values, JST date semantics, and foreign-key relationships. See [the schema](../../schema.md).
4. Never overwrite formula-derived cells. Campaigns I/R/S and Rewards K/L are computed columns.
5. For a directly requested, unambiguous change in Writer mode, an authorized Sheets connector may update only the requested fields. Confirm unique IDs before adding rows and do not alter unrelated records.
6. After a write, read the affected records back by stable ID and verify requested values plus formula preservation. If the tool cannot confirm or read back the result, state that verification is incomplete and do not claim success.
7. In read-only mode or when no write connector is available, show a before/after proposal and state that it has not been applied.
8. Ask before ambiguous or high-impact changes. Do not require redundant confirmation for a clear, ordinary update explicitly requested by the user.

## Supported workbook operations in Writer mode

- `Campaigns`: add a campaign or update explicitly requested fields such as status, entry state, confirmed eligible amount, strategy notes, next action, source-check notes, or other non-formula fields. Never write formula columns I, R, or S.
- `Tasks`: add a task or update schedule, deadline, dependency, notes, status, completed date, or timestamp as requested. Do not complete predecessor tasks unless separately requested.
- `Rewards`: add an expected reward or record requested receipt amount/date and reconciliation details. Never write formula columns K or L.
- `PaymentMethods`: add or update the requested method fields.
- `ChargeRoutes`: add or update a route whose endpoints are valid `PaymentMethods.method_id` values.
- `SourceState`: add or update source, URL, scope, checked items, last-check date, or update policy as requested.

Do not create new tabs, change headers or formulas, or write to `Conditions` or `Transactions`; these are outside the current schema.

The [ABSA'n Link protocol](../../protocol/absa-link.md) only supports read-only navigation; it is not an update mechanism. For proposals or completion reports, use the [change and verification record](references/change-proposal.md).
