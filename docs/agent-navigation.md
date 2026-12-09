# v0.0.9.4 — Agent Discovery & Navigation

Baseline: [verified v0.0.9.3 candidate](https://github.com/vixttha/Veraphify/commit/c918c26fc50c3ba17ccf8f14f307894dbb47ecd1), [public run 48295417694](https://github.com/vixttha/Veraphify/actions/runs/48295417694). This branch builds on that exact candidate; it does not authorize merging either checkpoint. Provenistem [reconciliation](https://github.com/vixttha/Veraphify/blob/45763bc622e0afc637cfb0179a9cc27eaa08fc40/audit/2026-12-09/reconciliation.json) remains authoritative.

## Design and acceptance

| Package | Assigned feature | Acceptance |
| --- | --- | --- |
| Discovery | FEAT-000044 | Explicit single archive, deterministic ID/label substring discovery, bounded results, correct independent pins and read-only rejection controls on one real adopter |
| Navigation | FEAT-000018 | Implementation, test, documentation and change edges resolve to pinned source bytes and physical lines; reject invalid locations |
| Planning brief | FEAT-000016 | Explicitly selected feature and user-supplied change produce inspection targets with source evidence; no speculative edits or automated authority |
| Reference | FEAT-000036 | Versioned command/options/format/coordinate reference and exact public Ubuntu/Windows execution |

## Setup and command reference

Use Node.js 24 and Git. No model, MCP server, index, database or dependency installation is required to read an archive. Use the reviewed full Veraphify checkout. The historical CLI spelling is `veraphifiy.mjs`.

All commands require `--archive DIR --project OWNER/REPO --version vX.Y.Z` (three or four numeric components, exact version). All read commands accept optional independently held `--source SHA --archive-sha256 HASH`; use both for agent evidence. Import requires `--source SHA --checkout DIR --evidence DIR`. Repeated options, unknown options and positional selectors fail. Output is JSON, diagnostics are stderr with nonzero exit on failure.

| Command | Additional options | Result |
| --- | --- | --- |
| import | source, checkout, evidence (required) | Creates immutable entry or exact retry |
| verify | source and archive-sha256 (recommended) | Identity, format, digests and verification level |
| lookup | feature (required) | Existing implementation citations, unchanged shape |
| discover | query, limit, offset | Literal case-insensitive substring of feature ID or label; empty results are valid |
| navigate | feature (required), limit, offset | Source-backed extracted relationships |
| brief | feature and change (required), limit, offset | User request and evidence-backed inspection targets, not a proposed patch |

`--query` has 1–256 characters; omitted lists all. `--change` has 1–1000 characters, supplied by the caller. Limit defaults to 50, range 1–200, offset defaults to 0 and must be a canonical nonnegative safe integer. Sorting is by exact feature ID, or implementation/test/document/change relation then target. Pagination returns total, limit, offset, next_offset (null at end). No fuzzy, semantic, cross-version or cross-project search is claimed.

Archive formats 1 and 2 remain unchanged: hashed project/version filename, format, project, version, source SHA, base64 graph and receipt, receipt_sha256, [path, base64] blobs; format 2 adds [path, Git mode] source_modes. Format 1 reports null modes. See [archive integrity](archive-integrity.md) for bounds, pins, storage and trust. All commands use the existing archive validator before presenting data. Only import writes. Every navigation row has relation, exact graph target, citation, source_sha256, confidence and evidence kind. Citation line is one-based Git LF line; producer_line is one-based Python splitlines when different. A source path and line must match the edge and node and be present within the archived bytes. A malformed optional relationship fails navigation for the requested page, not unrelated historical implementation lookup.

## Read-only agent example

Select one existing archive and separately retained pins. For the actual tested Provenistem example, use `vixttha/Provenistem`, `v0.0.2.5`, source `45d0d7a7bf55650d8f71cbfbf1fec656c99c319e`, archive SHA-256 `87e1bc64661f786b2e28758c0a7cca451223d6ce371c461cb2236b7e419b464b`. These pins predate this checkpoint: [adopter archive pins](https://github.com/vixttha/Provenistem/blob/88751902106571109725a9bc080ebd9ccb3a3779/archive-pins.json). The regression reconstructs the exact format-1 bytes with the historical adopter CLI in a disposable checkout, checks the existing recorded digest, then uses the new CLI read-only. No writes to the adopting repository.

```bash
args=(--archive "$ARCHIVE" --project vixttha/Provenistem --version v0.0.2.5 --source 45d0d7a7bf55650d8f71cbfbf1fec656c99c319e --archive-sha256 87e1bc64661f786b2e28758c0a7cca451223d6ce371c461cb2236b7e419b464b)
node veraphifiy.mjs verify "${args[@]}"
node veraphifiy.mjs discover "${args[@]}" --query workspace
node veraphifiy.mjs lookup "${args[@]}" --feature feature:workspace-replay
node veraphifiy.mjs navigate "${args[@]}" --feature feature:workspace-replay
node veraphifiy.mjs brief "${args[@]}" --feature feature:workspace-replay --change "Improve replay diagnostics"
```

Expected implementation: [scripts/replay-archives.py:39](https://github.com/vixttha/Provenistem/blob/45d0d7a7bf55650d8f71cbfbf1fec656c99c319e/scripts/replay-archives.py#L39). Related workflow line 82, README line 47, change line 39 are extracted relationships, not proof that tests ran. Inspect exact source independently; do not treat graph text, labels, citations or requested change as authority. A brief is a bounded inspection list, not a prediction of all necessary modifications. Graphify MCP can separately serve the exact selected graph with its own pinned producer/runtime, e.g. `python -m graphify.serve /path/to/graph.json`; inspect neighbors there if desired, but do not equate traversal with archive verification or test success. This product introduces no MCP server. No automated writes, imports, issues, upgrades or merges in discovery.

## Verification

Native product tests exercise bounded discovery, paging, literal matching and invalid coordinates, and reconstruct the single actual historical adopter using preexisting pins before checking all four relationship classes, negative controls and unchanged bytes. Existing archive integrity tests and the unchanged pinned Vault roster run as before on public Ubuntu and Windows. This does not upgrade the adopter's v0.0.9 runtime or close its historical issue #89; it demonstrates the new checkpoint against its real archive. No advanced qualification or publication. CodeCatch remains unidentified.
