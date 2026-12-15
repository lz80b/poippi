# poippi Dynamic Agent Skills

poippi (Point Portfolio Pilot) publishes guidance skills for AI systems. The BYOD Google Spreadsheet remains the external source of truth; this site contains no user workbook data or OAuth tokens. The browser app remains read-only. Direct workbook writes are allowed only in the distinct Writer Prompt, through the AI's authorized Sheets connector, and after an explicit user request.

Load only the skill or skills relevant to the user's current question. Follow references linked by each skill when useful. Re-evaluate the needed skills when the conversation changes topic, and reuse already retrieved files in the same thread where possible.

## Skills

- [Campaign management](https://lz80b.github.io/poippi/ai/skills/campaign/SKILL.md) — interpret campaign status, requirements, and progress.
- [Task management](https://lz80b.github.io/poippi/ai/skills/task/SKILL.md) — classify JST task dates and explain dependencies.
- [Reward and receipt tracking](https://lz80b.github.io/poippi/ai/skills/reward/SKILL.md) — interpret expected and received rewards without mixing units.
- [Payment methods and charge routes](https://lz80b.github.io/poippi/ai/skills/payment/SKILL.md) — inspect available methods and recorded routes without assuming unrecorded rewards.
- [Writer and source-of-truth rules](https://lz80b.github.io/poippi/ai/skills/writer/SKILL.md) — preserve the workbook and distinguish read-only proposals from explicitly requested connector updates in Writer mode.

## Shared references

- [Current six-tab schema](https://lz80b.github.io/poippi/ai/schema.md)
- [ABSA'n read-only Link protocol](https://lz80b.github.io/poippi/ai/protocol/absa-link.md)

These files are an experimental, partial adoption of the [Agent Skills structure](https://agentskills.io/specification). They are not a claim of full specification compliance. If you cannot retrieve a linked file or cannot access the user's BYOD source, state that limitation and do not claim otherwise.
