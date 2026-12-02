"""Read-only verification of the pinned Veraphify migration, not product qualification."""
import json
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OLD_TREE = "b7d9674a1a2383552491adcfb492b01db5d42e74"

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

def require(condition, message):
    if not condition:
        raise SystemExit(message)

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

require(git("rev-parse", "HEAD") == os.environ["GITHUB_SHA"], "Unexpected checkout")
require(git("rev-parse", "HEAD:legacy") == OLD_TREE, "Legacy archive tree changed")
for section, count in (("ideas", 37), ("features", 40)):
    original = {p.name: read(p) for p in (ROOT / "legacy" / section / "records").glob("*.json")}
    current = {p.name: read(p) for p in (ROOT / section / "records").glob("*.json")}
    require(len(original) == count and original.keys() <= current.keys(), "Original record identity missing")
    for name, before in original.items():
        after = current[name]
        mutable = {"evidence"} if section == "ideas" else {"evidence", "testing", "lifecycle_status"}
        for key, value in before.items():
            if key not in mutable:
                require(after.get(key) == value, f"{name}: changed {key}")
        if section == "features":
            expected = "implemented" if before["lifecycle_status"] == "verified" else before["lifecycle_status"]
            require(after["lifecycle_status"] == expected, f"{name}: unexpected lifecycle")
            expected_test = before["testing"]["status"] if before["testing"]["status"] in {"untested", "planned", "in_progress"} else "untested"
            require(after["testing"] == {"status": expected_test}, f"{name}: unexpected test status")
            require(any(e["source_sha"] == "046697b9babf215b8cf1950644c5d8b8d9ba0d65" and e["source_path"] == f"{section}/records/{name}" for e in after["evidence"]), f"{name}: original evidence reference missing")
        else:
            expected = []
            for e in before["evidence"]:
                import re
                if e.get("repository") and re.fullmatch(r"[a-f0-9]{40}", e.get("commit", "")) and e.get("path"):
                    expected.append({k: e[k] for k in ("relation", "claim", "repository", "commit", "path")})
                else:
                    expected.append({"relation": "context", "claim": "Historical record reports: " + e["claim"] + (" | Original reference: " + e["url"] if e.get("url") else ""), "repository": "vixttha/Veraphify", "commit": "046697b9babf215b8cf1950644c5d8b8d9ba0d65", "path": f"{section}/records/{name}"})
            require(after["evidence"] == expected, f"{name}: idea evidence differs")
    print(f"{section}: {count}/{count} identity and preserved-field checks passed")
print("Exact legacy tree preserved; no historical test or release claim newly qualified.")
