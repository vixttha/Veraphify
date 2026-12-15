# Development snapshots and comparison — v0.0.9.5 candidate

Approved design: [planning specification](plans/v0.0.9.5-development-snapshots.md). Issue #88; FEAT-000017 and FEAT-000043. Existing archive formats 1 and 2 remain unchanged. Node 24 and Git, no peer product dependency. All commands emit JSON or stderr and nonzero exit on failure.

Use explicit --archive DIR --project OWNER/REPO --version vX.Y.Z for snapshot operations. Import also requires --source FULL_SHA --checkout DIR --evidence DIR --metadata FILE; optional --source-tree FULL_TREE_SHA must match the actual Git tree. Metadata file (32 KiB maximum) example:

```json
{
  "producer": {
    "repository": "vixttha/Blender-Agent-Refinement-Toolkit",
    "commit": "6af3c2025be3f51e02dca4e4502088c526aae6d1",
    "path": "versions/v0.0.8",
    "version": "0.9.109"
  },
  "capture": {
    "kind": "local",
    "repository": null,
    "run_id": null,
    "attempt": null,
    "artifact_id": null,
    "workflow_sha": null,
    "run_source": null
  },
  "association": null
}
```

For github_actions capture, supply kind, repository, run_id and attempt as positive canonical decimal strings, artifact_id as such a string or null, workflow_sha and run_source as full commit SHAs. These are caller-supplied claims, not independently authenticated CI facts. Association may be null or {repository,version,source,issue} with exact matching identity and positive decimal issue string, or {repository,version,source,record_sha256} with a lowercase SHA-256 pin to an independently retained version record. No lookup or authority grant follows. Offline tree identity is recorded only; import checks the actual commit tree. Producer mapping is pinned, not proof of execution.

snapshot list accepts --query (lowercase SHA prefix), --limit 1..200, --offset, --ref-observation FILE (repository, ref beginning refs/heads/, source full SHA, provenance string). It returns lexical discovery candidates, validates selected page, and labels observed digests as not independently trusted. Unselected content is not validated; malformed names/nonregular entries fail closed. Observation matches local source names only, not a live ref or latest. Scan bounded by 1,000 completed entries and 2,000 total directory entries, 80 MiB read budget per call. Concurrent additions can change page offsets.

snapshot verify/discover/navigate require --source FULL_SHA --snapshot-sha256 HASH. Discover supports existing literal query; navigate requires --feature feature:ID; both support limit/offset. Independently preserve pins from trusted imports. New snapshot namespace development-v1/<project-version-hash>/<source>.json. Exact first capture wins, no overwrite; changed run metadata conflicts too. No automatic retention/pruning. Keep private project evidence private. Same filesystem hard links required; trusted archive directory and inherited Windows ACLs required. See archive integrity for byte limits and security boundaries.

compare requires --archive DIR --project OWNER/REPO and two complete selectors --left-kind version|snapshot --left-version VERSION --left-source SHA --left-sha256 HASH plus corresponding right flags. Optional limit/offset. Same project, compatible producer/template only. Both verified before output; validate every relevant coordinate even off page. As with legacy archives, ordinary verify checks implementation coordinates; optional relationship coordinates are checked by navigate on the selected page or by compare for the entire selection. Report added/removed/changed features, selected source byte/mode changes and normalized evidence relationships by feature/relation/path/physical line. A changed line appears as removal/addition; no inferred relocation. Legacy unknown mode is not a change. Structural root/containment edges excluded. Rows and counts describe selected evidence, not full Git diff or executed tests. Comparison bounded at 100,000 normalized inventory rows per side and changed rows total; no silent truncation. Snapshots never finalize automatically. No release or integration implied by archive kind.

Native snapshot tests cover immutable publication, exact pins, mode-only comparison and legacy compatibility. Public Ubuntu builds two real graphs with the pinned producer and independently expected counts, verifies temporary Git readback, and transfers exact bytes and an independently supplied pin-file digest to Windows and Ubuntu replay. Prior tests and frozen Vault remain unchanged. No advanced qualification, external adopter changes or main merge authorized.
