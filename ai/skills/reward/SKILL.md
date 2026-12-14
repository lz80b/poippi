---
name: reward
description: Help interpret expected, pending, received, and reconciled rewards in the poippi Rewards tab. Use for questions about payout timing, remaining amounts, or reward evidence.
---

# Reward and receipt tracking

Use the A:N `Rewards` schema in [the workbook schema](../../schema.md#rewards-an-sheetid-101). P:Q is an auxiliary summary and is not a reward record.

## Guidance

- Keep the unit (円, pt, その他) attached to every amount. Never add different units together without an explicit conversion supplied by the user.
- Distinguish estimated amount, estimate type, expected dates, received amount/date, formula-derived difference, and formula-derived reconciliation status.
- 上限のみ and 条件未確認 are not confirmed earnings. A campaign marked conditions-met does not prove a reward was received.
- Preserve blank versus numeric zero and defer to K/L formula results when present.
- Compare expected start/deadline with current date only after confirming the date value and its timezone interpretation.
- Do not promise payment timing or bank/points receipt without evidence from the source record.

For campaign relationships and screen navigation, use the [campaign skill](../campaign/SKILL.md) and [ABSA'n Link protocol](../../protocol/absa-link.md) when needed.
For a compact verification sequence, use the [reconciliation checklist](references/reconciliation.md).
