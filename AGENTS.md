# poi-katsu Agent Instructions

## Product and architecture
- Implement MVP-1.1 as a static web application deployable to GitHub Pages; do not add a backend or hosted LLM service.
- Follow ABSA'n / BBPuHs: Bring Your Own AI and Browser, Prompt as Application, URL as Interface, Human-in-the-loop, and Static-first.
- Keep deterministic calculations in application logic; an LLM may explain results but is not the source of truth.
- Treat the user-selected Google Spreadsheet as BYOD (Bring Your Own Data), the external source of truth for that dataset.
- The GHP browser app reads the BYOD source only; do not add browser-side write APIs or OAuth write scopes. AI-side direct Sheets updates are a separate capability permitted only by the explicitly requested M3.1 Writer Prompt, through the user's authorized connector, and after a clear user update request.

## Data and security
- Browser OAuth and Sheets access remain read-only (`spreadsheets.readonly`). Do not implement browser write APIs or automatic application of AI proposals. The Writer Prompt may instruct a capable AI connector to write only under explicit user request and its read-before/write/read-after rules.
- Keep OAuth access tokens in memory by default. The user-approved personal-use experiment may persist a token and absolute expiry in localStorage only after an explicit opt-in; purge both on expiry, HTTP 401, explicit revoke, or when the option is disabled. Never place tokens in tracked files, URLs, logs, screenshots, or fixtures.
- Treat opted-in localStorage tokens as readable by any JavaScript executing on the same origin. Do not recommend this mode for family rollout or general availability until that exposure and the readonly scope are re-evaluated.
- Use text-only DOM insertion for spreadsheet values. Treat all sheet content as untrusted.
- Use synthetic data for examples and tests. Validate any migration only against a copy of the workbook.
- Keep browser configuration in a local ignored file with a tracked dummy example.

## Workflow
- Read `docs/HANDOFF.md` and `docs/IMPLEMENTATION_PLAN.md` before changing data models.
- Record confirmed schema and unresolved questions in `docs/schema.md`; only record anonymized structure.
- Keep implementation changes small and explain any assumptions in the implementation plan.
- Run project checks when requested by the implementation plan; never deploy or modify production spreadsheets without explicit user confirmation.
