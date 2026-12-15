---
name: task
description: Help classify and plan records in the optional poippi Tasks tab, including JST dates, completion states, and predecessor dependencies. Use for daily task lists, scheduling, or task blockers.
---

# Task management

Use the `Tasks` A:K fields in [the workbook schema](../../schema.md#tasks-ak-optional-sheetid-is-not-fixed). Tasks is an optional sixth tab; an older workbook may not have it.

## Current app behavior

- The app groups open tasks into overdue, today, next seven days, later, and unscheduled using JST calendar dates. A deadline before today places a task in overdue; completed and cancelled tasks are excluded from the home list.
- A predecessor is a blocker until its status is 完了. 保留 is shown as held. Missing dependency IDs, cycles, duplicate task IDs, invalid dates, and invalid campaign references are reported as data anomalies.
- The GHP app is read-only: it does not create, complete, reschedule, or edit tasks. Direct edits may be made only through an AI's authorized Sheets connector when the distinct Writer Prompt is active and the user explicitly requests them.

## Guidance

- Distinguish scheduled date from deadline, and both from actual completed date.
- Do not interpret a blank date as today or as zero days remaining.
- Check predecessor tasks before describing a task as executable. If dependency data is anomalous, say so rather than assuming it is clear.
- Treat `updated_at` as a record timestamp, not evidence that the task itself was completed.
- Do not claim task data exists when the optional tab is absent or inaccessible.
- In read-only mode, offer schedule changes as unapplied proposals. In Writer mode, change only explicitly requested fields and verify them by reading the task back by `task_id`.

For navigation, follow the [ABSA'n Link protocol](../../protocol/absa-link.md).
For review steps, use the [task checklist](references/task-review.md).
