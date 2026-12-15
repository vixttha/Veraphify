"""Retain and verify exact public main-run fixture ZIPs separately from candidate evidence."""
import base64
import hashlib
import io
import json
import re
import subprocess
import sys
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INDEX = json.loads((ROOT / "main-evidence.json").read_text(encoding="utf-8"))
REPO = INDEX["repository"]
MAX_ZIP = 1024 * 1024
MAX_UNPACKED = 16 * 1024 * 1024

def require(ok, reason):
    if not ok:
        raise RuntimeError(reason)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def api(path):
    return subprocess.check_output(["gh", "api", "repos/" + REPO + "/" + path])

def verify(row, pin, raw):
    require(0 < len(raw) <= MAX_ZIP and len(raw) == pin["bytes"] and sha(raw) == pin["sha256"], "ZIP bytes/digest")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        names = z.namelist()
        require(len(names) == len(set(names)) and len(names) <= 100 and sum(x.file_size for x in z.infolist()) <= MAX_UNPACKED, "ZIP inventory")
        require(z.testzip() is None, "ZIP CRC")
        context = json.loads(z.read("evidence-context.json"))
        expected = {"github_run_id": str(row["run_id"]), "github_run_attempt": str(row["attempt"]), "github_event_name": "push", "github_ref": "refs/heads/main", "github_workflow_ref": REPO + "/.github/workflows/test-vault.yml@refs/heads/main", "github_workflow_sha": row["source"], "checkout_sha": row["adapter_sha"], "product_sha": row["source"]}
        require(all(context.get(k) == v for k,v in expected.items()), "main evidence context mismatch")
        receipt = json.loads(z.read("receipt.json"))
        require(receipt["repository"] == "example/graphify-fixture" and sha(z.read("graph.json")) == receipt["graph_sha256"], "fixture graph/identity")
        for path, digest in receipt["source_sha256"].items():
            require(sha(z.read("source-blobs/" + path)) == digest, "fixture source hash")
        require(sha(z.read("case-plan.json")) == row.get("case_plan_sha256", sha(z.read("case-plan.json"))), "case-plan digest")
        result = {"id": pin["id"], "sha256": pin["sha256"], "bytes": len(raw), "git_blob": hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest(), "context": context, "fixture_graph_sha256": receipt["graph_sha256"], "fixture_source_files": len(receipt["source_sha256"]), "case_plan_sha256": sha(z.read("case-plan.json"))}
    return result

def main():
    require(REPO == "vixttha/Veraphify", "unexpected repository")
    require(len(INDEX["records"]) == 2, "unexpected integration inventory")
    transfer = "--transfer" in sys.argv[1:]
    for row in INDEX["records"]:
        name = row["version"] + "-main-" + str(row["run_id"]) + "-attempt-" + str(row["attempt"]) + ".zip"
        path = ROOT / "verification" / name
        require(re.fullmatch(r"v0\.0\.9\.[34]", row["version"]) is not None, "version scope")
        if INDEX["materialized"]:
            require(path.is_file(), "missing retained main ZIP")
            pin = row["artifact"]
            result = verify(row, pin, path.read_bytes())
            require(result == row["verified"], "retained result drift")
        else:
            require(transfer and not path.exists(), "transfer not authorized or unexpected preexisting file")
            deadline = time.monotonic() + 240
            while True:
                run = json.loads(api("actions/runs/" + str(row["run_id"])))
                require(run["head_sha"] == row["source"] and run["head_branch"] == "main" and run["event"] == "push" and run["run_attempt"] == row["attempt"], "run identity mismatch")
                if run["status"] == "completed":
                    require(run["conclusion"] == "success", "main run failed")
                    break
                require(time.monotonic() < deadline, "main run not completed within bounded transfer")
                time.sleep(5)
            jobs = json.loads(api("actions/runs/" + str(row["run_id"]) + "/jobs?per_page=100"))["jobs"]
            require(len(jobs) == 3 and all(j["conclusion"] == "success" for j in jobs), "main job verdict")
            artifacts = json.loads(api("actions/runs/" + str(row["run_id"]) + "/artifacts"))["artifacts"]
            expected_name = "graphify-vault-handoff-" + str(row["run_id"]) + "-" + str(row["attempt"])
            require(len(artifacts) == 1 and artifacts[0]["name"] == expected_name and not artifacts[0]["expired"], "main artifact inventory")
            a = artifacts[0]
            require(a["digest"].startswith("sha256:") and 0 < a["size_in_bytes"] <= MAX_ZIP, "main artifact digest/size")
            pin = {"id": a["id"], "sha256": a["digest"].split(":",1)[1], "bytes": a["size_in_bytes"]}
            require(row.get("artifact", pin) == pin, "prior artifact pin mismatch")
            raw = api("actions/artifacts/" + str(pin["id"]) + "/zip")
            result = verify(row, pin, raw)
            encoded = base64.b64encode(raw).decode("ascii")
            chunks = [encoded[i:i+1800] for i in range(0,len(encoded),1800)]
            for i, chunk in enumerate(chunks):
                print(f"MAIN_ZIP_TRANSFER {name} {i} {len(chunks)} {chunk}", flush=True)
        print("MAIN_ZIP_VERIFIED " + row["version"] + " " + json.dumps(result, sort_keys=True, separators=(",",":")), flush=True)
    print("MAIN_EVIDENCE_PASS", len(INDEX["records"]), flush=True)

if __name__ == "__main__":
    main()
