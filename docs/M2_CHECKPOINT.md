# M2 checkpoint before M3

Checkpoint date: 2026-12-15 (JST)

This document records the repository state before the planned M3 refactor. The checkpoint is intended to make the current behavior, constraints, and verification evidence recoverable before files are reorganized.

## Repository state

- Repository: `lz80b/poippi`
- Branch: `main`
- M2 feature commit: `656ee74` (`Add M2 campaign task management`)
- MacroDroid fetch experiment: `ebe400a` (`Add MacroDroid fetch experiment`)
- Navigation comparison experiments: `eb87c00` (`Add MacroDroid navigation experiments`)
- GitHub Pages deployment for `eb87c00`: Actions run `49332465815`, succeeded.
- Working tree was clean when this checkpoint was prepared.

## Current architecture and behavior

- GitHub Pages serves a static frontend; there is no application backend.
- Google Sheets is BYOD and the external source of truth. OAuth requests `spreadsheets.readonly` only.
- Existing five workbook tabs are read-only. `Tasks` is an optional sixth tab: old workbooks without it remain supported. The app does not create tabs or write data.
- The M2 task model uses columns A:K, JST date grouping, task dependencies, anomaly reporting, navigation, and read-only `open-task` / `open-home` links.
- ABSA'n Prompt previews selected campaign data with related Rewards and Tasks before the user shares or copies it.
- The explicit opt-in OAuth token persistence experiment remains. Tokens are never placed in URLs or prompts; same-origin JavaScript exposure and `spreadsheets.readonly` scope need review before wider rollout.
- MacroDroid experiments are visible without Google authorization. The retained fetch request is `GET http://127.0.0.1:8080/absan-test` with `mode: 'no-cors'`. A/B/C comparisons use a regular anchor, `location.href`, and `window.open` to the same URL. No copy or close behavior is attached.

## MacroDroid observation

The first fetch attempt was reported as unsuccessful. A subsequent retry was reported by the user as successful, and fetch is the intended approach going forward. A resolved `no-cors` fetch produces an opaque response and is not proof of MacroDroid execution; the device's MacroDroid execution history is the verification signal. The A/B/C controls are retained as comparison experiments unless a later change removes them.

## M2 verification evidence

- `npm test`: 21 assertions passed across the Node test suites.
- `python3 -B -m unittest tests/safety_checks.py`: 8 checks passed.
- `node --check src/app.js`: passed.
- `git diff --check`: passed.
- `scripts/build-pages.py` built successfully in a temporary directory using a synthetic OAuth client ID. No actual client ID or personal workbook data was included in the artifact or repository.
- GitHub Actions Pages deployment for `eb87c00`: succeeded.
- User-reported physical-device observation: MacroDroid fetch worked after retry. This is recorded as a user observation, not an automated test result.

## Constraints for M3

1. Start from the tag `m2-checkpoint-2026-12-15` and preserve this document as the baseline record.
2. Keep the static-first, BYOD, read-only Sheets, no-token-in-URL, and no-personal-data-in-repository constraints unless the product owner explicitly changes them.
3. Do not migrate the production workbook or add Tasks to it. Validate any schema migration on a copy first.
4. Preserve the currently working OAuth continuity, ABSA'n Links/Prompt, and MacroDroid fetch behavior while refactoring; add regression coverage before moving or replacing modules.
5. M3 scope and acceptance criteria have not yet been specified. Record its design and migration sequence before broad structural changes.

