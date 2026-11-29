#!/usr/bin/env python3
"""
Pull the BioKG-Align leaderboard from CodaBench and write the site's snapshot
(results/live/codabench.json at the repository root).

Runs inside the deploy workflow, before the site build. It uses only the
PUBLIC, unauthenticated CodaBench API:

    GET /api/competitions/<pk>/                          -> the phases (one per edition)
    GET /api/phases/<pk>/get_leaderboard/?page_size=all  -> that phase's entries

No credentials are needed, and none should be added.

The benchmark's CodaBench id comes from the environment variable
CODABENCH_COMPETITION (a repository variable in the workflow). While it is
unset the script exits 0 without writing anything, so the workflow is a no-op
until the benchmark exists on CodaBench.

Output, read by site/lib/leaderboard.mjs:
{
  "fetched_at": "<ISO-8601 UTC>",
  "competition_url": "https://www.codabench.org/competitions/<pk>/",
  "phases": [
    {"id": <phase pk>, "name": "<phase name>",
     "rows": [{"system", "team", "date", "scores": {<column_key>: float},
               "external_resources", "code_url"}]}
  ]
}
Score keys are whatever the scoring program writes (preferred_typed_mrr, ...);
the site shows any key, with a display name for the ones it knows.

A row's "system", "team", "external_resources" and "code_url" come from the
submission form (fact sheet) of the benchmark. The keys tried for each are
listed in FACT_KEYS; add a key there if the form names a field differently.
"""
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone

BASE = os.environ.get("CODABENCH_BASE", "https://www.codabench.org").rstrip("/")
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "results", "live", "codabench.json")

FACT_KEYS = {
    "system": ("method_name", "method-name", "system_name", "system-name", "method", "system"),
    "team": ("team", "team_name", "team-name"),
    "external_resources": ("external_resources", "external-resources"),
    "code_url": ("code_url", "code-url", "code"),
}


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "biokg-align-site-sync"})
    with urllib.request.urlopen(req, timeout=60) as response:
        return json.load(response)


def fact(facts, field):
    for key in FACT_KEYS[field]:
        value = facts.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def phase_rows(phase_pk):
    board = get_json(f"{BASE}/api/phases/{phase_pk}/get_leaderboard/?page_size=all")
    rows = []
    for sub in board.get("submissions", []):
        scores = {}
        for score in sub.get("scores", []):
            try:
                scores[score["column_key"]] = float(score["score"])
            except (KeyError, TypeError, ValueError):
                continue
        if not scores:
            continue
        facts = sub.get("fact_sheet_answers") or {}
        org = sub.get("organization")
        org_name = org.get("name") if isinstance(org, dict) else org
        rows.append({
            "system": fact(facts, "system") or sub.get("owner") or "unnamed",
            "team": fact(facts, "team") or org_name or sub.get("owner"),
            "date": sub.get("created_when"),
            "scores": scores,
            "external_resources": fact(facts, "external_resources"),
            "code_url": fact(facts, "code_url"),
        })
    return rows


def main():
    pk = os.environ.get("CODABENCH_COMPETITION", "").strip()
    if not pk:
        print("CODABENCH_COMPETITION is unset: nothing to fetch.")
        return 0

    competition = get_json(f"{BASE}/api/competitions/{pk}/")
    phases = []
    for phase in competition.get("phases") or []:
        phases.append({
            "id": phase.get("id"),
            "name": phase.get("name") or f"Phase {phase.get('id')}",
            "rows": phase_rows(phase["id"]),
        })
    snapshot = {
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "competition_url": f"{BASE}/competitions/{pk}/",
        "phases": phases,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as handle:
        json.dump(snapshot, handle, indent=1)
        handle.write("\n")
    print(f"wrote {os.path.normpath(OUT)}: " + ", ".join(f"{p['name']}: {len(p['rows'])} rows" for p in phases))
    return 0


if __name__ == "__main__":
    sys.exit(main())
