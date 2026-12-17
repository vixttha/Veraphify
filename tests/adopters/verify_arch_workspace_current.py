#!/usr/bin/env python3
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path


COMMIT = re.compile(r"^[a-f0-9]{40}$")
OBSERVATION_PATH = re.compile(r"^observations/runs/[A-Za-z0-9_.-]+\.json$")


def git(root: Path, *args: str) -> bytes:
    return subprocess.run(
        ["git", "-C", str(root), *args],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    ).stdout


def commit_file(root: Path, commit: str, path: str) -> bytes:
    if not COMMIT.fullmatch(commit):
        raise SystemExit("workspace verification failed: invalid commit pin")
    return git(root, "show", f"{commit}:{path}")


def blob_id(root: Path, commit: str, path: str) -> str:
    return git(root, "rev-parse", f"{commit}:{path}").decode("ascii").strip()


def is_ancestor(root: Path, ancestor: str, descendant: str) -> bool:
    return subprocess.run(
        ["git", "-C", str(root), "merge-base", "--is-ancestor", ancestor, descendant],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    ).returncode == 0


def parse_json(raw: bytes, label: str) -> dict:
    value = json.loads(raw.decode("utf-8"))
    if not isinstance(value, dict):
        raise SystemExit(f"workspace verification failed: {label} is not a JSON object")
    return value


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("workspace verification failed: " + message)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkout", required=True)
    parser.add_argument("--branch-head", required=True)
    parser.add_argument("--branch", required=True)
    parser.add_argument("--main-head", required=True)
    parser.add_argument("--development-branch", required=True)
    parser.add_argument("--development-head", required=True)
    parser.add_argument("--historical-observation", required=True)
    parser.add_argument("--historical-source", required=True)
    parser.add_argument("--historical-version", required=True)
    parser.add_argument("--historical-unresolved", required=True, type=int)
    parser.add_argument("--expected-version", required=True)
    parser.add_argument("--packet-root", required=True)
    parser.add_argument("--report", required=True)
    args = parser.parse_args()

    root = Path(args.checkout).resolve()
    branch_head = args.branch_head
    if not all(COMMIT.fullmatch(value) for value in (
        branch_head, args.main_head, args.development_head, args.historical_observation, args.historical_source
    )):
        raise SystemExit("workspace verification failed: malformed commit pin")
    if not is_ancestor(root, args.historical_observation, branch_head):
        raise SystemExit("workspace verification failed: pinned historical observation is not in current branch history")

    manifest_bytes = commit_file(root, branch_head, "manifest.json")
    index_bytes = commit_file(root, branch_head, "views/workspace-index.json")
    markdown_bytes = commit_file(root, branch_head, "views/WORKSPACE.md")
    manifest = parse_json(manifest_bytes, "manifest.json")
    index = parse_json(index_bytes, "workspace-index.json")
    markdown = markdown_bytes.decode("utf-8")
    observation_path = index.get("observation_path")
    if not isinstance(observation_path, str) or not OBSERVATION_PATH.fullmatch(observation_path):
        raise SystemExit("workspace verification failed: unsafe current observation path")
    observation_bytes = commit_file(root, branch_head, observation_path)
    observation = parse_json(observation_bytes, "current observation")
    source = manifest.get("source_revision")
    if not isinstance(source, str) or not COMMIT.fullmatch(source):
        raise SystemExit("workspace verification failed: invalid installed source revision")
    version = commit_file(root, source, "VERSION").decode("utf-8").strip()

    require(git(root, "rev-parse", branch_head).decode("ascii").strip() == branch_head, "current branch head is not available")
    require(manifest.get("repository") == "vixttha/A.R.C.H-Active-Retired-Continuous-History", "manifest repository mismatch")
    require(manifest.get("canonical_branch") == args.branch, "manifest canonical branch mismatch")
    require(manifest.get("default_branch") == "main", "manifest default branch mismatch")
    require(manifest.get("workspace_id") == index.get("workspace_id"), "workspace ID mismatch")
    require(index.get("repository") == manifest.get("repository"), "index repository mismatch")
    require(index.get("installed_source_revision") == source, "index installed source mismatch")
    require(version == args.expected_version, "current workspace package version changed from the approved observation target")
    require(is_ancestor(root, source, args.main_head), "current workspace source is not in the observed main history")
    require(observation.get("id") == index.get("observation_id"), "observation ID mismatch")
    require(observation.get("coverage") == index.get("coverage") == "complete", "observation coverage mismatch")
    require(index.get("freshness") == "fresh", "current workspace observation is not fresh")
    require(observation.get("recorded_at") == index.get("last_observed_at"), "observation timestamp mismatch")
    refs = observation.get("provenance", {}).get("refs", {})
    require(refs.get("main") == args.main_head, "observation did not record the observed main head")
    require(refs.get(args.development_branch) == args.development_head, "observation did not record the observed development head")
    require(observation.get("provenance", {}).get("scope") == "visible_repository_heads", "observation scope mismatch")
    require(observation.get("provenance", {}).get("permission_scope") == "authorized_visible", "observation permission scope mismatch")
    counts = index.get("counts", {})
    require(all(isinstance(counts.get(key), int) and counts[key] >= 0 for key in ("participating", "unresolved", "not_participating")), "invalid membership counts")
    investigation = index.get("investigation", {})
    require(isinstance(investigation.get("pending"), list) and not investigation["pending"], "current workspace has pending operations")
    require(all(isinstance(investigation.get(key), int) and investigation[key] >= 0
                for key in ("history_count", "request_count", "receipt_count")), "invalid investigation counts")
    configuration = index.get("observation_configuration", {})
    require(configuration.get("mode") == "manual", "current workspace observation mode is not manual")
    require(configuration.get("host_schedule_activation") == "unverified", "host schedule activation must remain unverified")
    require("Live inventory: unverified by saved view" in markdown, "current workspace live-inventory limitation is missing")

    packet = Path(args.packet_root)
    report_path = Path(args.report)
    files = {
        "manifest": ("workspace-current/manifest.json", manifest_bytes),
        "index": ("workspace-current/views/workspace-index.json", index_bytes),
        "workspace_markdown": ("workspace-current/views/WORKSPACE.md", markdown_bytes),
        "observation": ("workspace-current/" + observation_path, observation_bytes),
    }
    file_records = {}
    for name, (relative_path, raw) in files.items():
        destination = packet / relative_path.removeprefix("workspace-current/")
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(raw)
        file_records[name] = {
            "path": relative_path,
            "git_blob": blob_id(root, branch_head, {
                "manifest": "manifest.json",
                "index": "views/workspace-index.json",
                "workspace_markdown": "views/WORKSPACE.md",
                "observation": observation_path,
            }[name]),
            "sha256": hashlib.sha256(raw).hexdigest(),
            "size_bytes": len(raw),
        }

    report = {
        "schema": "veraphify-arch-current-workspace-state/v1",
        "repository": manifest["repository"],
        "branch": args.branch,
        "branch_head": branch_head,
        "workspace_id": manifest["workspace_id"],
        "product": {
            "source_commit": source,
            "version": version,
            "is_main_head": source == args.main_head,
            "is_ancestor_of_main": True,
        },
        "index": {
            "installed_source_revision": index["installed_source_revision"],
            "observation_id": index["observation_id"],
            "observation_path": observation_path,
            "last_observed_at": index["last_observed_at"],
            "coverage": index["coverage"],
            "freshness": index["freshness"],
            "counts": counts,
            "history_count": investigation.get("history_count"),
            "request_count": investigation.get("request_count"),
            "receipt_count": investigation.get("receipt_count"),
        },
        "observation": {
            "id": observation["id"],
            "recorded_at": observation["recorded_at"],
            "coverage": observation["coverage"],
            "expected_head": observation.get("expected_head"),
            "refs_main": refs["main"],
            "refs_development": refs[args.development_branch],
        },
        "authority_boundary": {
            "live_inventory": "unverified",
            "observation_mode": configuration["mode"],
            "host_schedule_activation": configuration["host_schedule_activation"],
            "pending_operations": len(investigation["pending"]),
            "membership_classification": "recorded_counts_only_no_inference",
        },
        "historical_observation": {
            "commit": args.historical_observation,
            "source_commit": args.historical_source,
            "version": args.historical_version,
            "unresolved_memberships": args.historical_unresolved,
            "is_ancestor_of_current_workspace_branch_head": True,
        },
        "observed_heads": {
            "main": args.main_head,
            "development": args.development_head,
            "workspace": branch_head,
        },
        "files": file_records,
    }
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
