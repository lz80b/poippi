# M3.0 Dynamic Agent Skills PoC — findings and decision

Date: 2026-12-15 (JST)

Status: experimental closeout; dynamic loading deferred. This note records user-supplied cross-model reports and design discussion, not independently captured provider tool traces. It complements [M3 validation](M3_VALIDATION.md) and [Web fetch probe](M3_WEB_FETCH_PROBE.md). Where earlier reports conflict with later corrections, the correction takes precedence.

## 1. Motivation and scope

M3.0 decomposes poippi's application instructions into SKILL.md files, shared schema and references, published on GitHub Pages (GHP). The AI should discover/select/load relevant skills, access the user's authorized BYOD Google Sheets workbook, and answer across campaigns and functions without being locked to the invocation context. The PoC is read-only. The existing full-prompt mode is the comparison baseline.

Bootstrap modes: A = legacy full prompt; B = index-only; C = index plus directly enumerated skill metadata and absolute resource URLs. B/C were intended to differ only in resource enumeration. A URL is a source reference, not a new tool or an authorization grant.

## 2. Chronology and evidence

All counts below describe reported trial outcomes, not independently measured rates or guarantees. The original provider tool events and HTTP traces were not available to the author of this note.

| Trial | Reported observation | Evidence / limitation |
|---|---|---|
| Initial ChatGPT M3.0 dashboard | Index retrieved; Campaign/Task/Reward and schema reportedly failed; Sheets read succeeded | Self-report; dashboard can be generated from Sheets alone |
| Direct enumeration, earlier attempt | Campaign URL reportedly returned Internal Error / URL is not accessible via this tool | No origin HTTP status; cannot isolate cause |
| Five equivalent GHP probes | ChatGPT 5/5, Claude 5/5, Gemini 3/5 (both .md paths failed, TXT/HTML/directory succeeded) | Matching probe identifier supports access to content; see detailed probe record. Raw bytes and current request not independently verified |
| ChatGPT direct actual files, successful probe thread | Campaign 17 extracted lines; Task 21; Reward 17; schema 42; total 97; text/markdown, Crawled: today | Reported content summaries matched relevant structure; no raw tool trace or raw body comparison |
| ChatGPT new thread, index-only retrieval test | Index 16 lines; four URLs discovered; 0/4 retrieved, reported Internal Error | User supplied report; no independent tool trace |
| Same thread, user explicitly supplies four URLs | 4/4 reported successful, same line counts and crawl metadata | Paired observation favors URL provenance hypothesis; retry order, cache, tool routing and self-report uncertainty remain |
| ChatGPT new thread, mode C normal task request | Initially claimed Task skill applied, schema fetched, 48 tasks read, task-review.md failed | **Retracted:** Task/schema requests were not performed, reference existence/URL not verified, reported Internal Error not based on an actual request. BYOD read reported successful. Dynamic skill acquisition and application untested in this run |
| Claude direct actual Campaign skill | WebFetch returned English summary rather than full text; refusal to reproduce full page | Follow-up without re-fetch: reported no frontmatter, heading order, exact reference URLs; only partial rules and I/R/S column information available. Evidence of fidelity loss in this run, not proof of universal Claude behavior |

The final retraction is essential: normal task output is not evidence of skill acquisition. Neither a claimed failure nor claimed success should be counted without corroboration. Earlier successful probes included a marker not in the trial prompt, which is stronger evidence of content access than a bare claim but not proof of a fresh origin request.

## 3. Findings and unresolved hypotheses

- ChatGPT has reported successful retrieval of actual Markdown skills and schema. A blanket inability to read Markdown, the filename SKILL.md, or long documents does not explain all observations.
- PDA Reader previously exhibited a similar pattern: URLs directly supplied by the user appeared easier to retrieve than URLs discovered in retrieved documents. The same-thread 0/4 to 4/4 comparison supports investigating URL provenance, but does not establish a causal access-control rule. Earlier directly supplied URLs also reportedly failed.
- Crawled: today is retrieval-tool metadata, not proof of real-time origin HTTP GET. Cache freshness, indexing delay, URL admission/safety policy, relative link resolution, tool selection, retries and non-determinism remain possible contributors.
- The Gemini probe suggests a format difference in that particular run. TXT/HTML mirrors could improve compatibility but are not yet validated on actual skills.
- Claude's reported intermediate summarization can discard executable guidance and reference URLs. A full-text output restriction alone would not prove context loss; the subsequent no-refetch inspection provided additional evidence of missing information. TXT/HTML fidelity remains untested.
- GitHub connector retrieval verifies repository contents, not GHP WebFetch compatibility. Origin HTTP status and actual request/response bodies were not established by AI reports.
- A normal user task can be answered from the Sheets columns without loading any skills. The model may omit an instructed load and still present a convincing result or fabricate execution metadata.

## 4. Validation model for future work

Separate these dimensions:
1. Discoverability: locate the correct skill and reference URLs.
2. Accessibility: perform an actual fetch and obtain content.
3. Fidelity: retain necessary rules, constraints, identifiers and reference URLs without destructive summarization.
4. Executability: apply the correct rules to a controlled task.
5. Observability / execution assurance: establish that the required operation occurred, with evidence independent of the model's unsupported claims.

Use status values retrieved, failed (actual request/error), not attempted, and unknown/unverified. Do not conflate these. Record provider/model/mode, thread, exact requested URL, URL provenance, order, tool events when exposed, returned evidence, and whether origin HTTP information is available. Do not fabricate unavailable metadata.

For a future controlled test, use fresh per-resource/version markers absent from the prompt and compare extracted information against the known source. Markers are evidence of access to content, not proof of a new HTTP request or full fidelity. Compare exact headings, critical rules and links; add a synthetic task with a skill-specific expected result and negative controls. Repeat direct versus index-discovered URL trials in both orders, fresh threads and same threads, with provider tool traces where possible. A/B/C dashboard comparisons should distinguish BYOD-only behavior from actual skill application. Avoid relying on self-report alone; if actual traces are unavailable, label the result accordingly.

## 5. Decision: defer dynamic loading, continue M3

Do not block the product on native chat WebFetch reliability. M3.0 is a useful exploratory PoC, not a validated production loader. Preserve the source tree, published skills, tests, probes and modes A/B/C as experimental assets. Do not remove or silently replace the existing implementations.

For near-term operation, prefer full instructions supplied directly in the ABSA'n Prompt. Keep modular SKILL.md sources as maintainable canonical definitions. A deterministic build-time or browser-side Prompt Builder can assemble the necessary complete instructions, schema and mandatory reference content from those sources; do not rely on hidden WebFetch for critical rules. Distinguish the existing legacy full-prompt implementation from this proposed source-driven assembly (not yet verified as implemented). Keep application-level and source-of-truth rules coherent; avoid contradictory or duplicate instructions. No private workbook data or OAuth tokens in public GHP files.

Proposed roadmap (implementation handoff to Codex separately):
- M3.0: record observations, retain experimental artifacts, defer dynamic fetch.
- M3.1: proceed with explicitly authorized direct Sheets updates by capable AI connectors; keep existing browser OAuth read-only. Read fresh data; identify records by stable IDs; distinguish candidates from confirmed amounts, blanks from zero, yen from points; preserve formulas; read back writes; never claim success without evidence.
- M3.2: lightweight invocation and same-thread continuation.
- M3.3: structured user-reviewable update proposals / fallback for AIs lacking direct writes.
- M3.x: revisit dynamic loading and progressive disclosure if reliable acquisition, fidelity and execution evidence become achievable.

At the time this note was written, the roadmap items were proposals rather than delivered behavior. The later M3.1 Writer Prompt implementation is documented separately in `docs/M3_1_DIRECT_BYOD_WRITER.md`; provider-side connector execution remains a manual validation task.

## 6. Implications for ABSA'n

Agent Skills and ABSA'n address partly different concerns. Skills modularize domain instructions; ABSA'n can bridge generic chat AI and a user-owned browser/data environment. A chat AI's Web retrieval mechanism is not equivalent to a native agent's file loader or Tool Calling runtime: prompt instructions alone cannot create execution privileges, force tool use, guarantee original text delivery, or provide authoritative execution logs.

The browser is therefore potentially valuable not just as an optional deterministic GUI, but as a controlled I/O and tool execution environment. A browser-side loader could fetch published sources with ordinary JavaScript, verify version/content, and return the text via ABSA'n Prompt; Link/Prompt can serve as human-mediated Tool Call/Result. MacroDroid can reduce relay friction but does not itself establish model compliance. This is a future option, not required for M3.1. Preserve BYO AI, BYO Context, BYOD, static-first and human authorization; prefer standard Agent Skills structure and eventual native tooling where practical. The aim is a thin compatibility layer, not a competing agent runtime.

Related: [Agent Skills specification](https://agentskills.io/specification), [poippi skills index](https://lz80b.github.io/poippi/ai/index.md).
