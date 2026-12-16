#!/usr/bin/env python3
import argparse
import json
import subprocess
from pathlib import Path


def git(root: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", "-C", str(root), *args],
        check=True,
        text=True,
        capture_output=True,
    )
    return result.stdout.strip()


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit(f"workspace observation verification failed: {message}")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkout", required=True)
    parser.add_argument("--record", required=True)
    args = parser.parse_args()

    checkout = Path(args.checkout).resolve()
    record = json.loads(Path(args.record).read_text(encoding="utf-8"))
    require(git(checkout, "rev-parse", "HEAD") == record["observation_commit"], "observation commit mismatch")
    require(record.get("live_inventory") == "unverified", "saved observation must not be presented as live inventory")
    require(record.get("installed_source_revision") == "bb83501c4519a69084a02c4f88edb57e5949c197", "installed .1.7 source revision mismatch")
    require(record.get("counts", {}).get("unresolved") == 31, "unresolved workspace membership count mismatch")
    require(record.get("pending_operations") == 0, "saved observation has pending operations")

    blob_pins = {
        "manifest.json": "manifest_blob_sha1",
        "views/WORKSPACE.md": "workspace_markdown_blob_sha1",
        "views/workspace-index.json": "workspace_index_blob_sha1",
    }
    for relative, field in blob_pins.items():
        actual = git(checkout, "hash-object", relative)
        require(actual == record[field], f"{relative} blob mismatch")

    manifest = json.loads((checkout / "manifest.json").read_text(encoding="utf-8"))
    index = json.loads((checkout / "views/workspace-index.json").read_text(encoding="utf-8"))
    markdown = (checkout / "views/WORKSPACE.md").read_text(encoding="utf-8")

    require(manifest.get("repository") == record["repository"], "manifest repository mismatch")
    require(manifest.get("canonical_branch") == record["branch"], "canonical branch mismatch")
    require(manifest.get("default_branch") == "main", "default branch mismatch")
    require(manifest.get("source_revision") == record["installed_source_revision"], "installed source revision mismatch")

    require(index.get("repository") == record["repository"], "index repository mismatch")
    require(index.get("workspace_id") == manifest.get("workspace_id"), "index workspace identity mismatch")
    require(index.get("installed_source_revision") == record["installed_source_revision"], "index source revision mismatch")
    require(index.get("source_head") == record["projection_input_head"], "projection input head mismatch")
    require(index.get("generated_at") == record["generated_at"], "generated timestamp mismatch")
    require(index.get("last_observed_at") == record["last_observed_at"], "last-observed timestamp mismatch")
    require(index.get("coverage") == record["coverage"], "coverage mismatch")
    require(index.get("freshness") == record["freshness"], "freshness mismatch")
    require(index.get("counts") == {
        "not_participating": record["counts"]["not_participating"],
        "participating": record["counts"]["participating"],
        "unresolved": record["counts"]["unresolved"],
    }, "membership counts mismatch")
    investigation = index.get("investigation", {})
    require(investigation.get("history_count") == record["counts"]["history_events"], "history count mismatch")
    require(investigation.get("request_count") == record["counts"]["operation_requests"], "request count mismatch")
    require(investigation.get("receipt_count") == record["counts"]["operation_receipts"], "receipt count mismatch")
    configuration = index.get("observation_configuration", {})
    require(configuration.get("mode") == record["observation_mode"], "observation mode mismatch")
    require(configuration.get("host_schedule_activation") == record["host_schedule_activation"], "schedule activation mismatch")
    require(investigation.get("pending") == [], "unexpected pending operations")

    paths = git(checkout, "ls-tree", "-r", "--name-only", "HEAD").splitlines()
    actual_counts = {
        "branch_records": sum(p.startswith("branches/records/") and p.endswith(".json") and p.count("/") == 2 for p in paths),
        "history_events": sum(p.startswith("history/events/") and p.endswith(".json") and p.count("/") == 2 for p in paths),
        "operation_requests": sum(p.startswith("operations/requests/") and p.endswith(".json") and p.count("/") == 2 for p in paths),
        "operation_receipts": sum(p.startswith("operations/receipts/") and p.endswith(".json") and p.count("/") == 2 for p in paths),
    }
    for key, value in actual_counts.items():
        require(value == record["counts"][key], f"{key} count mismatch")

    require("Live inventory: unverified by saved view" in markdown, "live inventory qualification missing")
    require("Recorded acceptance references are not independently authenticated" in markdown, "acceptance authentication limitation missing")
    require("Integration is not release" in markdown, "integration/release distinction missing")
    require("Relationships are recorded claims, not an exhaustive dependency scan" in markdown, "relationship limitation missing")
    require(not git(checkout, "status", "--porcelain"), "checkout was modified during verification")

    print(json.dumps({
        "result": "pinned_workspace_observation_verified",
        "repository": record["repository"],
        "branch": record["branch"],
        "observation_commit": record["observation_commit"],
        "installed_source_revision": record["installed_source_revision"],
        "projection_input_head": record["projection_input_head"],
        "coverage": record["coverage"],
        "freshness_at_generation": record["freshness"],
        "live_inventory": record["live_inventory"],
        "counts": record["counts"],
        "read_only": True
    }, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
