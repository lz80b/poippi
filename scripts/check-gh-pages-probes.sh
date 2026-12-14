#!/usr/bin/env bash
set -euo pipefail

base_url="https://lz80b.github.io/poippi/ai/probe"
paths=("test.md" "SKILL.md" "test.txt" "test.html" "test/")
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

for path in "${paths[@]}"; do
  url="${base_url}/${path}"
  headers_file="${tmp_dir}/headers"
  body_file="${tmp_dir}/body"
  printf '\n=== %s ===\n' "$url"
  curl --silent --show-error --location --max-redirs 10 \
    --dump-header "$headers_file" --output "$body_file" \
    --write-out 'HTTP status: %{http_code}\nContent-Type: %{content_type}\nRedirect count: %{num_redirects}\nEffective URL: %{url_effective}\n' \
    "$url"
  printf '%s\n' 'Response headers:'
  cat "$headers_file"
  printf '%s\n' 'Response body:'
  cat "$body_file"
  printf '\n'
done
