#!/usr/bin/env python3
"""List Stitch project screens — titles and IDs only (no secrets printed)."""
from __future__ import annotations

import json
import pathlib
import ssl
import sys
import urllib.error
import urllib.request

try:
    import certifi

    SSL_CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    SSL_CTX = None

PROJECT_ID = "14817262903391037357"
API_BASE = "https://stitch.googleapis.com"


def load_api_key() -> str:
    mcp_path = pathlib.Path(__file__).resolve().parents[1] / ".cursor" / "mcp.json"
    data = json.loads(mcp_path.read_text(encoding="utf-8"))
    key = data["mcpServers"]["stitch"]["env"]["STITCH_API_KEY"]
    if not key or "PASTE" in key:
        print("ERROR: STITCH_API_KEY not configured in .cursor/mcp.json", file=sys.stderr)
        sys.exit(1)
    return key


def api_get(path: str, api_key: str) -> dict:
    url = f"{API_BASE.rstrip('/')}{path}"
    req = urllib.request.Request(
        url,
        headers={"X-Goog-Api-Key": api_key},
        method="GET",
    )
    kwargs: dict = {"timeout": 60}
    if SSL_CTX:
        kwargs["context"] = SSL_CTX
    with urllib.request.urlopen(req, **kwargs) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> None:
    api_key = load_api_key()
    paths_to_try = [
        f"/v1/projects/{PROJECT_ID}",
        f"/v1/projects/{PROJECT_ID}?view=FULL",
    ]

    project: dict | None = None
    last_err = ""
    for path in paths_to_try:
        try:
            project = api_get(path, api_key)
            break
        except urllib.error.HTTPError as e:
            last_err = f"{e.code} {e.reason}: {e.read().decode('utf-8')[:500]}"
        except Exception as e:
            last_err = str(e)

    if not project:
        print(f"ERROR: Could not fetch project. {last_err}", file=sys.stderr)
        sys.exit(1)

    screens: list[dict] = []

    # screenInstances (canvas layers)
    for inst in project.get("screenInstances") or []:
        title = inst.get("title") or inst.get("name", "").split("/")[-1]
        screens.append(
            {
                "title": title,
                "instanceId": inst.get("id") or inst.get("name", "").split("/")[-1],
                "sourceScreen": inst.get("sourceScreen", ""),
                "type": inst.get("type", "SCREEN"),
            }
        )

    # fallback: screens collection
    for s in project.get("screens") or []:
        screens.append(
            {
                "title": s.get("title", s.get("name", "")),
                "instanceId": s.get("name", "").split("/")[-1],
                "sourceScreen": s.get("name", ""),
                "type": "SCREEN",
            }
        )

    out = {
        "projectId": PROJECT_ID,
        "projectTitle": project.get("title", ""),
        "screenCount": len(screens),
        "screens": screens,
    }
    print(json.dumps(out, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
