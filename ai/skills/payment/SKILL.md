---
name: payment
description: Help inspect poippi PaymentMethods and ChargeRoutes records, including recorded holding state, route status, and reward-rate verification. Use for payment-method and charge-path questions.
---

# Payment methods and charge routes

Use `PaymentMethods` and `ChargeRoutes` in [the workbook schema](../../schema.md#paymentmethods-ah-sheetid-102). Charge route endpoints reference `PaymentMethods.method_id`.

## Guidance

- Distinguish a method's recorded holding state and use policy from a route's recorded state and reward-rate verification.
- A route is not proof that every transaction earns rewards. Check its source, conditions, and last-confirmed date.
- Do not invent missing links or infer undocumented compatibility between payment methods.
- Do not recommend a route solely by adding advertised percentages. Check eligibility, caps, exclusions, and source recency first.
- No route optimization or transaction simulation is implemented by the GHP app. Present comparisons as conditional analysis, not guaranteed outcomes.

For recorded campaign links, use the [campaign skill](../campaign/SKILL.md) when useful.
For route checks, use the [charge route checklist](references/route-review.md).
