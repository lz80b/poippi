---
name: writer
description: Prepare human-reviewable proposed updates for the poippi BYOD source while preserving workbook integrity. Use when the user asks to draft, reconcile, or plan changes to records.
---

# Writer and source-of-truth rules

The Google Spreadsheet is the user's BYOD external source of truth. The GHP app and this PoC do not write to it. This skill means preparing a proposal for the user, not editing the workbook.

## Proposal workflow

1. Identify the target tab, record ID, fields, and evidence for each proposed change.
2. Separate observed source facts from assumptions and user-provided proposals.
3. Preserve blank versus zero, units, formulas, allowed status values, date semantics, and foreign-key relationships. See [the schema](../../schema.md).
4. Never propose edits to formula-derived cells as direct inputs. Identify formulas as computed fields.
5. Show a before/after field-level diff and unresolved questions. Do not fill unknown values with guesses.
6. Wait for the user to review and apply changes through their existing workflow. Do not call write APIs, submit edits, or claim that a proposal has been applied.

The [ABSA'n Link protocol](../../protocol/absa-link.md) only supports read-only navigation; it is not an update mechanism.
For the proposal format, use the [human-reviewed change proposal](references/change-proposal.md).
