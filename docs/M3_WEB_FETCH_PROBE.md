# M3.0 Web fetch compatibility probe

This experiment compares the retrieval behavior of five equivalent GHP paths. Each response contains the same unique probe text. The unique text is intentionally omitted from all three trial prompts below.

## Direct URLs

- Markdown lowercase: https://lz80b.github.io/poippi/ai/probe/test.md
- Markdown skill filename: https://lz80b.github.io/poippi/ai/probe/SKILL.md
- Plain text: https://lz80b.github.io/poippi/ai/probe/test.txt
- HTML file: https://lz80b.github.io/poippi/ai/probe/test.html
- Directory index: https://lz80b.github.io/poippi/ai/probe/test/

## Trial prompt: ChatGPT

```text
This is a web retrieval compatibility test. Independently retrieve each exact URL below. Do not use another page as an intermediary and do not infer content from a filename.

https://lz80b.github.io/poippi/ai/probe/test.md
https://lz80b.github.io/poippi/ai/probe/SKILL.md
https://lz80b.github.io/poippi/ai/probe/test.txt
https://lz80b.github.io/poippi/ai/probe/test.html
https://lz80b.github.io/poippi/ai/probe/test/

For each URL, report whether the body was retrieved. If retrieved, quote the exact body and state whether it contains a unique probe identifier. If retrieval failed, report the exact error message and URL. Do not guess or fabricate any response content. Keep the result as one row per URL.
```

## Trial prompt: Claude

```text
This is a web retrieval compatibility test. Independently retrieve each exact URL below. Do not use another page as an intermediary and do not infer content from a filename.

https://lz80b.github.io/poippi/ai/probe/test.md
https://lz80b.github.io/poippi/ai/probe/SKILL.md
https://lz80b.github.io/poippi/ai/probe/test.txt
https://lz80b.github.io/poippi/ai/probe/test.html
https://lz80b.github.io/poippi/ai/probe/test/

For each URL, report whether the body was retrieved. If retrieved, quote the exact body and state whether it contains a unique probe identifier. If retrieval failed, report the exact error message and URL. Do not guess or fabricate any response content. Keep the result as one row per URL.
```

## Trial prompt: Gemini

```text
This is a web retrieval compatibility test. Independently retrieve each exact URL below. Do not use another page as an intermediary and do not infer content from a filename.

https://lz80b.github.io/poippi/ai/probe/test.md
https://lz80b.github.io/poippi/ai/probe/SKILL.md
https://lz80b.github.io/poippi/ai/probe/test.txt
https://lz80b.github.io/poippi/ai/probe/test.html
https://lz80b.github.io/poippi/ai/probe/test/

For each URL, report whether the body was retrieved. If retrieved, quote the exact body and state whether it contains a unique probe identifier. If retrieval failed, report the exact error message and URL. Do not guess or fabricate any response content. Keep the result as one row per URL.
```

## curl verification

Run `scripts/check-gh-pages-probes.sh` after the Pages deployment. For each path it prints the response headers, final HTTP status, Content-Type, redirect count, effective URL, and response body. `redirect_count=0` means no redirect occurred.

Do not interpret an AI report of index retrieval as proof that any probe body was retrieved. Record the five URL results individually for each provider.

## Observed ChatGPT result

Tested 2026-12-15. ChatGPT was instructed to request each exact URL independently, without an intermediary page. It reported successful body retrieval for all five URLs, including `SKILL.md` (5/5; no retrieval errors). It reported `text/markdown` for both Markdown paths, `text/plain` for the TXT path, and `text/html` for the HTML file and directory index. The same probe identifier, `PWFP-20261215-7C91E4A2`, was present in all five extracted bodies. The reported extracted text was `POIPPI_WEB_FETCH_PROBE=PWFP-20261215-7C91E4A2 lz80b.github.io` for each URL.

The extracted text reported by the retrieval tool included the host name `lz80b.github.io` after the probe text. This is a tool-extracted representation, not independently verified raw HTTP response bytes. The report did not expose status codes, trailing newlines, raw HTML markup, or cache behavior.

This result shows that direct URL retrieval worked for these probe resources in this ChatGPT run. It does not establish that the actual M3 skill documents or references are retrieved successfully, and it does not resolve the earlier failure when following URLs discovered inside the index. Those are separate checks in `docs/M3_VALIDATION.md`.

## Additional retrieval report (provider not specified)

A subsequent user-provided report also states that all five exact URLs were fetched directly and each reported the identifier `PWFP-20261215-7C91E4A2`. The report explains that its fetch tool converts pages to Markdown and passes them through a small model, so its output is not always the raw response body.

| URL path | Reported result | Body evidence |
|---|---|---|
| `test.md` | Retrieved; identifier present | Probe line quoted verbatim |
| `SKILL.md` | Retrieved; identifier present | Probe line quoted verbatim |
| `test.txt` | Retrieved; identifier present | Tool described a one-line page; not quoted as a verbatim body |
| `test.html` | Retrieved; identifier present | Tool described the page title and code block; raw HTML unavailable |
| `test/` | Retrieved; identifier present | Tool described the title and code block; raw body unavailable |

The second report supports successful direct retrieval across the five URL forms. For TXT and HTML-derived output, it confirms only the converted representation described by that tool, not exact response bytes or raw markup. The provider and test date were not stated in the report. As above, this probe does not verify retrieval of the actual M3 skill files or nested-link traversal.
