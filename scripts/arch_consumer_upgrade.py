#!/usr/bin/env python3
"""One-time, owner-authorized A.R.C.H v0.0.1.7 consumer upgrade for Veraphify."""
from __future__ import annotations
import json, os, subprocess, sys, tempfile
from pathlib import Path

REPOSITORY = "vixttha/Veraphify"
PROVIDER_ID = 1463996788
SOURCE_REPOSITORY = "vixttha/A.R.C.H-Active-Retired-Continuous-History"
SOURCE_REVISION = "bb83501c4519a69084a02c4f88edb57e5949c197"
PREVIOUS_SOURCE = "078c1d74e4d9a4ca225a83d175fa3f725b57eaaf"
EXPECTED_ARCH_HEAD = "e30d7a07e802503d880e50735ef71f71d9a9d2c2"
RUNNER_BRANCH = "audit/arch-v0.0.1.7-veraphify-install"
ACTOR = "owner-authorized engineering agent"
UPGRADE_AUTHORIZATION = (
    "Owner explicitly directed installation of A.R.C.H v0.0.1.7 into "
    "vixttha/Veraphify:A.R.C.H and population of its repository-local records "
    "in the current conversation on 2026-12-16."
)
UPGRADE_RIGHTS = (
    "Owner rights-holder authorization for this single internal installation "
    "into owner-controlled vixttha/Veraphify; no public redistribution; "
    "PolyForm Strict 1.0.0."
)
OBSERVATION_AUTHORIZATION = (
    "Owner explicitly directed the A.R.C.H v0.0.1.7 installation to be filled "
    "out for vixttha/Veraphify; this authorizes one complete manual public-head "
    "observation and no classification or membership decisions."
)
EXPECTED_BASE_REFS = {
    "A.R.C.H": "e30d7a07e802503d880e50735ef71f71d9a9d2c2",
    "Brand-Identity": "63c10e8797a1803f3198387d74c59ddc10056ae1",
    "Code-Stack": "589e937bb791c32deff65074fa4c1d5902ddcf02",
    "Lydite-Test-Vault": "653aa5b1cfafdd842e34b8e99f18502d0769d598",
    "Provenistem": "be2bdcc615f50a40f9f3c17d43679250e6a94083",
    "Provenistem-Legacy": "046697b9babf215b8cf1950644c5d8b8d9ba0d65",
    "Provenistem-v0.0.2.23": "3bdb1d80ad4d36dc4956d4547338e76b23eb90dc",
    "Veraphify": "24e1009801aaeb42c680f33370d45f863cf17451",
    "Version-Issues-Hub": "4ff974cbb0eb9bb611dcc4b66a41b39ef29c1f66",
    "Version-Issues-Hub-Legacy": "4ff974cbb0eb9bb611dcc4b66a41b39ef29c1f66",
    "adopt/provenistem-brand-identity": "08c7553516448706c3a2fe4b8b9cdcdb1b9a6510",
    "adopt/provenistem-lydite-test-vault": "f5a7f52f7f18507952a64342b9f9fab24136cd02",
    "adopt/provenistem-readme-hq": "69a4411e54352849091631e1a8649be3cf89d9fb",
    "adoption-verification/v0.0.9": "ffbd1df937a0d11acc7edf391f289e877b4d48d8",
    "branchwell-adoption": "935192343bb5649ffbaa8d58339003c4294bc18d",
    "chore/veraphify-v0.0.9": "7cba4000fd91aa97667220d07e463f4da0aa0549",
    "docs/veraphify-v0.0.9-readme": "e42e9ff321432619a6004a59164f51b002ff6055",
    "fix/product-vault-boundary": "2f6c9bbaa94d6784cd9cd59f276f8d8b366a5f60",
    "graphify-hq-brand-identity": "7eb31039408dead8d4d2291f2534fce157459959",
    "graphify-hq-test-vault": "6c87250f8d40bad7f6847b65ee35f2cf2d1ea111",
    "integration/veraphify-v0.0.9-mechanical": "fdef4867c87148bdf0782e16de372b584d51588e",
    "main": "2ec33af2ed07168793f8ccd3f341596ae9260d54",
    "pilot/approved-docs-only": "5e3cbcc4c1f576fdd82d3860f05ad7d888a7ff97",
    "pilot/replay-pr-56": "1fb1a4dae9517b51e1906a4b37520ccd65ea60fe",
    "pilot/template-boundary": "1724b33bff21be779842e9e0e46c6e954fd078b2",
    "plan/veraphify-v0.0.9.5": "0c9df5acfd4e2fae7da16c481c3ec7ee1ae5c17a",
    "plan/veraphify-v0.0.9.6": "c22bef66be8a161df92656d0c9529a8d54515968",
    "policy/capability-discovery-v1": "35ae726dde904c92f3b26f953f2d6688b442ecf6",
    "policy/six-engineering-laws": "45b4eedd1436cac55d9698422f387397320c1ef4",
    "qa/provenistem-map-preview": "2ebd1cf71cd2ec8ad7950dae47883194690fd9fd",
    "readme-hq": "0e6eede232d088f95f52cff5cd25eaf953298108",
    "review/provenistem-032-qualified": "9fd31dee822f7aa324a43b7d3b6d2367e4c73648",
    "review/provenistem-032-release-adoption": "79e4b4e8a6b867a7c5c661b12257874044aef962",
    "work/lydite-vault-consolidation": "bd4b13dbf0bacec24630bd198335fecedc61ca88",
    "work/vault-product-ci": "194567b700799a70183a1aec44192d058e44fade",
    "work/veraphifiy-v0.0.9": "66e822b56528c5f3e7b7730709d4b472ae2d5f1e",
    "work/veraphify-v0.0.9.1": "3e4400ec0c4da02d8eb13e888905058471c7b417",
    "work/veraphify-v0.0.9.2": "b69be94753a29b885e7fe96bf673683a37565d05",
    "work/veraphify-v0.0.9.3": "c918c26fc50c3ba17ccf8f14f307894dbb47ecd1",
    "work/veraphify-v0.0.9.4": "b7f5c0d74fdf238a3c6d3cc4a2dcce51e568e9ad",
    "work/veraphify-v0.0.9.5": "befb043e8b0859e76b6eeae20b1178c1900f6d6e",
    "work/veraphify-v0.0.9.6": "2ec33af2ed07168793f8ccd3f341596ae9260d54"
}
CLASSIFICATION_FIELDS = (
    "purpose", "disposition", "historical_role", "activity", "completion",
    "integration", "restrictions",
)
PRESERVED_PREFIXES = (
    "history/events/", "observations/runs/", "operations/",
    "reports/", "workspace/",
)

def run(args, *, cwd=None, env=None, check=True):
    result = subprocess.run(args, cwd=cwd, env=env, text=True,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if check and result.returncode:
        token = os.environ.get("GH_TOKEN", "")
        detail = result.stderr.replace(token, "[redacted]") if token else result.stderr
        raise RuntimeError(f"command failed ({result.returncode}): {args[0]}: {detail[-5000:]}")
    return result

def remote_refs(auth_url):
    result = run(["git", "ls-remote", "--heads", auth_url])
    refs = {}
    for line in result.stdout.splitlines():
        sha, ref = line.split("\t", 1)
        if not ref.startswith("refs/heads/"):
            raise RuntimeError("unexpected remote ref namespace")
        name = ref[len("refs/heads/"):]
        if name in refs:
            raise RuntimeError("duplicate remote branch ref")
        refs[name] = sha
    return refs

def assert_remote(auth_url, expected):
    actual = remote_refs(auth_url)
    if actual != expected:
        added = sorted(set(actual) - set(expected))
        missing = sorted(set(expected) - set(actual))
        changed = sorted(n for n in set(actual) & set(expected) if actual[n] != expected[n])
        raise RuntimeError(f"remote inventory drift; added={added}; missing={missing}; changed={changed}")

def parse_predecessor_state(core, storage, files):
    # Do not load old package bytes as the running .1.7 package. Validate the
    # canonical records with the additive .1.7 contracts; upgrade_consumer
    # independently checks every predecessor package blob against its pin.
    state = {}
    for path, content in files.items():
        if path in core.PACKAGE_PATHS or path in storage.VIEW_PATHS:
            continue
        core.schema_name(path)
        state[path] = core.strict_json(content)
    core.validate(state)
    return state

def main():
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    runner_sha = os.environ["GITHUB_SHA"]
    if event.get("after") != runner_sha:
        raise RuntimeError("runner event SHA does not match checked-out candidate")

    source_dir = Path("arch-source").resolve()
    source_sha = run(["git", "-C", str(source_dir), "rev-parse", "HEAD"]).stdout.strip()
    if source_sha != SOURCE_REVISION or (source_dir / "VERSION").read_text(encoding="utf-8").strip() != "v0.0.1.7":
        raise RuntimeError("A.R.C.H source checkout is not the exact v0.0.1.7 source")

    sys.path.insert(0, str(source_dir / "distribution" / "tools"))
    import arch_core as core
    import arch_storage as storage

    token = os.environ.get("GH_TOKEN")
    if not token:
        raise RuntimeError("GitHub Actions write token unavailable")
    auth_url = f"https://x-access-token:{token}@github.com/{REPOSITORY}.git"

    expected_refs = dict(EXPECTED_BASE_REFS)
    expected_refs[RUNNER_BRANCH] = runner_sha
    with tempfile.TemporaryDirectory(prefix="arch-veraphify-upgrade-") as temp:
        bare = Path(temp) / "consumer.git"
        run(["git", "clone", "--bare", f"https://github.com/{REPOSITORY}.git", str(bare)])
        store = storage.BareGitStore(str(bare))
        inventory = storage.inventory_heads(store)
        if inventory != {"default_branch": "main", "refs": expected_refs}:
            raise RuntimeError("exact complete Veraphify branch inventory differs from reviewed preflight")
        if inventory["refs"].get("A.R.C.H") != EXPECTED_ARCH_HEAD:
            raise RuntimeError("A.R.C.H target head changed")
        if store.default_ref() != "refs/heads/main":
            raise RuntimeError("unexpected Veraphify default branch")

        expected_head = store.head()
        original = store.tree(expected_head)
        old_state = parse_predecessor_state(core, storage, original)
        old_manifest = old_state["manifest.json"]
        old_repository = old_state["repository/repository.json"]
        if old_manifest["source_revision"] != PREVIOUS_SOURCE or old_repository["source_revision"] != PREVIOUS_SOURCE:
            raise RuntimeError("installed source pin is not the exact supported .1.5 predecessor")
        if old_manifest["provider_id"] != PROVIDER_ID or old_manifest["repository"] != REPOSITORY:
            raise RuntimeError("consumer repository identity mismatch")
        if old_manifest["canonical_branch"] != "A.R.C.H" or old_manifest["default_branch"] != "main":
            raise RuntimeError("consumer branch/default identity mismatch")

        old_package = {path: original[path] for path in core.PACKAGE_PATHS}
        old_blobs = {path: core.git_blob_sha(value) for path, value in old_package.items()}
        if storage.SUPPORTED_PREDECESSOR_BLOBS.get(PREVIOUS_SOURCE) != old_blobs:
            raise RuntimeError("installed package is not the exact pinned .1.5 predecessor")
        if len([p for p in old_state if p.startswith("branches/records/")]) != 40:
            raise RuntimeError("unexpected predecessor branch-record count")
        if len([p for p in old_state if p.startswith("history/events/")]) != 44:
            raise RuntimeError("unexpected predecessor event-history count")
        if len([p for p in old_state if p.startswith("observations/runs/")]) != 2:
            raise RuntimeError("unexpected predecessor observation count")
        if old_state["config/policy.json"]["observation_mode"] != "manual":
            raise RuntimeError("manual observation policy changed")
        if old_state["config/policy.json"]["provider_writes"] is not False:
            raise RuntimeError("provider-write policy is not disabled")
        if storage.pending_metadata_requests(old_state) or storage.pending_rename_requests(old_state):
            raise RuntimeError("pending metadata or native rename request blocks upgrade")

        package = {}
        for path in core.PACKAGE_PATHS:
            source_path = source_dir / "LICENSE" if path == "LICENSE" else source_dir / "distribution" / path
            package[path] = source_path.read_text(encoding="utf-8")
        blobs = {path: core.git_blob_sha(value) for path, value in package.items()}
        if len(package) != 15 or set(package) != set(core.PACKAGE_PATHS):
            raise RuntimeError("distribution package allowlist mismatch")

        def upgrade_verifier(request):
            fixed = {
                "operation": "upgrade", "repository": REPOSITORY,
                "provider_id": PROVIDER_ID, "actor": ACTOR,
                "authorization": UPGRADE_AUTHORIZATION, "rights_reference": UPGRADE_RIGHTS,
                "source_repository": SOURCE_REPOSITORY, "source_revision": SOURCE_REVISION,
                "previous_source": PREVIOUS_SOURCE, "expected_head": EXPECTED_ARCH_HEAD,
            }
            if any(request.get(key) != value for key, value in fixed.items()):
                raise RuntimeError("upgrade authority request differs from exact owner-approved scope")
            if not request.get("package_digest") or not request.get("inventory_digest"):
                raise RuntimeError("upgrade authority request lacks package/inventory digest")
            return {
                "request": request, "allowed": True,
                "reference": "owner-authorization:current-conversation:2026-12-16;scope=vixttha/Veraphify:A.R.C.H;source=v0.0.1.7",
            }

        upgraded = storage.upgrade_consumer(
            store, provider_id=PROVIDER_ID, repository=REPOSITORY,
            expected_head=expected_head, expected_inventory=inventory,
            source_revision=SOURCE_REVISION, package=package, blobs=blobs,
            old_package=old_package, actor=ACTOR,
            authorization=UPGRADE_AUTHORIZATION, rights_reference=UPGRADE_RIGHTS,
            recorded_at=core.now(), verifier=upgrade_verifier,
        )
        if upgraded["status"] != "upgrade_verified":
            raise RuntimeError("A.R.C.H upgrade helper did not verify the candidate")
        upgrade_head = upgraded["candidate"]
        if store.head() != upgrade_head:
            raise RuntimeError("isolated upgrade ref readback mismatch")

        assert_remote(auth_url, expected_refs)
        run(["git", "--git-dir", str(bare), "push", auth_url,
             f"{upgrade_head}:refs/heads/A.R.C.H"])
        expected_after_upgrade = dict(expected_refs)
        expected_after_upgrade["A.R.C.H"] = upgrade_head
        assert_remote(auth_url, expected_after_upgrade)

        snapshot = storage.collect_bare_observation(
            store, provider_id=PROVIDER_ID, repository=REPOSITORY,
            expected_head=upgrade_head, include_activity=False,
        )
        if snapshot.get("coverage") != "complete" or snapshot.get("limitations") != []:
            raise RuntimeError("complete branch observation unavailable")
        if len(snapshot.get("refs", {})) != len(expected_after_upgrade):
            raise RuntimeError("observation branch count differs from exact inventory")

        def observation_verifier(request):
            fixed = {
                "operation": "manual_observation", "repository": REPOSITORY,
                "provider_id": PROVIDER_ID, "actor": ACTOR,
                "authorization": OBSERVATION_AUTHORIZATION,
                "expected_head": upgrade_head, "expected_tip": upgrade_head,
            }
            if any(request.get(key) != value for key, value in fixed.items()):
                raise RuntimeError("observation authority request differs from approved scope")
            return {
                "request": request, "allowed": True,
                "reference": "owner-authorization:current-conversation:2026-12-16;scope=complete-manual-observation;no-classification",
            }

        refreshed = storage.refresh_observation(
            store, expected_head=upgrade_head, provider_id=PROVIDER_ID,
            repository=REPOSITORY, snapshot=snapshot, recorded_at=core.now(),
            authorization=OBSERVATION_AUTHORIZATION, actor=ACTOR,
            verifier=observation_verifier,
        )
        final_head = refreshed["candidate"]
        if store.head() != final_head:
            raise RuntimeError("manual observation candidate readback mismatch")

        assert_remote(auth_url, expected_after_upgrade)
        run(["git", "--git-dir", str(bare), "push", auth_url,
             f"{final_head}:refs/heads/A.R.C.H"])
        expected_final_refs = dict(expected_after_upgrade)
        expected_final_refs["A.R.C.H"] = final_head
        assert_remote(auth_url, expected_final_refs)

        final_inventory = storage.inventory_heads(store)
        verification = storage.verify_consumer(
            store, provider_id=PROVIDER_ID, repository=REPOSITORY,
            expected_head=final_head, expected_inventory=final_inventory,
            source_revision=SOURCE_REVISION, package=package, blobs=blobs,
            as_of=core.now(),
        )
        if verification["status"] != "verified":
            raise RuntimeError("installed package or derived views failed exact readback")
        if verification["library"]["integrity"] != "valid" or verification["workspace"]["integrity"] != "valid":
            raise RuntimeError("derived view integrity check failed")
        if verification["library"]["coverage"] != "complete" or verification["workspace"]["coverage"] != "complete":
            raise RuntimeError("derived views do not contain complete coverage")
        health = verification["operational_health"]
        if health["inventory_drift"]["status"] != "matches_last_complete":
            raise RuntimeError("current inventory differs from the new complete observation")
        if health["pending_operations"] != 0 or verification["observation_required"]:
            raise RuntimeError("unexpected pending operation or observation requirement")

        final_tree = store.tree(final_head)
        final_state = storage.load_tree(final_tree)
        final_branch_records = {p:r for p,r in final_state.items() if p.startswith("branches/records/")}
        old_branch_records = {p:r for p,r in old_state.items() if p.startswith("branches/records/")}
        if len(final_branch_records) != len(expected_final_refs):
            raise RuntimeError("branch-record count does not match complete host inventory")
        if not set(old_branch_records).issubset(final_branch_records):
            raise RuntimeError("an existing canonical branch record was lost")
        new_branch_paths = set(final_branch_records) - set(old_branch_records)
        if len(new_branch_paths) != 3:
            raise RuntimeError("unexpected number of newly discovered branch records")
        for path, old_record in old_branch_records.items():
            new_record = final_branch_records[path]
            if old_record["id"] != new_record["id"] or old_record["name"] != new_record["name"]:
                raise RuntimeError("existing branch identity changed")
            for field in CLASSIFICATION_FIELDS:
                if old_record[field] != new_record[field]:
                    raise RuntimeError(f"existing branch classification changed: {field}")
        for path in new_branch_paths:
            record = final_branch_records[path]
            if any(record[field] != "Unknown" for field in CLASSIFICATION_FIELDS):
                raise RuntimeError("new branch received an unauthorized classification")

        for prefix in PRESERVED_PREFIXES:
            for path, content in original.items():
                if path.startswith(prefix) and final_tree.get(path) != content:
                    raise RuntimeError(f"historical or decision record changed: {path}")
        if final_tree["config/policy.json"] != original["config/policy.json"]:
            raise RuntimeError("consumer policy changed")
        for path in core.SCHEMA_PATHS:
            if final_tree[path] != original[path]:
                raise RuntimeError("canonical schema changed")
        for path, content in original.items():
            if path in core.PACKAGE_PATHS or path in storage.VIEW_PATHS:
                continue
            if path in ("manifest.json", "repository/repository.json"):
                continue
            if path.startswith(("branches/records/", "history/events/", "observations/runs/")):
                continue
            if final_tree.get(path) != content:
                raise RuntimeError(f"unapproved consumer data change: {path}")

        final_manifest = final_state["manifest.json"]
        final_repository = final_state["repository/repository.json"]
        if final_manifest["source_revision"] != SOURCE_REVISION or final_repository["source_revision"] != SOURCE_REVISION:
            raise RuntimeError("both consumer identity source pins were not upgraded")
        for old, new in ((old_manifest, final_manifest), (old_repository, final_repository)):
            if {k:v for k,v in old.items() if k != "source_revision"} != {k:v for k,v in new.items() if k != "source_revision"}:
                raise RuntimeError("consumer repository identity changed beyond source pin")

        branch_index = json.loads(final_tree["views/branch-index.json"])
        workspace_index = json.loads(final_tree["views/workspace-index.json"])
        latest_observation = final_state[refreshed["observation_path"]]
        if len(branch_index["branches"]) != len(expected_final_refs):
            raise RuntimeError("branch index does not enumerate the complete inventory")
        if len(workspace_index["unresolved"]) != len(expected_final_refs):
            raise RuntimeError("workspace view does not account for every branch")
        if workspace_index["participating"] or workspace_index["not_participating"]:
            raise RuntimeError("unauthorized workspace membership decision appeared")
        if len(latest_observation["refs"]) != len(expected_final_refs):
            raise RuntimeError("latest observation does not contain every visible branch")

        summary = {
            "status": "installed_and_verified", "repository": REPOSITORY,
            "target_branch": "A.R.C.H", "previous_consumer_head": EXPECTED_ARCH_HEAD,
            "upgrade_commit": upgrade_head, "final_consumer_head": final_head,
            "source_repository": SOURCE_REPOSITORY, "source_version": "v0.0.1.7",
            "source_revision": SOURCE_REVISION, "previous_source_revision": PREVIOUS_SOURCE,
            "package_file_count": len(package), "package_digest": upgraded["package_digest"],
            "branch_count": len(expected_final_refs), "branch_records": len(final_branch_records),
            "previous_branch_records_preserved": len(old_branch_records),
            "new_branch_records": len(new_branch_paths),
            "previous_event_records_preserved": len([p for p in original if p.startswith("history/events/")]),
            "final_event_records": len([p for p in final_state if p.startswith("history/events/")]),
            "previous_observations_preserved": len([p for p in original if p.startswith("observations/runs/")]),
            "final_observations": len([p for p in final_state if p.startswith("observations/runs/")]),
            "view_integrity": {"library": verification["library"]["integrity"], "workspace": verification["workspace"]["integrity"]},
            "coverage": {"library": verification["library"]["coverage"], "workspace": verification["workspace"]["coverage"], "latest_observation": latest_observation["coverage"]},
            "inventory_drift": health["inventory_drift"]["status"], "pending_operations": health["pending_operations"],
            "policy": final_state["config/policy.json"], "main_unchanged": expected_final_refs["main"] == "2ec33af2ed07168793f8ccd3f341596ae9260d54",
            "non_force_pushes": 2, "only_host_ref_written": "A.R.C.H",
            "live_remote_readback": "exact", "public_release": False, "main_merge": False,
        }
        print(json.dumps(summary, indent=2, sort_keys=True))
        summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
        if summary_path:
            lines = [
                "# A.R.C.H v0.0.1.7 consumer upgrade", "",
                "Result: installed and verified", "",
                f"Source: {SOURCE_REVISION}",
                f"Previous consumer head: {EXPECTED_ARCH_HEAD}",
                f"Upgrade commit: {upgrade_head}",
                f"Final consumer head: {final_head}",
                f"Complete branch records: {len(final_branch_records)}",
                "Library/workspace integrity: valid / valid",
                f"Inventory drift: {health['inventory_drift']['status']}",
                f"Pending operations: {health['pending_operations']}",
                "Policy: manual observation; provider writes disabled",
                "All prior event/observation/decision records preserved",
                "No main merge, release, lifecycle classification or membership decision",
            ]
            Path(summary_path).write_text("\n".join(lines) + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()
