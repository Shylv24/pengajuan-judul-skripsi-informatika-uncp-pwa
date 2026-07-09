#!/usr/bin/env python3
"""Fetch Stitch screen titles and test HTML code access."""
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
    return data["mcpServers"]["stitch"]["env"]["STITCH_API_KEY"]


def api_get(path: str, api_key: str) -> dict | None:
    url = f"{API_BASE.rstrip('/')}{path}"
    req = urllib.request.Request(url, headers={"X-Goog-Api-Key": api_key}, method="GET")
    kwargs: dict = {"timeout": 60}
    if SSL_CTX:
        kwargs["context"] = SSL_CTX
    try:
        with urllib.request.urlopen(req, **kwargs) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return {"_error": e.code, "_body": e.read().decode("utf-8")[:300]}
    except Exception as e:
        return {"_error": str(e)}


def screen_id_from_source(source: str) -> str:
    return source.rsplit("/", 1)[-1] if source else ""


def main() -> None:
    api_key = load_api_key()
    project = api_get(f"/v1/projects/{PROJECT_ID}", api_key)
    if not project or "_error" in project:
        print(json.dumps({"error": "project fetch failed", "detail": project}, indent=2))
        sys.exit(1)

    results = []
    for inst in project.get("screenInstances") or []:
        if inst.get("type") == "DESIGN_SYSTEM_INSTANCE":
            results.append(
                {
                    "layerType": "DESIGN_SYSTEM",
                    "instanceId": inst.get("id", ""),
                    "title": "(Design System)",
                    "screenId": "",
                    "htmlAccessible": None,
                }
            )
            continue

        source = inst.get("sourceScreen", "")
        screen_id = screen_id_from_source(source) or inst.get("id", "")
        if not screen_id or screen_id.startswith("assets_"):
            continue

        detail = api_get(f"/v1/projects/{PROJECT_ID}/screens/{screen_id}", api_key)
        title = ""
        html_ok = False
        html_err = ""
        if detail and "_error" not in detail:
            title = detail.get("title") or detail.get("displayName") or ""
            html = detail.get("htmlCode") or {}
            dl = html.get("downloadUrl") or html.get("uri")
            if dl:
                html_ok = True
            else:
                html_err = "no htmlCode.downloadUrl"
        else:
            html_err = str(detail)

        results.append(
            {
                "layerType": inst.get("type", "SCREEN"),
                "title": title,
                "screenId": screen_id,
                "instanceId": inst.get("id", ""),
                "htmlAccessible": html_ok,
                "htmlError": html_err if not html_ok else "",
            }
        )

    print(json.dumps({"projectTitle": project.get("title"), "layers": results}, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
