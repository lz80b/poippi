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
