#!/usr/bin/env python3
"""Download all Stitch screen HTML to .stitch/refs/ for offline inspection."""
from __future__ import annotations

import json
import pathlib
import re
import ssl
import urllib.error
import urllib.request

try:
    import certifi

    SSL_CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    SSL_CTX = None

ROOT = pathlib.Path(__file__).resolve().parents[1]
API_BASE = "https://stitch.googleapis.com"


def load() -> tuple[str, str, list[dict]]:
    key = json.loads((ROOT / ".cursor" / "mcp.json").read_text("utf-8"))[
        "mcpServers"
    ]["stitch"]["env"]["STITCH_API_KEY"]
    meta = json.loads((ROOT / ".stitch" / "metadata.json").read_text("utf-8"))
    return key, meta["projectId"], meta["screens"]


def api_get(path: str, api_key: str) -> dict:
    req = urllib.request.Request(
        f"{API_BASE}{path}", headers={"X-Goog-Api-Key": api_key}, method="GET"
    )
    kwargs: dict = {"timeout": 90}
    if SSL_CTX:
        kwargs["context"] = SSL_CTX
    with urllib.request.urlopen(req, **kwargs) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download(url: str) -> str:
    kwargs: dict = {"timeout": 90}
    if SSL_CTX:
        kwargs["context"] = SSL_CTX
    with urllib.request.urlopen(url, **kwargs) as resp:
        return resp.read().decode("utf-8")


def slug(title: str) -> str:
    s = title.replace(" - UCP Skripsi", "").replace(" - UNCP Skripsi", "")
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s or "screen"


def main() -> None:
    api_key, project_id, screens = load()
    out_dir = ROOT / ".stitch" / "refs"
    out_dir.mkdir(parents=True, exist_ok=True)

    for sc in screens:
        screen_id = sc["screenId"]
        detail = api_get(f"/v1/projects/{project_id}/screens/{screen_id}", api_key)
        html_obj = detail.get("htmlCode") or {}
        dl = html_obj.get("downloadUrl") or html_obj.get("uri")
        name = slug(sc.get("stitchTitle", screen_id))
        if not dl:
            print(f"SKIP {name}: no html downloadUrl")
            continue
        html = download(dl)
        target = out_dir / f"{name}.html"
        target.write_text(html, encoding="utf-8")
        print(f"OK   {name}.html ({len(html)} bytes)")


if __name__ == "__main__":
    main()
