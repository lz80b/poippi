#!/usr/bin/env python3
"""Assemble the public GitHub Pages artifact without repository documentation."""
import json
import os
import re
import shutil
from pathlib import Path

client_id = os.environ.get("GOOGLE_CLIENT_ID", "")
if not re.fullmatch(r"[^\s\"']+\.apps\.googleusercontent\.com", client_id):
    raise SystemExit("Set the repository Actions variable GOOGLE_CLIENT_ID to the OAuth web client ID.")

site = Path("_site")
if site.exists():
    shutil.rmtree(site)
site.mkdir()
for name in ("index.html", "styles.css", "favicon.svg"):
    shutil.copy2(name, site / name)
shutil.copytree("src", site / "src")
shutil.copytree("ai", site / "ai")
for markdown_file in (site / "ai").rglob("*.md"):
    shutil.copy2(markdown_file, markdown_file.with_suffix(".txt"))
config = "window.POI_KATSU_CONFIG = " + json.dumps({"googleClientId": client_id}) + ";\n"
(site / "config.js").write_text(config, encoding="utf-8")
