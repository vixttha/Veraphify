# v0.0.9.7 — G2 Catalog and Scope Reconciliation

**Status:** G2 review complete; implementation may proceed within the approved design.

**Candidate:** `work/veraphify-v0.0.9.7`  
**Exact base:** `2ec33af2ed07168793f8ccd3f341596ae9260d54`  
**Internal catalog source:** Veraphify repository branch `Provenistem`, exact head `be2bdcc615f50a40f9f3c17d43679250e6a94083`.

This is a read-only reconciliation record. It does not modify the permanent `Provenistem` branch or either adopter repository.

## 1. Canonical catalog identity

The `Provenistem` branch in this repository is the internal catalog workspace used by Veraphify. At the pinned head it contains:

- 41 canonical idea records.
- 44 canonical feature records.
- A generated `ideas/INDEX.md` and `features/INDEX.md`.
- Canonical records, not generated indexes, remain authoritative.

The candidate must reuse these identities. No replacement IDs, duplicate records or speculative status promotions are allowed.

## 2. Feature-by-feature reconciliation

The catalog records below are read at the exact `Provenistem` branch head above.

| Feature | Existing record state | Evidence at the exact .9.6 baseline | .9.7 disposition |
|---|---|---|---|
| FEAT-000033 — Preflight an adopter map against the import budget | `proposed / not_planned / untested` | The CLI has no `preflight` command. Import currently enforces the 8 MiB source inventory limit inside `lib/archive.mjs`. | Implement the approved read-only preflight, sharing the canonical importer inventory rules and exact byte accounting. |
| FEAT-000034 — Clean-checkout proof for downstream adopters | `proposed / not_planned / untested` | Existing `tests/navigation.test.mjs` reconstructs a real historical Provenistem v0.0.2.5 archive. That is useful prior evidence, but it is not the two current .9.7 adoption demonstrations. | Add exact pinned clean-checkout demonstrations for the official Provenistem .32 distribution and A.R.C.H .1.7. Keep A.R.C.H .1.8 development-only. |
| FEAT-000035 — Replay evidence beyond the Actions artifact lifetime | `proposed / not_planned / untested` | The .9.6 evidence package contains a 51-file permanent archive (11,512 bytes) and recorded workflow artifact digests. The original Actions artifacts have seven-day retention. The existing package is not yet the .9.7 portable handoff and independent offline replay proof. | Implement the documented portable handoff with exact original archive bytes, separately retained trust pins, offline replay and negative tamper/missing-entry checks. Do not add an archive format. |
| FEAT-000036 — Versioned CLI and archive format reference | `proposed / not_planned / untested` | `docs/agent-navigation.md` already documents setup, options, archive formats, verification pins and producer-vs-physical coordinates. `tests/navigation.test.mjs` runs the bounded discovery and historical-adopter checks. Main run 49719097624 passed the navigation tests on Ubuntu and Windows. | Reuse and update the existing reference for .9.7, including preflight and accurate first-run guidance. Do not create a competing command reference. Reconcile the stale catalog status with current evidence at WP08. |
| FEAT-000038 — Typed citation coordinate contract | `proposed / not_planned / untested` | `tests/archive-integrity.test.mjs` exercises the Unicode line-separator case and distinguishes physical Git LF line from producer line. The test ran and passed in run 49719097624 on Ubuntu and Windows. `docs/agent-navigation.md` explains both coordinate systems. | Existing implementation/test coverage is present. Do not rebuild it. Reconcile record status and attach exact current evidence at WP08. |
| FEAT-000040 — Concurrent archive publication and readback proof | `planned / planned / untested` | `tests/archive-integrity.test.mjs` uses barriers to demonstrate actual overlapping identical/conflicting writers and readers observing absent or complete publication. The test ran and passed in run 49719097624 on Ubuntu and Windows. | Existing implementation/test coverage is present. Do not rebuild it. Reconcile record status and attach exact current evidence at WP08. |

### Exact current evidence references

- Product CLI at .9.6: `veraphifiy.mjs`, blob `06ee1ef2cba0d23be7cc05ae730593f8ce4a0f78`.
- Canonical importer inventory logic: `lib/archive.mjs`, blob `5b211ff9b89425ab322a60e0d81b48c403e2e2eb`.
- Agent navigation reference: `docs/agent-navigation.md`, blob `047e62b6555e60852596d4b8bd00cd8926db3f3f`.
- Navigation tests: `tests/navigation.test.mjs`, blob `6dce7fcd03a14ea5bdef727b2804c8ceea42f261`.
- Archive integrity/concurrency/coordinate tests: `tests/archive-integrity.test.mjs`, blob `29e8995e3acacb206beb791cb0cd1bb7980fd055`.
- Public main run: [49719097624](https://github.com/vixttha/Veraphify/actions/runs/49719097624), exact head `2ec33af2ed07168793f8ccd3f341596ae9260d54`, all three jobs successful.
- Ubuntu and Windows job logs both show the named typed-coordinate and concurrency tests passing. The navigation suite also passed on both operating systems, including the historical Provenistem v0.0.2.5 adopter check.

Catalog status corrections are deliberately deferred until the .9.7 implementation and evidence are complete. A passing test is not a reason to change a record until its acceptance criteria and exact source/run receipt are matched.

## 3. Adopter source and package pins

### Provenistem

- Official release tag: `v0.0.2.32`.
- Exact source commit: `9e0308b01b1276869eeb3021b748da3677ff4ce5`.
- GitHub release explicitly identifies .32 as the owner-authorized official stable distribution and says to use the ZIP assets, not automatic repository source archives.
- Full ZIP asset: `provenistem-v0.0.2.32-full.zip`, 909,662 bytes, GitHub asset ID `854523164`, published SHA-256 `41ecebb911c94e024a997eef5dc385641888781dab3704ee42f197fe79fcb3b8`.
- `SHA256SUMS` asset ID `854523162`, 293 bytes, published asset SHA-256 `f6e03b57469610088e87f3b20a1aa0e1fefd4c5b61c4aad8a244197542c543b7`.
- `PREPARATION-RECEIPT.json` asset ID `854523166`, 627 bytes, published asset SHA-256 `23d67cad8f77f62c00ecb996a5c82ed0e5358692cc7bce3c4b375ce2439c3004`.
- Distribution manifest at the exact source commit: blob `f595d7e47598cae637dd02167ea97c131889acf2`, version .32, 34 manifest-listed files; profiles declare Basic 25, Tools 28 and Full 35 files.
- The package README at this source contains a pre-publication note referring to .31. The published .32 release explicitly says its release receipt supersedes the pre-publication .31 documentation and identifies the .32 assets as the official stable distribution. It also states that no blanket commercial-use or redistribution grant is implied. WP04 uses the official Full asset only in a disposable qualification workspace, does not publish the ZIP, does not claim broader rights and preserves applicable license/notice files with selected source evidence.
- Use the official **Full** ZIP for the qualification fixture because it includes the full optional test/tool set; explicitly explain that this is a verification choice, not a new Veraphify installation profile. Basic and Tools remain separate Provenistem packages. Manual use does not require Python; the producer and optional tooling requirements must not be presented as universal runtime requirements.

The release metadata and manifest are pinned here. The runner must download the actual release assets, verify their published SHA-256 values and the package's internal manifest, then install only into a disposable workspace. Do not modify the Provenistem repository or its installed branches.

### A.R.C.H

- Exact integrated `main` baseline: `v0.0.1.7`, commit `bb83501c4519a69084a02c4f88edb57e5949c197`.
- Exact development-only candidate: `v0.0.1.8`, commit `8b517ca44a832cd4eb683dbb113ddf39999d95f3`.
- Branch `development/v0.0.1.8` exists; comparison confirms it is five commits ahead of .1.7 and has .1.7 as its merge base.
- The .1.8 README explicitly states .1.7 is integrated, installed and operationally closed, while .1.8 is an unreleased Product Consolidation candidate. The A.R.C.H repository currently has no GitHub releases.
- Demonstration must pin .1.7 and .1.8 separately. The .1.8 snapshot remains development-only; do not label it integrated, released or authoritative over .1.7.

Both adopters are read-only inputs. No adopter branches, issues, records, installations or release state may be changed.

### Separate installed-workspace observation (not a product source revision)

The A.R.C.H product source and its installed workspace view are separate pinned objects:

- Product source baseline: main `v0.0.1.7`, commit `bb83501c4519a69084a02c4f88edb57e5949c197`.
- Installed workspace branch: `A.R.C.H`, containing observation commit `6ea952716d6e43541179594082b04485fb0f7d31`.
- The workspace branch's `manifest.json` blob `8b7e95f37f3cf19d893165136ad64bdece7f13d6` records `source_revision` equal to the .1.7 product commit and the exact A.R.C.H repository identity.
- `views/WORKSPACE.md` blob `60b92dcfe05c864cd495f5ba0b42b18b769569af`; machine-readable `views/workspace-index.json` blob `67162e1c801fd5f2f650d6e358eec72fc2614e2f`.
- The workspace projection input head is `6d6cd1e4fa5f56429804b2faa1275f1a974bcb7c`, not the containing observation commit and not the installed product source revision.
- Saved observation generated `2026-12-15T21:21:59.584743Z`; last complete observation `2026-12-15T21:20:58.869649Z`.
- The saved index reports complete coverage and fresh-at-generation-time status, but explicitly says live inventory is unverified.
- Exact pinned tree counts: 35 branch records, 175 history events, 116 operation requests and 117 operation receipts. Membership counts are 4 participating, 31 unresolved and 0 not-participating.

These are counts in a saved observation, not claims about today's live GitHub branch inventory. The 31 unresolved memberships must not be inferred as active, retired or excluded work. The workspace markdown and index are generated navigation views; they do not replace canonical records, operation receipts or the exact product source pin. The workspace branch's installed-source manifest confirms .1.7; the .1.8 development candidate remains a separate source revision and must not be conflated with this observation.

The .1.7 README at its original integration source still contains pre-integration candidate wording. The .1.8 candidate README explicitly confirms .1.7 is integrated, installed and operationally closed while .1.8 remains an unreleased development candidate. The A.R.C.H repository has no published GitHub releases. Do not infer a public release from main integration.

The .1.7 main product tree does not contain the generated `views/WORKSPACE.md`; that view belongs to the separate `A.R.C.H` workspace branch above. WP04 must validate these distinct identities and use the saved view only as a pinned observation. No A.R.C.H branch or record is modified.

## 4. Existing issue boundaries

All of these issue states were checked at G2:

- **#87 — shared adoption verifier:** open. Incorporate its exact-source, durable evidence and real-adopter requirements into WP04–WP05. Existing synthetic v0.0.0.1 smoke evidence is not a real-adopter qualification.
- **#88 — append-only development snapshots:** open. Preserve the .9.5 snapshot implementation. Use it only for the .1.8 development-only comparison; do not rebuild or broaden it.
- **#89 — historical v0.0.9 adopter workflow:** open. Keep its historical scope. Do not upgrade or modify that adopter; .9.7's .32/.1.7 demonstrations are separate.
- **#81–#86 — Relationship Discoveries:** all open. Preserve the existing bounded .9.6 implementation and issue requirements. No RDL expansion in .9.7.
- **#21 — release tracker:** open. Keep release qualification and publication separate from this implementation. No tag, release or publication is authorized.

## 5. CI and preservation boundaries

The baseline `.github/workflows/test-vault.yml` currently triggers `main` and `work/veraphify-v0.0.9.6`, and hard-codes the expected product version to .9.6. G7 must add the exact .9.7 branch trigger and select the expected version from the triggering/head branch. The product checkout and evidence receipt must use the exact candidate head SHA (for pull requests, use the PR head SHA, not the synthetic merge ref). Keep the separately pinned Vault commit and exact 211-case catalog unchanged.

The baseline Vault case file is blob `77dfdf58dc095129c029a2436714c387a4b42b67`, with exactly 211 unique case IDs. The baseline tree and all 51 tree entries are retained in `baseline-preservation.json`.

## 6. Acceptance and work-package mapping

| Criteria | Assigned scope |
|---|---|
| AC01–AC06 | WP01–WP02: one installation route, task-based requirements, clean OS instructions, dependency clarity, help parity and verification semantics. |
| AC07–AC11 | WP03: exact commit/inventory, shared importer rules, 8 MiB boundary, fail-closed file validation and read-only behavior. |
| AC12–AC16 | WP04: two exact adopters, package/source identity, development-only A.R.C.H snapshot and correct citations. |
| AC17–AC21 | WP05: immutable earlier bytes, transfer digest, independent trust pins, offline replay and cross-platform readback. |
| AC22–AC23 | WP06: agent workflow without guessing; relationships remain distinct from tests or behavior proof. |
| AC24 | WP07–WP08: frozen Vault, historical archives, six laws and API compatibility retained. |

## 7. G2 exit decision

G2 is complete. The approved scope is sufficiently bounded to implement:

1. Implement FEAT-000033.
2. Perform the two real adoption demonstrations for FEAT-000034.
3. Establish durable portable replay for FEAT-000035.
4. Reuse and update FEAT-000036 documentation.
5. Reconcile existing FEAT-000038 and FEAT-000040 statuses only after the .9.7 evidence is attached.
6. Reconcile the six records in the internal catalog at WP08 without changing unrelated identities, records or the separate Provenistem product.

No new database, archive format, MCP server, Graphify producer, RDL expansion, external adopter write, release or advanced qualification is introduced.
