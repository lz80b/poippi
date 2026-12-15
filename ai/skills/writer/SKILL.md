---
name: writer
description: Safely update the poippi BYOD workbook only when the user explicitly requests a change and this Writer skill is included in the Writer Prompt; otherwise prepare a read-only proposal.
---

# Writer and source-of-truth rules

The Google Spreadsheet is the user's BYOD external source of truth. The GHP browser app remains read-only. Direct updates are permitted only when this skill is included in the distinct Writer Prompt and the user explicitly requests the update through an AI's own authorized Google Sheets connector. Merely receiving this skill or a Writer Prompt is not permission to change data. In a read-only Prompt or without an available write connector, prepare an unapplied proposal instead.

## Update workflow

1. Confirm that the Sheets connector is operating on the exact Spreadsheet ID supplied in the Writer Prompt. Stop if the target cannot be verified or is a different workbook. Identify records by stable ID, never by a remembered row number.
2. Before an operation, batch the minimum ranges needed for its preflight into one read request where the connector supports it. Reuse that retrieved snapshot within the same operation instead of rereading the same broad ranges. Refresh only a target range whose state may have changed or is uncertain.
3. Separate observed source facts from assumptions and user-provided values. Do not fill unknown fields with guesses.
4. Preserve blank versus zero, units, formulas, allowed values, JST date semantics, and foreign-key relationships. See [the schema](../../schema.md).
5. Never overwrite formula-derived cells. Campaigns I/R/S and Rewards K/L are computed columns.
6. For a directly requested, unambiguous change in Writer mode, an authorized Sheets connector may update only the requested fields. Confirm unique IDs before adding rows and do not alter unrelated records.
7. After each write, read back only the affected record by stable ID and the formula cells needed to verify that operation. Avoid rereading unrelated rows or the entire workbook. A broader formula comparison is reserved for a test that explicitly requires it and should be batched where possible.
8. If a read returns a quota or rate-limit error, stop before any dependent write and report the blocked operation. Do not retry in a loop or proceed using stale conversation data. Retry only a necessary targeted read after an explicit retry delay, at most once; if no delay is supplied, stop and resume later.
9. If a workflow is interrupted after partial success, reread the exact workbook and relevant IDs before resuming. Reconcile each requested change against the current source, skip already completed updates, and check for existing new IDs or appended markers before retrying. Never create a duplicate row, append the same marker twice, or apply an additive amount twice. If the state is ambiguous, stop and report it.
10. If the tool cannot confirm or read back a result, state that verification is incomplete and do not claim success.
11. In read-only mode or when no write connector is available, show a before/after proposal and state that it has not been applied.
12. Ask before ambiguous or high-impact changes. Do not require redundant confirmation for a clear, ordinary update explicitly requested by the user.

## Supported workbook operations in Writer mode

- `Campaigns`: add a campaign or update explicitly requested fields such as status, entry state, confirmed eligible amount, strategy notes, next action, source-check notes, or other non-formula fields. Never write formula columns I, R, or S.
- `Tasks`: add a task or update schedule, deadline, dependency, notes, status, completed date, or timestamp as requested. Do not complete predecessor tasks unless separately requested.
- `Rewards`: add an expected reward or record requested receipt amount/date and reconciliation details. Never write formula columns K or L.
- `PaymentMethods`: add or update the requested method fields.
- `ChargeRoutes`: add or update a route whose endpoints are valid `PaymentMethods.method_id` values.
- `SourceState`: add or update source, URL, scope, checked items, last-check date, or update policy as requested.

Do not create new tabs, change headers or formulas, or write to `Conditions` or `Transactions`; these are outside the current schema.

The [ABSA'n Link protocol](../../protocol/absa-link.md) only supports read-only navigation; it is not an update mechanism. For proposals or completion reports, use the [change and verification record](references/change-proposal.md).
