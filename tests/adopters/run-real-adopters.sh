#!/usr/bin/env bash
set -euo pipefail

ROOT="${VERAPHIFY_PRODUCT_ROOT:?VERAPHIFY_PRODUCT_ROOT is required}"
CLI="$ROOT/veraphifiy.mjs"
TARGETS="$ROOT/tests/fixtures/adopters/targets.json"
KIT="$GITHUB_WORKSPACE/_archive/versions/v0.0.8"
WORK="$RUNNER_TEMP/veraphify-real-adopters"
HANDOFF="$RUNNER_TEMP/adopter-handoff"

rm -rf "$WORK" "$HANDOFF"
mkdir -p "$WORK" "$HANDOFF/archive" "$HANDOFF/reports" "$HANDOFF/evidence" "$HANDOFF/manifests" "$HANDOFF/metadata"
trap 'rm -rf "$WORK"' EXIT

PROV_REPO=$(jq -r '.provenistem.repository' "$TARGETS")
PROV_VERSION=$(jq -r '.provenistem.version' "$TARGETS")
PROV_SHA=$(jq -r '.provenistem.source_commit' "$TARGETS")
PROV_TAG=$(jq -r '.provenistem.release_tag' "$TARGETS")
PROV_FULL_URL=$(jq -r '.provenistem.full_asset.url' "$TARGETS")
PROV_FULL_SHA=$(jq -r '.provenistem.full_asset.sha256' "$TARGETS")
PROV_FULL_SIZE=$(jq -r '.provenistem.full_asset.size' "$TARGETS")
PROV_FULL_NAME=$(jq -r '.provenistem.full_asset.name' "$TARGETS")
PROV_BASIC_SHA=$(jq -r '.provenistem.basic_asset.sha256' "$TARGETS")
PROV_BASIC_NAME=$(jq -r '.provenistem.basic_asset.name' "$TARGETS")
PROV_TOOLS_SHA=$(jq -r '.provenistem.tools_asset.sha256' "$TARGETS")
PROV_TOOLS_NAME=$(jq -r '.provenistem.tools_asset.name' "$TARGETS")
PROV_MANIFEST_BLOB=$(jq -r '.provenistem.distribution_manifest_git_blob' "$TARGETS")
PROV_SUMS_URL=$(jq -r '.provenistem.sha256sums_asset.url' "$TARGETS")
PROV_SUMS_SHA=$(jq -r '.provenistem.sha256sums_asset.sha256' "$TARGETS")
PROV_RECEIPT_URL=$(jq -r '.provenistem.preparation_receipt_asset.url' "$TARGETS")
PROV_RECEIPT_SHA=$(jq -r '.provenistem.preparation_receipt_asset.sha256' "$TARGETS")
PROV_MANIFEST_SHA=$(jq -r '.provenistem.distribution_manifest_sha256' "$TARGETS")
test "$(jq -r '.schema' "$TARGETS")" = "veraphify-adopter-targets/v2"
ARCH_REPO=$(jq -r '.arch.repository' "$TARGETS")
ARCH17_VERSION=$(jq -r '.arch.integrated.version' "$TARGETS")
ARCH17_BRANCH=$(jq -r '.arch.integrated.source_branch' "$TARGETS")
ARCH17_SHA=$(jq -r '.arch.integrated.source_commit' "$TARGETS")
ARCH18_VERSION=$(jq -r '.arch.development.version' "$TARGETS")
ARCH18_BRANCH=$(jq -r '.arch.development.branch' "$TARGETS")
ARCH18_SHA=$(jq -r '.arch.development.source_commit' "$TARGETS")
ARCH18_STATUS=$(jq -r '.arch.development.status' "$TARGETS")
ARCH_MAIN_BRANCH=$(jq -r '.arch.main_candidate.branch' "$TARGETS")
ARCH_MAIN_VERSION_EXPECTED=$(jq -r '.arch.main_candidate.version' "$TARGETS")
ARCH_MAIN_STATUS=$(jq -r '.arch.main_candidate.status' "$TARGETS")
ARCH_WS_BRANCH=$(jq -r '.arch.workspace_observation.branch' "$TARGETS")
ARCH_WS_SHA=$(jq -r '.arch.workspace_observation.observation_commit' "$TARGETS")
GRAPHIFY_SHA=$(jq -r '.graphify.commit' "$TARGETS")
test "$ARCH18_STATUS" = "unreleased_candidate"
test "$ARCH_MAIN_STATUS" = "unreleased_candidate"

test "$(git -C "$ROOT" rev-parse HEAD)" = "$VERAPHIFY_PRODUCT_SHA"
node_version=$(node "$CLI" --version)
case "$node_version" in *"${VERAPHIFY_EXPECTED_VERSION#v}"*) ;; *) echo "Unexpected Veraphify version: $node_version" >&2; exit 1 ;; esac
test "$(git -C "$GITHUB_WORKSPACE/_archive" rev-parse HEAD)" = "$GRAPHIFY_SHA"
test -f "$KIT/evidence_map.py"
test -f "$KIT/requirements.txt"

PY="$(command -v python)"
"$PY" --version | grep -Eq '^Python 3\.12\.'
"$PY" -m pip check

clone_at_commit() {
  local repository="$1"
  local source_sha="$2"
  local destination="$3"
  local local_branch="$4"
  git clone --quiet --no-checkout "https://github.com/$repository.git" "$destination"
  if ! git -C "$destination" cat-file -e "$source_sha^{commit}" 2>/dev/null; then
    git -C "$destination" fetch --quiet --no-tags origin "$source_sha"
  fi
  git -C "$destination" checkout --quiet -B "$local_branch" "$source_sha"
  git -C "$destination" config user.name "Veraphify Adopter Qualification"
  git -C "$destination" config user.email "veraphify-adopter@example.invalid"
  test "$(git -C "$destination" rev-parse HEAD)" = "$source_sha"
  test -z "$(git -C "$destination" status --porcelain)"
}

clone_at_commit "$PROV_REPO" "$PROV_SHA" "$WORK/provenistem" "release/v0.0.2.32"
git -C "$WORK/provenistem" fetch --quiet --no-tags origin "refs/tags/$PROV_TAG:refs/tags/$PROV_TAG"
test "$(git -C "$WORK/provenistem" rev-parse "refs/tags/$PROV_TAG^{commit}")" = "$PROV_SHA"
test "$(git -C "$WORK/provenistem" rev-parse "$PROV_SHA:packages/provenistem/DISTRIBUTION-MANIFEST.json")" = "$PROV_MANIFEST_BLOB"
PROV_PACKAGE_TREE=$(git -C "$WORK/provenistem" rev-parse "$PROV_SHA:packages/provenistem")

clone_at_commit "$ARCH_REPO" "$ARCH17_SHA" "$WORK/arch17" "$ARCH17_BRANCH"
clone_at_commit "$ARCH_REPO" "$ARCH18_SHA" "$WORK/arch18" "development/v0.0.1.8"
clone_at_commit "$ARCH_REPO" "$ARCH_WS_SHA" "$WORK/arch-workspace" "A.R.C.H"
git -C "$WORK/arch18" fetch --quiet --no-tags origin \
  "refs/heads/$ARCH_MAIN_BRANCH:refs/remotes/origin/$ARCH_MAIN_BRANCH" \
  "refs/heads/$ARCH17_BRANCH:refs/remotes/origin/$ARCH17_BRANCH" \
  "refs/heads/$ARCH18_BRANCH:refs/remotes/origin/$ARCH18_BRANCH"
git -C "$WORK/arch-workspace" fetch --quiet --no-tags origin \
  "refs/heads/$ARCH_WS_BRANCH:refs/remotes/origin/$ARCH_WS_BRANCH"
ARCH_MAIN_HEAD=$(git -C "$WORK/arch18" rev-parse "refs/remotes/origin/$ARCH_MAIN_BRANCH")
ARCH17_BRANCH_HEAD=$(git -C "$WORK/arch18" rev-parse "refs/remotes/origin/$ARCH17_BRANCH")
ARCH18_BRANCH_HEAD=$(git -C "$WORK/arch18" rev-parse "refs/remotes/origin/$ARCH18_BRANCH")
ARCH18_BRANCH_VERSION=$(git -C "$WORK/arch18" show "$ARCH18_BRANCH_HEAD:VERSION" | tr -d '\r\n')
ARCH_WS_BRANCH_HEAD=$(git -C "$WORK/arch-workspace" rev-parse "refs/remotes/origin/$ARCH_WS_BRANCH")
test "$ARCH17_BRANCH_HEAD" = "$ARCH17_SHA"
git -C "$WORK/arch-workspace" merge-base --is-ancestor "$ARCH_WS_SHA" "$ARCH_WS_BRANCH_HEAD"
test "$ARCH18_SHA" != "$ARCH18_BRANCH_HEAD"
test "$ARCH18_BRANCH_VERSION" = "$ARCH18_VERSION"
git -C "$WORK/arch18" merge-base --is-ancestor "$ARCH17_SHA" "$ARCH_MAIN_HEAD"
git -C "$WORK/arch18" merge-base --is-ancestor "$ARCH18_SHA" "$ARCH18_BRANCH_HEAD"
git -C "$WORK/arch18" merge-base --is-ancestor "$ARCH18_SHA" "$ARCH_MAIN_HEAD"
ARCH_MAIN_VERSION=$(git -C "$WORK/arch18" show "$ARCH_MAIN_HEAD:VERSION" | tr -d '\r\n')
test "$ARCH_MAIN_VERSION" = "$ARCH_MAIN_VERSION_EXPECTED"
ARCH_MAIN_README=$(git -C "$WORK/arch18" show "$ARCH_MAIN_HEAD:README.md")
printf '%s\n' "$ARCH_MAIN_README" | grep -Fq "v0.0.1.8 Product Consolidation candidate (unreleased)."
printf '%s\n' "$ARCH_MAIN_README" | grep -Fq "v0.0.1.7 is integrated, installed and operationally closed."
"$PY" "$ROOT/tests/adopters/verify_arch_workspace_current.py" \
  --checkout "$WORK/arch-workspace" \
  --branch-head "$ARCH_WS_BRANCH_HEAD" \
  --branch "$ARCH_WS_BRANCH" \
  --main-head "$ARCH_MAIN_HEAD" \
  --development-branch "$ARCH18_BRANCH" \
  --development-head "$ARCH18_BRANCH_HEAD" \
  --historical-observation "$ARCH_WS_SHA" \
  --historical-source "$ARCH17_SHA" \
  --historical-version "$ARCH17_VERSION" \
  --historical-unresolved "$(jq -r '.arch.workspace_observation.counts.unresolved' "$TARGETS")" \
  --expected-version "$ARCH18_VERSION" \
  --packet-root "$HANDOFF/workspace-current" \
  --report "$HANDOFF/reports/arch-current-workspace-state.json" \
  > "$HANDOFF/reports/arch-current-workspace-verification.json"
"$PY" - "$HANDOFF/reports/arch-development-branch-observation.json" "$ARCH_REPO" "$ARCH17_BRANCH" "$ARCH17_SHA" "$ARCH17_BRANCH_HEAD" "$ARCH18_BRANCH" "$ARCH18_BRANCH_HEAD" "$ARCH18_BRANCH_VERSION" "$ARCH18_SHA" "$ARCH_MAIN_BRANCH" "$ARCH_MAIN_HEAD" "$ARCH_MAIN_VERSION" "$ARCH_WS_BRANCH" "$ARCH_WS_BRANCH_HEAD" "$ARCH_WS_SHA" "$ARCH17_VERSION" "$HANDOFF/reports/arch-current-workspace-state.json" <<'PY'
import json, sys
(path, repository, integrated_branch, integrated_source, integrated_branch_head,
 development_branch, development_head, development_version, pinned_snapshot, main_branch, main_head,
 main_version, workspace_branch, workspace_branch_head, historical_observation_commit, historical_version, current_workspace_path) = sys.argv[1:]
current_workspace = json.load(open(current_workspace_path, encoding="utf-8"))
report = {
    "schema": "veraphify-arch-branch-observation/v3",
    "repository": repository,
    "integrated_source_branch": integrated_branch,
    "integrated_source_commit": integrated_source,
    "integrated_source_branch_head": integrated_branch_head,
    "integrated_source_is_ancestor_of_main": True,
    "development_branch": development_branch,
    "observed_development_head": development_head,
    "development_branch_version": development_version,
    "pinned_snapshot_source": pinned_snapshot,
    "pinned_snapshot_source_is_ancestor_of_development_head": True,
    "pinned_snapshot_source_is_ancestor_of_main": True,
    "main_branch": main_branch,
    "observed_main_head": main_head,
    "main_version": main_version,
    "main_readme_marks_unreleased": True,
    "main_contains_integrated_source": True,
    "main_contains_pinned_snapshot_source": True,
    "workspace_branch": workspace_branch,
    "observed_workspace_branch_head": workspace_branch_head,
    "pinned_historical_workspace_observation_commit": historical_observation_commit,
    "pinned_historical_workspace_observation_is_ancestor_of_current_branch_head": True,
    "pinned_historical_workspace_observation_product_version": historical_version,
    "pinned_historical_workspace_observation_product_source": integrated_source,
    "current_workspace_product_version": current_workspace["product"]["version"],
    "current_workspace_product_source": current_workspace["product"]["source_commit"],
    "current_workspace_product_source_is_main_head": current_workspace["product"]["is_main_head"],
    "current_workspace_state": {
        "branch_head": current_workspace["branch_head"],
        "product": current_workspace["product"],
        "index": current_workspace["index"],
        "observation": current_workspace["observation"],
        "authority_boundary": current_workspace["authority_boundary"]
    },
    "current_workspace_observation_id": current_workspace["observation"]["id"],
    "current_workspace_counts": current_workspace["index"]["counts"],
    "current_workspace_live_inventory": current_workspace["authority_boundary"]["live_inventory"],
    "current_workspace_observation_mode": current_workspace["authority_boundary"]["observation_mode"],
    "current_workspace_host_schedule_activation": current_workspace["authority_boundary"]["host_schedule_activation"],
    "current_workspace_pending_operations": current_workspace["authority_boundary"]["pending_operations"],
    "snapshot_uses_exact_pinned_source_not_branch_head": pinned_snapshot != development_head
}
assert report["integrated_source_branch_head"] == report["integrated_source_commit"]
assert report["pinned_historical_workspace_observation_is_ancestor_of_current_branch_head"]
assert report["current_workspace_product_version"] == development_version
assert report["current_workspace_product_source"] == main_head
assert report["current_workspace_product_source_is_main_head"]
assert report["current_workspace_live_inventory"] == "unverified"
assert report["current_workspace_observation_mode"] == "manual"
assert report["current_workspace_host_schedule_activation"] == "unverified"
assert report["current_workspace_pending_operations"] == 0
assert report["snapshot_uses_exact_pinned_source_not_branch_head"]
open(path, "w", encoding="utf-8").write(json.dumps(report, indent=2, sort_keys=True) + "\n")
PY
(
  cd "$WORK/arch17"
  "$PY" -B -m unittest discover -s tests -v
) 2>&1 | tee "$HANDOFF/reports/arch-v0.0.1.7-tests.log"
(
  cd "$WORK/arch18"
  "$PY" -B -m unittest discover -s tests -v
) 2>&1 | tee "$HANDOFF/reports/arch-v0.0.1.8-tests.log"

WORKSPACE_RECORD="$ROOT/docs/evidence/v0.0.9.7/adopters/arch-workspace-observation.json"
cp "$WORKSPACE_RECORD" "$HANDOFF/reports/arch-workspace-observation.json"
"$PY" "$ROOT/tests/adopters/verify_arch_workspace_observation.py" \
  --checkout "$WORK/arch-workspace" \
  --record "$WORKSPACE_RECORD" \
  > "$HANDOFF/reports/arch-workspace-observation-verification.json"

mkdir -p "$WORK/release-assets" "$WORK/provenistem-full"
FULL_ZIP="$WORK/release-assets/provenistem-v0.0.2.32-full.zip"
SHA256SUMS="$WORK/release-assets/SHA256SUMS"
RECEIPT="$WORK/release-assets/PREPARATION-RECEIPT.json"
curl --fail --location --silent --show-error --retry 2 "$PROV_FULL_URL" -o "$FULL_ZIP"
curl --fail --location --silent --show-error --retry 2 "$PROV_SUMS_URL" -o "$SHA256SUMS"
curl --fail --location --silent --show-error --retry 2 "$PROV_RECEIPT_URL" -o "$RECEIPT"
printf '%s  %s\n' "$PROV_FULL_SHA" "$FULL_ZIP" | sha256sum --check --status
printf '%s  %s\n' "$PROV_SUMS_SHA" "$SHA256SUMS" | sha256sum --check --status
printf '%s  %s\n' "$PROV_RECEIPT_SHA" "$RECEIPT" | sha256sum --check --status
test "$(wc -c < "$FULL_ZIP" | tr -d ' ')" = "$PROV_FULL_SIZE"

"$PY" - "$SHA256SUMS" "$PROV_BASIC_NAME" "$PROV_BASIC_SHA" "$PROV_TOOLS_NAME" "$PROV_TOOLS_SHA" "$PROV_FULL_SHA" <<'PY'
import re, sys
path, basic_name, basic_sha, tools_name, tools_sha, full_sha = sys.argv[1:]
entries = {}
for raw in open(path, encoding="utf-8"):
    parts = raw.strip().split(maxsplit=1)
    if len(parts) != 2:
        continue
    name = parts[1].lstrip("*").split("/")[-1]
    assert re.fullmatch(r"[0-9a-f]{64}", parts[0]), "invalid SHA256SUMS digest"
    assert name not in entries, "duplicate SHA256SUMS member"
    entries[name] = parts[0]
expected = {basic_name: basic_sha, tools_name: tools_sha, "provenistem-v0.0.2.32-full.zip": full_sha}
assert entries == expected, "SHA256SUMS inventory or digest mismatch"
PY

"$PY" - "$FULL_ZIP" "$WORK/provenistem/packages/provenistem/DISTRIBUTION-MANIFEST.json" "$PROV_MANIFEST_SHA" <<'PY'
import hashlib, json, sys, zipfile
archive_path, manifest_path, expected_manifest_sha = sys.argv[1:]
raw = open(manifest_path, "rb").read()
assert hashlib.sha256(raw).hexdigest() == expected_manifest_sha, "source manifest SHA-256 mismatch"
manifest = json.loads(raw)
expected = sorted(["DISTRIBUTION-MANIFEST.json"] + [row["path"] for row in manifest["files"]])
with zipfile.ZipFile(archive_path) as archive:
    assert archive.namelist() == expected, "Full ZIP members differ from exact manifest inventory"
    assert len(expected) == 35, "Full ZIP file count differs from pinned profile"
    assert archive.testzip() is None, "Full ZIP CRC failure"
    assert archive.read("DISTRIBUTION-MANIFEST.json") == raw, "Full ZIP manifest differs from pinned source"
    for row in manifest["files"]:
        data = archive.read(row["path"])
        assert len(data) == row["size_bytes"], "payload size mismatch: " + row["path"]
        assert hashlib.sha256(data).hexdigest() == row["sha256"], "payload digest mismatch: " + row["path"]
PY

"$PY" - "$RECEIPT" "$PROV_VERSION" "$PROV_SHA" "$PROV_PACKAGE_TREE" "$PROV_MANIFEST_SHA" "$PROV_BASIC_NAME" "$PROV_BASIC_SHA" "$PROV_TOOLS_NAME" "$PROV_TOOLS_SHA" "$PROV_FULL_SHA" <<'PY'
import json, sys
(path, version, source, package_tree, manifest_sha, basic_name, basic_sha, tools_name, tools_sha, full_sha) = sys.argv[1:]
receipt = json.load(open(path, encoding="utf-8"))
expected_archives = {basic_name: basic_sha, tools_name: tools_sha, "provenistem-v0.0.2.32-full.zip": full_sha}
assert receipt["version"] == version, "preparation receipt version mismatch"
assert receipt["source_commit"] == source, "preparation receipt source mismatch"
assert receipt["package_tree"] == package_tree, "preparation receipt package tree mismatch"
assert receipt["manifest_sha256"] == manifest_sha, "preparation receipt manifest mismatch"
assert receipt["archives"] == expected_archives, "preparation receipt archive digests mismatch"
assert receipt["distribution_authority"] == "NOT_ASSERTED", "preparation receipt authority semantics changed"
PY

unzip -q "$FULL_ZIP" -d "$WORK/provenistem-full"
FULL_ROOT=$(find "$WORK/provenistem-full" -maxdepth 3 -type f -name DISTRIBUTION-MANIFEST.json -print -quit | xargs -r dirname)
test -n "$FULL_ROOT"
test -f "$FULL_ROOT/tools/adopter.py"
test -f "$FULL_ROOT/tests/test_adopter_profiles.py"
actual_manifest_sha=$(sha256sum "$FULL_ROOT/DISTRIBUTION-MANIFEST.json" | awk '{print $1}')
test "$actual_manifest_sha" = "$PROV_MANIFEST_SHA"
mkdir -p "$HANDOFF/source-assets"
cp "$FULL_ZIP" "$HANDOFF/source-assets/$PROV_FULL_NAME"
cp "$SHA256SUMS" "$HANDOFF/source-assets/SHA256SUMS"
cp "$RECEIPT" "$HANDOFF/source-assets/PREPARATION-RECEIPT.json"
cp "$FULL_ROOT/DISTRIBUTION-MANIFEST.json" "$HANDOFF/source-assets/DISTRIBUTION-MANIFEST.json"

for relative in README.md DISTRIBUTION-MANIFEST.json PROVENISTEM-LICENSE.md PROVENISTEM-NOTICE.md docs/ADOPTION.md tools/adopter.py tests/test_adopter_profiles.py; do
  cmp "$FULL_ROOT/$relative" "$WORK/provenistem/packages/provenistem/$relative"
done

"$PY" -B "$FULL_ROOT/tools/adopter.py" "$WORK/provenistem-empty-target" \
  --source "$FULL_ROOT" --profile full --expect-manifest-sha256 "$PROV_MANIFEST_SHA" \
  > "$HANDOFF/reports/provenistem-adoption-plan.json"
test ! -e "$WORK/provenistem-empty-target"
"$PY" - "$HANDOFF/reports/provenistem-adoption-plan.json" "$PROV_MANIFEST_SHA" <<'PY'
import json, sys
plan = json.load(open(sys.argv[1], encoding="utf-8"))
assert plan["status"] == "NEW_DESTINATION"
assert plan["writes"] is False
assert len(plan["entries"]) == 35
assert all(item["action"] == "ADD" for item in plan["entries"])
PY
(
  cd "$FULL_ROOT"
  "$PY" -B -m unittest discover -s tests -v
) 2>&1 | tee "$HANDOFF/reports/provenistem-full-package-tests.log"

"$PY" - "$HANDOFF/reports/provenistem-release-verification.json" "$PROV_REPO" "$PROV_VERSION" "$PROV_SHA" "$PROV_PACKAGE_TREE" "$PROV_FULL_SHA" "$PROV_FULL_SIZE" "$PROV_SUMS_SHA" "$PROV_RECEIPT_SHA" "$PROV_MANIFEST_SHA" "$PROV_MANIFEST_BLOB" "$PROV_BASIC_SHA" "$PROV_TOOLS_SHA" "$PROV_FULL_NAME" <<'PY'
import json, sys
(path, repository, version, source, package_tree, full_sha, size, sums_sha, receipt_sha,
 manifest_sha, manifest_blob, basic_sha, tools_sha, full_name) = sys.argv[1:]
data = {
  "repository": repository, "version": version, "source_commit": source, "release_tag": version,
  "package_tree": package_tree, "profile": "full",
  "full_asset_name": full_name, "full_asset_file": "source-assets/" + full_name,
  "full_asset_sha256": full_sha, "full_asset_bytes": int(size),
  "basic_asset_sha256": basic_sha, "tools_asset_sha256": tools_sha,
  "sha256sums_asset_file": "source-assets/SHA256SUMS", "sha256sums_asset_sha256": sums_sha,
  "preparation_receipt_asset_file": "source-assets/PREPARATION-RECEIPT.json",
  "preparation_receipt_asset_sha256": receipt_sha,
  "distribution_manifest_file": "source-assets/DISTRIBUTION-MANIFEST.json",
  "distribution_manifest_sha256": manifest_sha, "distribution_manifest_git_blob": manifest_blob,
  "manifest_file_count": 34, "full_package_file_count": 35,
  "adoption_plan": "NEW_DESTINATION", "adoption_plan_writes": False,
  "adoption_plan_entries": 35, "package_tests": "passed"
}
open(path, "w", encoding="utf-8").write(json.dumps(data, indent=2, sort_keys=True) + "\n")
PY

cp "$ROOT/tests/fixtures/adopters/"*.json "$HANDOFF/manifests/"

run_graphify() {
  local name="$1"
  local checkout="$2"
  local source="$3"
  local manifest="$4"
  local evidence="$HANDOFF/evidence/$name"
  test "$(git -C "$checkout" rev-parse HEAD)" = "$source"
  test -z "$(git -C "$checkout" status --porcelain)"
  mkdir -p "$evidence"
  node "$CLI" preflight --checkout "$checkout" --source "$source" --manifest "$manifest" \
    > "$HANDOFF/reports/preflight-$name.json"
  (
    cd "$checkout"
    GRAPHIFY_QUERY_LOG_DISABLE=1 PYTHONHASHSEED=0 "$PY" "$KIT/evidence_map.py" "$manifest" "$evidence"
  )
  test -s "$evidence/graph.json"
  test -s "$evidence/receipt.json"
}

run_graphify "provenistem" "$WORK/provenistem" "$PROV_SHA" "$ROOT/tests/fixtures/adopters/provenistem-v0.0.2.32.json"
run_graphify "arch-v0.0.1.7" "$WORK/arch17" "$ARCH17_SHA" "$ROOT/tests/fixtures/adopters/arch-v0.0.1.7.json"
run_graphify "arch-v0.0.1.8" "$WORK/arch18" "$ARCH18_SHA" "$ROOT/tests/fixtures/adopters/arch-v0.0.1.8.json"

node "$CLI" import --archive "$HANDOFF/archive" --project "$PROV_REPO" --version "$PROV_VERSION" \
  --source "$PROV_SHA" --checkout "$WORK/provenistem" --evidence "$HANDOFF/evidence/provenistem" \
  > "$WORK/import-provenistem.json"
PROV_ENTRY=$(cd "$ROOT" && node --input-type=module -e 'import { entryPath } from "./lib/archive.mjs"; console.log(entryPath(process.argv[1], process.argv[2], process.argv[3]))' "$HANDOFF/archive" "$PROV_REPO" "$PROV_VERSION")
PROV_ARCHIVE_AFTER_INITIAL=$(sha256sum "$PROV_ENTRY" | awk '{print $1}')

node "$CLI" import --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH17_VERSION" \
  --source "$ARCH17_SHA" --checkout "$WORK/arch17" --evidence "$HANDOFF/evidence/arch-v0.0.1.7" \
  > "$WORK/import-arch17.json"
test "$(sha256sum "$PROV_ENTRY" | awk '{print $1}')" = "$PROV_ARCHIVE_AFTER_INITIAL"
ARCH17_ENTRY=$(cd "$ROOT" && node --input-type=module -e 'import { entryPath } from "./lib/archive.mjs"; console.log(entryPath(process.argv[1], process.argv[2], process.argv[3]))' "$HANDOFF/archive" "$ARCH_REPO" "$ARCH17_VERSION")
PROV_ARCHIVE_AFTER_ARCH17=$(sha256sum "$PROV_ENTRY" | awk '{print $1}')
ARCH17_ARCHIVE_AFTER_INITIAL=$(sha256sum "$ARCH17_ENTRY" | awk '{print $1}')
test "$PROV_ARCHIVE_AFTER_INITIAL" = "$PROV_ARCHIVE_AFTER_ARCH17"

ARCH18_TREE=$(git -C "$WORK/arch18" rev-parse "$ARCH18_SHA^{tree}")
cat > "$HANDOFF/metadata/arch18-snapshot.json" <<EOF
{
  "producer": {
    "repository": "vixttha/Blender-Agent-Refinement-Toolkit",
    "commit": "$GRAPHIFY_SHA",
    "path": "versions/v0.0.8",
    "version": "0.9.109"
  },
  "capture": {
    "kind": "github_actions",
    "repository": "vixttha/Veraphify",
    "run_id": "$GITHUB_RUN_ID",
    "attempt": "$GITHUB_RUN_ATTEMPT",
    "artifact_id": null,
    "workflow_sha": "$GITHUB_WORKFLOW_SHA",
    "run_source": "$ARCH18_SHA"
  },
  "association": null
}
EOF
node "$CLI" snapshot import --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH18_VERSION" \
  --source "$ARCH18_SHA" --checkout "$WORK/arch18" --evidence "$HANDOFF/evidence/arch-v0.0.1.8" \
  --metadata "$HANDOFF/metadata/arch18-snapshot.json" --source-tree "$ARCH18_TREE" \
  > "$WORK/snapshot-arch18.json"

PROV_ARCHIVE_AFTER_ARCH18=$(sha256sum "$PROV_ENTRY" | awk '{print $1}')
ARCH17_ARCHIVE_AFTER_ARCH18=$(sha256sum "$ARCH17_ENTRY" | awk '{print $1}')
test "$PROV_ARCHIVE_AFTER_INITIAL" = "$PROV_ARCHIVE_AFTER_ARCH18"
test "$ARCH17_ARCHIVE_AFTER_INITIAL" = "$ARCH17_ARCHIVE_AFTER_ARCH18"
ARCH18_VERSION_ENTRY=$(cd "$ROOT" && node --input-type=module -e 'import { entryPath } from "./lib/archive.mjs"; console.log(entryPath(process.argv[1], process.argv[2], process.argv[3]))' "$HANDOFF/archive" "$ARCH_REPO" "$ARCH18_VERSION")
test ! -e "$ARCH18_VERSION_ENTRY"
"$PY" - "$HANDOFF/reports/archive-immutability.json" "$PROV_ARCHIVE_AFTER_INITIAL" "$PROV_ARCHIVE_AFTER_ARCH17" "$PROV_ARCHIVE_AFTER_ARCH18" "$ARCH17_ARCHIVE_AFTER_INITIAL" "$ARCH17_ARCHIVE_AFTER_ARCH18" <<'PY'
import json, sys
path, prov_initial, prov_after_17, prov_after_18, arch17_initial, arch17_after_18 = sys.argv[1:]
report = {
  "provenistem": {
    "after_initial_import": prov_initial,
    "after_arch_v0_0_1_7_import": prov_after_17,
    "after_arch_v0_0_1_8_snapshot": prov_after_18,
    "unchanged_after_arch_v0_0_1_7_import": prov_initial == prov_after_17,
    "unchanged_after_arch_v0_0_1_8_snapshot": prov_initial == prov_after_18
  },
  "arch_v0_0_1_7": {
    "after_initial_import": arch17_initial,
    "after_arch_v0_0_1_8_snapshot": arch17_after_18,
    "unchanged_after_arch_v0_0_1_8_snapshot": arch17_initial == arch17_after_18
  }
}
assert all(report["provenistem"][key] for key in ("unchanged_after_arch_v0_0_1_7_import", "unchanged_after_arch_v0_0_1_8_snapshot"))
assert report["arch_v0_0_1_7"]["unchanged_after_arch_v0_0_1_8_snapshot"]
open(path, "w", encoding="utf-8").write(json.dumps(report, indent=2, sort_keys=True) + "\n")
PY

"$PY" - "$HANDOFF/reports/reconstruction-boundaries.json" "$TARGETS" "$HANDOFF/reports/arch-development-branch-observation.json" "$GITHUB_REPOSITORY" "$GITHUB_RUN_ID" "$GITHUB_RUN_ATTEMPT" "$GITHUB_WORKFLOW_SHA" "$VERAPHIFY_PRODUCT_SHA" "$HANDOFF/reports/arch-current-workspace-state.json" <<'PY'
import json, sys
(path, targets_path, branch_path, repository, run_id, attempt, workflow_sha, product_sha, current_workspace_path) = sys.argv[1:]
targets = json.load(open(targets_path, encoding="utf-8"))
branch = json.load(open(branch_path, encoding="utf-8"))
current_workspace = json.load(open(current_workspace_path, encoding="utf-8"))
report = {
    "schema": "veraphify-reconstruction-boundaries/v2",
    "run": {"repository": repository, "run_id": run_id, "attempt": attempt, "workflow_sha": workflow_sha, "product_sha": product_sha},
    "source_pins": {
        "provenistem": {"repository": targets["provenistem"]["repository"], "version": targets["provenistem"]["version"], "source_commit": targets["provenistem"]["source_commit"]},
        "arch_v0_0_1_7": {"repository": targets["arch"]["repository"], "version": targets["arch"]["integrated"]["version"], "source_commit": targets["arch"]["integrated"]["source_commit"]},
        "arch_v0_0_1_8_snapshot": {"repository": targets["arch"]["repository"], "version": targets["arch"]["development"]["version"], "source_commit": targets["arch"]["development"]["source_commit"]},
        "arch_current_workspace": {"repository": targets["arch"]["repository"], "version": current_workspace["product"]["version"], "source_commit": current_workspace["product"]["source_commit"]},
        "graphify": targets["graphify"],
        "provenistem_release_assets": {
            "full": targets["provenistem"]["full_asset"], "sha256sums": targets["provenistem"]["sha256sums_asset"],
            "preparation_receipt": targets["provenistem"]["preparation_receipt_asset"],
            "distribution_manifest_sha256": targets["provenistem"]["distribution_manifest_sha256"]
        }
    },
    "observed_branch_heads": {
        "arch_main": branch["observed_main_head"],
        "arch_development": branch["observed_development_head"],
        "arch_workspace": branch["observed_workspace_branch_head"]
    },
    "workspace_observations": {
        "historical": {
            "commit": current_workspace["historical_observation"]["commit"],
            "source_commit": current_workspace["historical_observation"]["source_commit"],
            "version": current_workspace["historical_observation"]["version"],
            "unresolved_memberships": current_workspace["historical_observation"]["unresolved_memberships"]
        },
        "current": {
            "branch_head": current_workspace["branch_head"],
            "product_source": current_workspace["product"]["source_commit"],
            "product_version": current_workspace["product"]["version"],
            "observation_id": current_workspace["observation"]["id"],
            "unresolved_memberships": current_workspace["index"]["counts"]["unresolved"]
        }
    },
    "reconstructible_components": [
        "Provenistem v0.0.2.32 Full release assets and exact package, while the pinned public release assets remain available.",
        "Veraphify archive entries, graph/receipt bytes and committed source blobs for Provenistem v0.0.2.32 and A.R.C.H v0.0.1.7 from exact public source commits.",
        "A.R.C.H v0.0.1.8 selected feature evidence from its exact pinned snapshot source commit, distinct from the moving branch tip.",
        "The historical A.R.C.H .1.7 workspace observation from its exact observation commit.",
        "The current A.R.C.H workspace manifest, index, saved view and observation from the exact observed branch head."
    ],
    "fresh_observations_required": [
        "A.R.C.H main and development branch heads and ancestry are mutable and must be re-observed for every reconstruction.",
        "Each new Actions run must capture its own run ID, attempt, workflow SHA, product SHA and current branch observations."
    ],
    "not_reconstructible_byte_identically": [
        "The original .1.8 snapshot capture envelope because it contains the original run ID, attempt, workflow SHA and product SHA.",
        "The original pins.json bytes because they contain run-specific context and the snapshot digest.",
        "The original Actions artifact ZIP bytes, artifact ID and upload metadata.",
        "The original GitHub Actions execution or any CI attestation for that execution."
    ],
    "replay_contract": {
        "prior_actions_artifact_required": False, "prior_packet_required": False,
        "regenerate_from_pinned_public_sources": True, "fresh_external_pins_sha256_required": True,
        "offline_replay_requires_network": False, "original_snapshot_capture_event_reconstructed": False,
        "original_actions_run_attestation_reconstructed": False
    },
    "limitations": [
        "Regeneration requires the pinned public source commits and release assets to remain available.",
        "A later run reconstructs the citation proof, not the original run's capture event or byte-identical transfer envelope.",
        "A.R.C.H live branch observations are time-specific and must not be inferred from the pinned snapshot.",
        "The current saved view explicitly leaves live inventory and host schedule activation unverified."
    ]
}
open(path, "w", encoding="utf-8").write(json.dumps(report, indent=2, sort_keys=True) + "\n")
PY

node "$ROOT/tests/adopters/create-handoff-pins.mjs" \
  "$HANDOFF/archive" "$HANDOFF" \
  "$WORK/import-provenistem.json" "$WORK/import-arch17.json" "$WORK/snapshot-arch18.json" \
  "$HANDOFF/evidence/provenistem" "$HANDOFF/evidence/arch-v0.0.1.7" "$HANDOFF/evidence/arch-v0.0.1.8" \
  "$HANDOFF/reports/provenistem-release-verification.json" \
  "$HANDOFF/reports/arch-workspace-observation.json" "$TARGETS" \
  > "$HANDOFF/reports/handoff-pin-generation.json"

PROV_ARCHIVE_SHA=$(jq -r '.version_archives[] | select(.id=="provenistem") | .archive_sha256' "$HANDOFF/pins.json")
ARCH17_ARCHIVE_SHA=$(jq -r '.version_archives[] | select(.id=="arch-v0.0.1.7") | .archive_sha256' "$HANDOFF/pins.json")
ARCH18_SNAPSHOT_SHA=$(jq -r '.snapshots[] | select(.id=="arch-v0.0.1.8") | .snapshot_sha256' "$HANDOFF/pins.json")

node "$CLI" verify --archive "$HANDOFF/archive" --project "$PROV_REPO" --version "$PROV_VERSION" \
  --source "$PROV_SHA" --archive-sha256 "$PROV_ARCHIVE_SHA" \
  > "$HANDOFF/reports/verify-provenistem.json"
node "$CLI" verify --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH17_VERSION" \
  --source "$ARCH17_SHA" --archive-sha256 "$ARCH17_ARCHIVE_SHA" \
  > "$HANDOFF/reports/verify-arch-v0.0.1.7.json"
node "$CLI" snapshot verify --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH18_VERSION" \
  --source "$ARCH18_SHA" --snapshot-sha256 "$ARCH18_SNAPSHOT_SHA" \
  > "$HANDOFF/reports/verify-arch-v0.0.1.8-snapshot.json"

node "$CLI" compare --archive "$HANDOFF/archive" --project "$ARCH_REPO" \
  --left-kind version --left-version "$ARCH17_VERSION" --left-source "$ARCH17_SHA" --left-sha256 "$ARCH17_ARCHIVE_SHA" \
  --right-kind snapshot --right-version "$ARCH18_VERSION" --right-source "$ARCH18_SHA" --right-sha256 "$ARCH18_SNAPSHOT_SHA" \
  > "$HANDOFF/reports/compare-arch-v0.0.1.7-to-v0.0.1.8.json"

"$PY" - "$HANDOFF/reports/verify-provenistem.json" "$HANDOFF/reports/verify-arch-v0.0.1.7.json" \
  "$HANDOFF/reports/verify-arch-v0.0.1.8-snapshot.json" \
  "$HANDOFF/reports/compare-arch-v0.0.1.7-to-v0.0.1.8.json" <<'PY'
import json, sys
prov, arch17, arch18, comparison = [json.load(open(p, encoding="utf-8")) for p in sys.argv[1:]]
assert prov["verification"] == "source_and_archive_pinned"
assert arch17["verification"] == "source_and_archive_pinned"
assert arch18["verification"] == "source_and_snapshot_pinned"
assert arch18["status"] == "development_only"
assert arch18["provenance"] == "caller_supplied_capture_not_ci_attestation"
assert comparison["scope"] == "selected_feature_evidence_not_repository_diff"
assert comparison["counts"]["feature"]["added"] == 1
assert comparison["counts"]["feature"]["removed"] == 0
assert any(change["category"] == "feature" and change["change"] == "added"
           and change["identity"] == "feature:product-consolidation"
           for change in comparison["changes"])
PY

node "$CLI" lookup --archive "$HANDOFF/archive" --project "$PROV_REPO" --version "$PROV_VERSION" \
  --source "$PROV_SHA" --archive-sha256 "$PROV_ARCHIVE_SHA" --feature feature:portable-adoption \
  > "$HANDOFF/reports/lookup-provenistem.json"
node "$CLI" discover --archive "$HANDOFF/archive" --project "$PROV_REPO" --version "$PROV_VERSION" \
  --source "$PROV_SHA" --archive-sha256 "$PROV_ARCHIVE_SHA" --query "portable adoption" \
  > "$HANDOFF/reports/discover-provenistem.json"
node "$CLI" navigate --archive "$HANDOFF/archive" --project "$PROV_REPO" --version "$PROV_VERSION" \
  --source "$PROV_SHA" --archive-sha256 "$PROV_ARCHIVE_SHA" --feature feature:portable-adoption \
  > "$HANDOFF/reports/navigate-provenistem.json"
node "$CLI" brief --archive "$HANDOFF/archive" --project "$PROV_REPO" --version "$PROV_VERSION" \
  --source "$PROV_SHA" --archive-sha256 "$PROV_ARCHIVE_SHA" --feature feature:portable-adoption \
  --change "Review the official portable distribution and its exact manifest" \
  > "$HANDOFF/reports/brief-provenistem.json"

node "$CLI" lookup --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH17_VERSION" \
  --source "$ARCH17_SHA" --archive-sha256 "$ARCH17_ARCHIVE_SHA" --feature feature:workspace-observation \
  > "$HANDOFF/reports/lookup-arch-v0.0.1.7.json"
node "$CLI" discover --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH17_VERSION" \
  --source "$ARCH17_SHA" --archive-sha256 "$ARCH17_ARCHIVE_SHA" --query "saved workspace observation" \
  > "$HANDOFF/reports/discover-arch-v0.0.1.7.json"
node "$CLI" navigate --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH17_VERSION" \
  --source "$ARCH17_SHA" --archive-sha256 "$ARCH17_ARCHIVE_SHA" --feature feature:workspace-observation \
  > "$HANDOFF/reports/navigate-arch-v0.0.1.7.json"
node "$CLI" brief --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH17_VERSION" \
  --source "$ARCH17_SHA" --archive-sha256 "$ARCH17_ARCHIVE_SHA" --feature feature:workspace-observation \
  --change "Review saved workspace membership and unresolved branch observations" \
  > "$HANDOFF/reports/brief-arch-v0.0.1.7.json"

node "$CLI" snapshot discover --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH18_VERSION" \
  --source "$ARCH18_SHA" --snapshot-sha256 "$ARCH18_SNAPSHOT_SHA" --query "product consolidation" \
  > "$HANDOFF/reports/discover-arch-v0.0.1.8.json"
node "$CLI" snapshot navigate --archive "$HANDOFF/archive" --project "$ARCH_REPO" --version "$ARCH18_VERSION" \
  --source "$ARCH18_SHA" --snapshot-sha256 "$ARCH18_SNAPSHOT_SHA" --feature feature:product-consolidation \
  > "$HANDOFF/reports/navigate-arch-v0.0.1.8.json"

"$PY" - "$HANDOFF/reports/lookup-provenistem.json" "$HANDOFF/reports/discover-provenistem.json" \
  "$HANDOFF/reports/navigate-provenistem.json" "$HANDOFF/reports/brief-provenistem.json" \
  "$HANDOFF/reports/lookup-arch-v0.0.1.7.json" "$HANDOFF/reports/discover-arch-v0.0.1.7.json" \
  "$HANDOFF/reports/navigate-arch-v0.0.1.7.json" "$HANDOFF/reports/brief-arch-v0.0.1.7.json" \
  "$HANDOFF/reports/discover-arch-v0.0.1.8.json" "$HANDOFF/reports/navigate-arch-v0.0.1.8.json" \
  "$WORK/provenistem" "$PROV_SHA" "$WORK/arch17" "$ARCH17_SHA" "$WORK/arch18" "$ARCH18_SHA" \
  "$ROOT/tests/fixtures/adopters/provenistem-v0.0.2.32.json" \
  "$ROOT/tests/fixtures/adopters/arch-v0.0.1.7.json" \
  "$ROOT/tests/fixtures/adopters/arch-v0.0.1.8.json" <<'PY'
import json, subprocess, sys
(results_paths, args) = (sys.argv[1:11], sys.argv[11:])
results = [json.load(open(p, encoding="utf-8")) for p in results_paths]
prov_checkout, prov_sha, arch17_checkout, arch17_sha, arch18_checkout, arch18_sha, prov_manifest_path, arch17_manifest_path, arch18_manifest_path = args

def exact_implementation_citations(citations, checkout, source, manifest_path, feature_id):
    manifest = json.load(open(manifest_path, encoding="utf-8"))
    feature = next(item for item in manifest["features"] if item["id"] == feature_id)
    expected = {item["path"]: item["anchor"] for item in feature["implemented_in"]}
    observed = {}
    for citation in citations:
        path = citation["path"]
        if path not in expected:
            continue
        blob = subprocess.check_output(["git", "-C", checkout, "show", f"{source}:{path}"])
        lines = blob.decode("utf-8").splitlines()
        line_number = citation["line"]
        assert isinstance(line_number, int) and 1 <= line_number <= len(lines), f"invalid source line: {path}:{line_number}"
        assert expected[path] in lines[line_number - 1], f"citation does not point to the pinned implementation anchor: {path}:{line_number}"
        observed[path] = line_number
    assert set(observed) == set(expected), f"missing exact implementation citations: {set(expected) - set(observed)}"

def exact_relationship_citations(relationships, checkout, source, manifest_path, feature_id, relation):
    manifest = json.load(open(manifest_path, encoding="utf-8"))
    feature = next(item for item in manifest["features"] if item["id"] == feature_id)
    expected = feature[relation]
    edges = [item for item in relationships if item["relation"] == relation]
    assert len(edges) == len(expected), f"{feature_id}: expected {len(expected)} {relation} edges, got {len(edges)}"
    observed = set()
    for edge in edges:
        citation = edge["citation"]
        path = citation["path"]
        blob = subprocess.check_output(["git", "-C", checkout, "show", f"{source}:{path}"])
        lines = blob.decode("utf-8").splitlines()
        line_number = citation["line"]
        assert isinstance(line_number, int) and 1 <= line_number <= len(lines), f"invalid {relation} source line: {path}:{line_number}"
        matches = [item for item in expected if item["path"] == path and item["anchor"] in lines[line_number - 1]]
        assert len(matches) == 1, f"{relation} citation does not resolve to one exact pinned anchor: {path}:{line_number}"
        observed.add((matches[0]["path"], matches[0]["anchor"]))
    expected_keys = {(item["path"], item["anchor"]) for item in expected}
    assert observed == expected_keys, f"missing exact {relation} anchors: {expected_keys - observed}"

assert results[0]["citations"], "Provenistem lookup returned no citations"
exact_implementation_citations(results[0]["citations"], prov_checkout, prov_sha, prov_manifest_path, "portable-adoption")
assert any(item["id"] == "feature:portable-adoption" for item in results[1]["features"]), "Provenistem discover omitted portable adoption"
assert results[2]["relationships"], "Provenistem navigate returned no relationships"
exact_relationship_citations(results[2]["relationships"], prov_checkout, prov_sha, prov_manifest_path, "portable-adoption", "tested_by")
assert results[3]["inspection_targets"], "Provenistem brief returned no targets"

assert results[4]["citations"], "A.R.C.H .1.7 lookup returned no citations"
exact_implementation_citations(results[4]["citations"], arch17_checkout, arch17_sha, arch17_manifest_path, "workspace-observation")
assert any(item["id"] == "feature:workspace-observation" for item in results[5]["features"]), "A.R.C.H .1.7 discover omitted workspace observation"
assert results[6]["relationships"], "A.R.C.H .1.7 navigate returned no relationships"
exact_relationship_citations(results[6]["relationships"], arch17_checkout, arch17_sha, arch17_manifest_path, "workspace-observation", "tested_by")
assert results[7]["inspection_targets"], "A.R.C.H .1.7 brief returned no targets"

assert any(item["id"] == "feature:product-consolidation" for item in results[8]["features"]), "A.R.C.H .1.8 snapshot discovery omitted product consolidation"
implemented = [item["citation"] for item in results[9]["relationships"] if item["relation"] == "implemented_in"]
exact_implementation_citations(implemented, arch18_checkout, arch18_sha, arch18_manifest_path, "product-consolidation")
exact_relationship_citations(results[9]["relationships"], arch18_checkout, arch18_sha, arch18_manifest_path, "product-consolidation", "tested_by")
PY

for checkout in "$WORK/provenistem" "$WORK/arch17" "$WORK/arch18" "$WORK/arch-workspace"; do
  test -z "$(git -C "$checkout" status --porcelain)"
done
test ! -e "$WORK/provenistem-empty-target"

cat > "$HANDOFF/README.md" <<EOF
# Veraphify v0.0.9.7 — Real Adopter Handoff

This packet contains original Veraphify archive JSON bytes under archive/, separate expected digests in pins.json, the verified Provenistem Full ZIP and release records under source-assets/, Graphify graph/receipt outputs under evidence/, and reproducibility reports under reports/.

## Identity boundaries

- Provenistem v0.0.2.32: exact source commit and official Full release distribution are independently pinned. The Full package profile is a Provenistem distribution choice, not a Veraphify installation profile.
- A.R.C.H v0.0.1.7: exact integrated source baseline.
- A.R.C.H v0.0.1.8: an unreleased candidate is now present on main and development. The separately pinned snapshot remains a development-only evidence record, not a stable release or operational-closure claim.
- A.R.C.H workspace observation: a separate saved observation commit whose installed source revision is .1.7. Its 31 unresolved memberships remain unresolved. The record does not claim current live GitHub inventory.

## Trust boundary

pins.json is outside the archive entries. It is not a self-authenticating trust anchor if both files are transported together; a receiving operator must obtain expected digests from a separately trusted record or source. The archive JSON bytes are retained without rewriting.

## Verification

The receiving environment should independently hash each file named in pins.json, then run Veraphify verify or snapshot verify with the separately obtained expected digest. The .1.8 comparison is selected feature evidence, not a repository diff. Graph relationships and inspection briefs are navigation evidence, not proof of runtime behavior or authority to act.

## Reconstruction boundary

A new run can regenerate the citation proof from pinned public sources without consuming a prior Actions artifact or handoff packet. It must issue a new pins digest and artifact. The original snapshot capture envelope, Actions run/attestation and artifact upload identity are run-specific and cannot be recreated byte-for-byte; reports/reconstruction-boundaries.json records these limits explicitly.
EOF

echo "Real adopter walkthrough completed. Handoff: $HANDOFF"
printf 'Real adopter handoff: %s\nProvenistem source: %s\nA.R.C.H .1.7: %s\nA.R.C.H .1.8 development snapshot: %s\n' "$HANDOFF" "$PROV_SHA" "$ARCH17_SHA" "$ARCH18_SHA" >> "$GITHUB_STEP_SUMMARY"
