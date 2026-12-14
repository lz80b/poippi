# poippi Dynamic Agent Skills

poippi (Point Portfolio Pilot) publishes these experimental, read-only guidance skills for AI systems. The BYOD Google Spreadsheet remains the external source of truth; this site contains no user workbook data or OAuth tokens.

Load only the skill or skills relevant to the user's current question. Follow references linked by each skill when useful. Re-evaluate the needed skills when the conversation changes topic, and reuse already retrieved files in the same thread where possible.

## Skills

- [Campaign management](https://lz80b.github.io/poippi/ai/skills/campaign/SKILL.md) — [plain-text fallback](https://lz80b.github.io/poippi/ai/skills/campaign/SKILL.txt); interpret campaign status, requirements, and progress.
- [Task management](https://lz80b.github.io/poippi/ai/skills/task/SKILL.md) — [plain-text fallback](https://lz80b.github.io/poippi/ai/skills/task/SKILL.txt); classify JST task dates and explain dependencies.
- [Reward and receipt tracking](https://lz80b.github.io/poippi/ai/skills/reward/SKILL.md) — [plain-text fallback](https://lz80b.github.io/poippi/ai/skills/reward/SKILL.txt); interpret expected and received rewards without mixing units.
- [Payment methods and charge routes](https://lz80b.github.io/poippi/ai/skills/payment/SKILL.md) — [plain-text fallback](https://lz80b.github.io/poippi/ai/skills/payment/SKILL.txt); inspect available methods and recorded routes without assuming unrecorded rewards.
- [Writer and source-of-truth rules](https://lz80b.github.io/poippi/ai/skills/writer/SKILL.md) — [plain-text fallback](https://lz80b.github.io/poippi/ai/skills/writer/SKILL.txt); prepare human-reviewable change proposals without writing to the workbook.

## Shared references

- [Current six-tab schema](https://lz80b.github.io/poippi/ai/schema.md) — [plain-text fallback](https://lz80b.github.io/poippi/ai/schema.txt)
- [ABSA'n read-only Link protocol](https://lz80b.github.io/poippi/ai/protocol/absa-link.md) — [plain-text fallback](https://lz80b.github.io/poippi/ai/protocol/absa-link.txt)

These files are an experimental, partial adoption of the [Agent Skills structure](https://agentskills.io/specification). They are not a claim of full specification compliance. Prefer `SKILL.md`; if a Markdown URL cannot be retrieved, try the matching `.txt` URL. The `.txt` copies contain the same frontmatter and content. If both formats fail, or you cannot access the user's BYOD source, state that limitation and do not claim otherwise.
