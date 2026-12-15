# M3.0 Dynamic Agent Skills PoC validation

Updated: 2026-12-15 (JST)

## Automated checks

- Bootstrap Prompt contains app identifier/version, the absolute public skill index URL, a BYOD Spreadsheet reference, optional context, and minimal safety rules.
- Mode A keeps the legacy full prompt; B contains the index URL only; C lists metadata and absolute URLs for all five skills, schema, and Link protocol. B/C share the same retrieval policy, role, BYOD reference, context, and safety rules.
- The no-context case is campaign-independent. Invocation context is serialized as data and fenced code is escaped.
- The five skill files have basic YAML frontmatter with matching names and non-empty descriptions; each has a references directory and resolvable relative Markdown links.
- Bootstrap modes B and C share the same role, BYOD reference, invocation context, safety rules, and retrieval policy; C adds only metadata and direct URLs for each resource.
- The public artifact build includes the existing `ai/` Markdown files without HTML, TXT, or GitHub Raw variants, and excludes repository `docs/` and local configuration.
- Existing ABSA'n Link/Prompt, OAuth storage, M2 task logic, and MacroDroid checks remain in the automated test suite.

Commands run locally:

- `npm test` — passed (5 test files).
- `python3 -B -m unittest tests/safety_checks.py` — passed (8 checks).
- `node --check src/app.js` and `node --check src/bootstrap-prompt.js` — passed.
- `git diff --check` — passed.
- `scripts/build-pages.py` in a temporary copy with a synthetic Client ID — passed; all 13 source Markdown files were present in `_site/`, with no TXT mirrors.

## Cross-model behavior

The following require pasting the generated Bootstrap Prompt into each provider and cannot be established by static tests. Mark these checks only after observing the provider's actual response. A model that cannot fetch a skill or the BYOD workbook must disclose that limitation.

| Check | ChatGPT | Claude | Gemini |
|---|---|---|---|
| Retrieves `ai/index.md` | Pending | Pending | Pending |
| Selects and retrieves relevant SKILL.md/references | Pending | Pending | Pending |
| Combines campaign/task/reward/payment skills | Pending | Pending | Pending |
| Changes to another campaign or feature mid-thread | Pending | Pending | Pending |
| Reuses retrieved skills in the same thread | Pending | Pending | Pending |
| Reports unavailable skill/BYOD access without pretending | Pending | Pending | Pending |

## M3.0 known boundaries

- This PoC creates a Bootstrap Prompt and publishes markdown skill files. It does not implement local skill installation, a generic loader, cache management, or any Sheets write capability.
- The BYOD URL is a reference only. The user's chosen AI still needs an authorized Sheets connector or user-provided data; this app does not send workbook rows to AI automatically.
- Agent Skills is a partial structural adoption (SKILL.md, YAML frontmatter, references), not full spec compliance.

## M3.1 Direct BYOD Writer

M3.1 adds a distinct Writer Prompt that the browser assembles from canonical `ai/` files. The read-only prompts, browser OAuth `spreadsheets.readonly` scope, and GHP read behavior remain unchanged. Static tests validate prompt construction and embedded quota/recovery safeguards, but cannot independently validate a chat provider's Sheets connector execution.

### Local checks for this close update

- `npm test` could not start because the local `mise` shim has no Node version selected.
- The underlying `node --test tests/*.test.js` command passed all 7 test files using the bundled Node.js v24.22.3 runtime.
- `git diff --check` — passed.

### Provider-side test status

The manual test procedure and detailed evidence are tracked in `docs/M3_1_DIRECT_BYOD_WRITER.md`. The following results are **user-reported and not independently verified from provider connector logs**:

- The M3.1 Writer suite completed all five requested operations on a synthetic test workbook: task completion with dependent-task preservation, campaign creation, related task creation, reward receipt recording, and a second campaign memo update. The user reported 19 changed cells, stable-ID readbacks for all five operations, and no formula differences across 995 checked formula cells.
- The user reported that batching preflight reads and limiting subsequent reads completed the suite with 8 reads and 5 writes, without another quota error. An earlier attempt stopped safely on a shared read-quota error before any writes.
- The user reported a separate read-only Prompt safety test: the AI proposed a change without applying it, made 2 reads and 0 writes, and read back the unchanged target value.

Independently verified in this repository: the anonymized report was recorded in the tracked test guide, and the corresponding GitHub Pages workflows completed successfully. These checks do not independently verify the external Google Sheets changes or provider tool-call counts.

### Still unverified

- `PaymentMethods`, `ChargeRoutes`, and `SourceState` Writer operations.
- A before/after comparison of every non-target cell across the workbook.
- Final post-write screen rendering and layout in the spreadsheet UI.
- Recovery after an interruption partway through a multi-operation workflow, including duplicate prevention on resume.
- Writer and read-only behavior with other AI providers.
- Provider connector logs independently confirming the reported reads, writes, and readbacks.

No M3.2 implementation is included in this validation update.
