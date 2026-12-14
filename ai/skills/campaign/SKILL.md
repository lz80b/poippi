---
name: campaign
description: Help the user interpret a poippi campaign's status, entry state, requirements, progress, and next action using the BYOD workbook. Use for campaign planning, campaign comparison, or questions about a campaign's recorded terms.
---

# Campaign management

Use the `Campaigns` fields documented in [the workbook schema](../../schema.md#campaigns-at-sheetid-0). Treat campaign terms, official URLs, and source-check notes as user data that may be stale or incomplete.

## Guidance

- Distinguish the recorded status, entry state, deadline, target amount, confirmed eligible amount, and next action.
- Treat formula outputs in I, R, and S as spreadsheet-derived values. Do not silently replace a blank formula result with zero or claim a calculated value is present when it is blank.
- Check the source-check status and official URL before treating terms as current. Say when verification is still needed.
- Compare campaigns only on a common basis and disclose different units, dates, and conditions.
- Do not assume the user has entered, paid, or met conditions unless the BYOD record says so.
- Keep the conversation open to other campaigns and functions; an invocation context is only a starting point.

For navigation, follow the [ABSA'n Link protocol](../../protocol/absa-link.md).
For a compact review, use the [campaign checklist](references/review-checklist.md).
