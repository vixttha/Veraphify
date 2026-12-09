# v0.0.9.3 — Archive & Evidence Integrity

## Bounded design and acceptance

Baseline: [v0.0.9.2](https://github.com/vixttha/Veraphify/commit/b69be94753a29b885e7fe96bf673683a37565d05), exact main run [48293355184](https://github.com/vixttha/Veraphify/actions/runs/48293355184). Catalog: [Provenistem .32 reconciliation](https://github.com/vixttha/Veraphify/blob/45763bc622e0afc637cfb0179a9cc27eaa08fc40/audit/2026-12-09/reconciliation.json).

| Package | Existing records | Acceptance |
| --- | --- | --- |
| Identity and immutable publication | FEAT-1, 2, 3, 27, 28 | Explicit project/version/source, no fallback, case aliases, wrong checkout and duplicate option rejection, same bytes on exact retry |
| Trust and storage | FEAT-4, 6, 29 | Separate integrity-only, single-pin, both-pin and checkout-validated observations; preserve budgets and permissions; bound regular-file reads |
| Mode and citation contract | FEAT-5, 19, 38 | New format 2 retains Git modes; legacy format 1 reads and exact retries without changes; explicit Git LF/producer line convention; Unicode controls |
| Replay and concurrency | FEAT-8, 40 | Existing catalog replay and independent Ubuntu/Windows checks; real overlapping identical/conflicting writers and absent/complete readers |

## Format and trust

The selected owner/repository and version determine the unchanged archive filename. Case-only aliases refer to the same entry; a renamed or transferred repository is a distinct selector, not an automatically trusted alias. Retain the original identifier for historical archives. No remote service is required to read an archive. Automatic rename continuity is not part of the approved core acceptance criteria and remains a later design consideration.

Format 2 adds `source_modes`, an array of distinct [path, mode] pairs corresponding exactly to the source blobs. Modes are read from the exact committed Git tree, not working-tree permissions. Supported modes are 100644 and 100755. A mode-only commit can therefore be distinguished even when its bytes are identical. Mode assertions are captured at import, not independently authenticated by offline reads; use trusted source and archive pins. Format 1 retains its original serialized bytes and reports null source_modes; a byte-identical legacy retry is accepted without rewriting it. Unknown formats and invalid mode inventories fail. Older tools cannot read new format-2 archives; retain an older checkout for old archives or upgrade the reader.

All outputs retain project, version, source, producer, archive format and digest. The new verification field reports checkout_validated (import), integrity_only, source_pinned, archive_pinned or source_and_archive_pinned. Supplied pins are comparisons, not proof of the caller's trust in them. A valid internally consistent archive is not automatically authentic. Citation output preserves existing path/line and optional producer_line fields; citation_coordinates explicitly defines one-based LF-delimited Git lines and one-based Python splitlines coordinates when different. No graph producer changes.

Archive publication stages a flushed regular file, then creates a no-replace hard link on the same filesystem. Concurrent identical imports agree; conflicting imports cannot overwrite the winner. Format 1 retries retain old bytes. A trusted archive directory is required; this is not a defense against an administrator or a hostile process controlling the parent directory. The entry read uses no-follow where supported and checks opened identity against the earlier stat; OS/filesystem semantics differ, especially Windows. POSIX 0700/0600 creation requests remain; existing directory ACLs are not rewritten. Bounds remain 8 MiB source, 16 MiB graph, 2 MiB receipt, 40 MiB encoded entry.

## Verification

The existing independent adapter is pinned to [194567b700799a70183a1aec44192d058e44fade](https://github.com/vixttha/Veraphify/commit/194567b700799a70183a1aec44192d058e44fade). Its existing assertions accept explicitly configured version and format and check the new output contract; no Vault case roster growth or permanent Vault change. Product-specific native Node tests run inside the existing Ubuntu and Windows jobs. Synthetic controlled graph fixtures isolate archive behavior; the separate existing walkthrough and Vault use the real pinned Graphify producer. The concurrent test instruments only child-process linkSync with barriers before and after the real OS call, checks absence and completeness while both writers remain active, and verifies final results and independent pins. No runtime test hook is shipped.

No advanced qualification, publication, merge, external repository writes, new tooling dependency or unrelated feature scope. Artifact expiry reconstruction and broader adoption remain later work. CodeCatch remains unidentified.
