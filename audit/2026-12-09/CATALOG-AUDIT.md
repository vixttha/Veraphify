# v0.0.9.x catalog reconciliation

Exact product baseline: [`add4a029312c958a5e126990fc49e802c0112c27`](https://github.com/vixttha/Veraphify/tree/add4a029312c958a5e126990fc49e802c0112c27). Catalog baseline: [`9fd31dee822f7aa324a43b7d3b6d2367e4c73648`](https://github.com/vixttha/Veraphify/tree/9fd31dee822f7aa324a43b7d3b6d2367e4c73648). Provenistem .32. This is the continuation of [the prior audit](../2026-12-02/CATALOG-AUDIT.md), not a new product policy.

All 85 canonical records and original legacy tree are retained unchanged. The classifications below describe actual responsibility, not changes to the Provenistem schema or historical lifecycle.

## Product versus support responsibilities

- product: 21
- documentation: 4
- verification: 11
- engineering_tool: 4
- branding: 2
- licensing: 1
- distribution: 1

## Feature-by-feature reconciliation

| Feature | Responsibility | Checkpoint | Source assessment | Finding |
| --- | --- | --- | --- | --- |
| [FEAT-000001](../../features/records/FEAT-000001.json) — Version archive CLI | product | v0.0.9.3 | source_present | CLI import/verify/lookup exists; exact-main fixture run absent; #47 identity and #36–37 adoption proof remain open. |
| [FEAT-000002](../../features/records/FEAT-000002.json) — Canonical project and version identity | product | v0.0.9.3 | source_present | Lowercase key and exact version regex exist; #51 appears partly addressed, verify casing, rename and wrong project on current head. |
| [FEAT-000003](../../features/records/FEAT-000003.json) — Immutable evidence import | product | v0.0.9.3 | source_present | Hard-link publication and byte-equal idempotent retry; concurrency and permissions not newly demonstrated. |
| [FEAT-000004](../../features/records/FEAT-000004.json) — Independent source and archive pins | product | v0.0.9.3 | partial | Source and archive digest checks exist but external pins optional; distinguish integrity-only output from independent verification. |
| [FEAT-000005](../../features/records/FEAT-000005.json) — Physical source citation readback | product | v0.0.9.3 | source_present | Physical line mapping and implementation lookup exist; #49 and #54 require exact regression. |
| [FEAT-000006](../../features/records/FEAT-000006.json) — Archive input and storage safeguards | product | v0.0.9.3 | source_present | 8 MiB source/40 MiB entry budgets, ordinary Git blobs, 0700/0600 creation; preexisting directories and platform semantics need proof. |
| [FEAT-000007](../../features/records/FEAT-000007.json) — Copyable two-version adopter walkthrough | documentation | v0.0.9.7 | historical_evidence | Two-version walkthrough and exact older fixture run present; not current-head or real-adopter proof. |
| [FEAT-000008](../../features/records/FEAT-000008.json) — Cross-platform retained evidence replay | verification | v0.0.9.3 | historical_evidence | Retained Ubuntu/Windows replay documented at 66e822b; attempt binding and artifact expiry gaps remain. |
| [FEAT-000009](../../features/records/FEAT-000009.json) — Six-lane Test Vault catalog | engineering_tool | v0.0.9.8 | paused | Catalog exists; record states 206 cases at its pin; do not expand or claim current count without runner reconciliation. |
| [FEAT-000010](../../features/records/FEAT-000010.json) — Pinned producer build and MCP compatibility | product | v0.0.9.7 | partial | Producer pinned through handoff profile; graph verifier exists. MCP is producer integration, not an implemented Veraphify MCP server. |
| [FEAT-000011](../../features/records/FEAT-000011.json) — Exact-release evidence rule | verification | v0.0.9.1 | documented | Exact release evidence rule exists; not equivalent to release authorization or proof at main. |
| [FEAT-000012](../../features/records/FEAT-000012.json) — Candidate README and reproducible verification guide | documentation | v0.0.9.9 | source_present | README and verification guide exist, but quickstart pins older 66e822b; clarify historical vs current proof. |
| [FEAT-000013](../../features/records/FEAT-000013.json) — Brand inventory and approval checks | branding | v0.0.9.9 | source_present | Brand checks and workspace exist; #46/#52 unresolved and approved artwork not established. |
| [FEAT-000014](../../features/records/FEAT-000014.json) — First-party MIT and imported notices | licensing | v0.0.9.9 | source_present | MIT and imported notices present; #80 prospective transition separate, preserve existing rights. |
| [FEAT-000015](../../features/records/FEAT-000015.json) — Public and local operation | product | v0.0.9.7 | partial | Local CLI and public CI documented; current head lacks direct run, private mode separate. |
| [FEAT-000016](../../features/records/FEAT-000016.json) — Graph-guided implementation brief | product | v0.0.9.4 | not_implemented | No graph-guided brief command; depends on grounded discovery and citation verification. |
| [FEAT-000017](../../features/records/FEAT-000017.json) — Exact-ref comparison and graph discovery | product | v0.0.9.5 | not_implemented | No exact-ref compare command; build on .9.5 snapshots and .9.4 bounded discovery; avoid duplicate index. |
| [FEAT-000018](../../features/records/FEAT-000018.json) — Feature code-to-test and document navigation | product | v0.0.9.4 | partial | Implementation lookup exists, no exposed test/document traversal; distinct from single-version feature enumeration. |
| [FEAT-000019](../../features/records/FEAT-000019.json) — Git mode-aware archive drift checks | product | v0.0.9.3 | partial | Git ls-tree checks regular blob mode but archived entries keep path/bytes, not mode metadata. Preserve format-1 compatibility. |
| [FEAT-000020](../../features/records/FEAT-000020.json) — Optional private execution mode | product | v0.0.9.7 | not_implemented | No dedicated private execution workflow; local use/private storage may already suffice. No private data on public runners. |
| [FEAT-000021](../../features/records/FEAT-000021.json) — Remaining Vault adoption and protocol tests | verification | v0.0.9.8 | paused | Remaining adoption/protocol test proposals retained; do not promote new Vault cases. |
| [FEAT-000022](../../features/records/FEAT-000022.json) — Canonical landing and release publication | distribution | v0.0.9.9 | partial | Default README exists; preview not final publication; owner approval remains required. |
| [FEAT-000023](../../features/records/FEAT-000023.json) — Approved final artwork handoff | branding | v0.0.9.9 | not_implemented | No approved final artwork handoff established. Keep independent from runtime release unless owner requires it. |
| [FEAT-000024](../../features/records/FEAT-000024.json) — Checkpoints and cross-project adoption record | verification | v0.0.9.7 | partial | Adopter records and history exist; scope and exact-source coverage vary. #90–91 context only. |
| [FEAT-000025](../../features/records/FEAT-000025.json) — Standalone ideas and features library | engineering_tool | v0.0.9.1 | source_present | Provenistem .32 permanent branch contains 41 ideas/44 features, native validation needed at current revision. |
| [FEAT-000026](../../features/records/FEAT-000026.json) — Standalone Lydite v0.0.4 template branch | engineering_tool | v0.0.9.2 | historical_evidence | Dedicated Lydite branch exists; preserve original pinned import, no expansion or deletion. |
| [FEAT-000027](../../features/records/FEAT-000027.json) — Checkout-bound archive import | product | v0.0.9.3 | source_present | Checkout-bound Git blob read exists; historical #57 closure, no current negative run. |
| [FEAT-000028](../../features/records/FEAT-000028.json) — Unambiguous archive CLI options | product | v0.0.9.3 | source_present | parseArgs tokens reject repeated options; #60 closed historically; rerun exact selectors. |
| [FEAT-000029](../../features/records/FEAT-000029.json) — Documented archive source and input limits | documentation | v0.0.9.3 | source_present | README states 8 MiB budget, runtime enforces it; pre-generation estimator is FEAT-33. |
| [FEAT-000030](../../features/records/FEAT-000030.json) — Standalone suite completion reconciliation | verification | v0.0.9.8 | paused | Suite completion reconciler exists; #53 remains open; existing harness repair only when needed. |
| [FEAT-000031](../../features/records/FEAT-000031.json) — Vault assertions that isolate their failure condition | verification | v0.0.9.8 | paused | Distinct intended-failure assertion quality; no new Vault case expansion. |
| [FEAT-000032](../../features/records/FEAT-000032.json) — Read-only Provenistem inventory validation | engineering_tool | v0.0.9.1 | partial | Native check and populated records exist; external exact-source path authenticity is not established by schema checks. |
| [FEAT-000033](../../features/records/FEAT-000033.json) — Preflight an adopter map against the import budget | product | v0.0.9.7 | not_implemented | No preflight command; use same inventory accounting as importer, avoid divergent budget. |
| [FEAT-000034](../../features/records/FEAT-000034.json) — Clean-checkout proof for downstream adopters | verification | v0.0.9.7 | not_implemented | Historical fixture/adopter evidence is not current end-to-end real-adopter replay. Use public pinned fixture or already-authorized sources, no external writes. |
| [FEAT-000035](../../features/records/FEAT-000035.json) — Replay evidence beyond the Actions artifact lifetime | verification | v0.0.9.7 | partial | Fresh fixture recipe exists; exact expired bytes not guaranteed. Distinguish reconstruction from behavioral repeat. |
| [FEAT-000036](../../features/records/FEAT-000036.json) — Versioned CLI and archive format reference | documentation | v0.0.9.4 | partial | Help and walkthrough exist; no full versioned format and coordinate reference. |
| [FEAT-000037](../../features/records/FEAT-000037.json) — Graph-guided discovery benchmark | verification | v0.0.9.8 | not_implemented | No controlled benchmark established; optional measurement, not release gate. |
| [FEAT-000038](../../features/records/FEAT-000038.json) — Typed citation coordinate contract | product | v0.0.9.3 | partial | Physical mapping exists; typed coordinate contract not exposed consistently, #49. |
| [FEAT-000039](../../features/records/FEAT-000039.json) — First-party Veraphify mechanical proof across Lydite languages | verification | v0.0.9.8 | paused | 14-language proof plan retained; frozen library, use only existing applicable cases. |
| [FEAT-000040](../../features/records/FEAT-000040.json) — Concurrent archive publication and readback proof | verification | v0.0.9.3 | not_implemented | Atomic link source exists, no independent actual-overlap test established. |
| [FEAT-000041](../../features/records/FEAT-000041.json) — Standalone runtime and scoped template consumption | product | v0.0.9.2 | partial | Main imports Test Vault parser and profile, 38 Vault/18 Brand files on main. PR #73 moves import to lib, not merged; inspect against current main. |
| [FEAT-000042](../../features/records/FEAT-000042.json) — Relationship Discoveries library | product | v0.0.9.6 | not_implemented | Relationship Discoveries not exposed; #81–86 are requirements not six separate features. |
| [FEAT-000043](../../features/records/FEAT-000043.json) — Append-only development graph snapshots | product | v0.0.9.5 | not_implemented | Archive key is project+version, conflicting same-version bytes rejected. History workspace is separate, not general snapshot CLI. |
| [FEAT-000044](../../features/records/FEAT-000044.json) — Read-only single-version agent workflow | product | v0.0.9.4 | partial | Lookup requires known feature ID; no enumerate/search workflow. README discovery marker does not prove archive navigation. |

## Idea-by-idea reconciliation

| Idea | Responsibility | Checkpoint | Related features | Finding |
| --- | --- | --- | --- | --- |
| [IDEA-000001](../../ideas/records/IDEA-000001.json) — Graph-guided change planning | product | v0.0.9.4 | FEAT-000016 | Planning brief distinct from evidence retrieval; combine discovery path. |
| [IDEA-000002](../../ideas/records/IDEA-000002.json) — Coverage across feature boundaries | verification | v0.0.9.8 | FEAT-000009, FEAT-000016, FEAT-000021, FEAT-000031, FEAT-000039 | Coverage across boundaries complements implementation brief, Vault expansion paused. |
| [IDEA-000003](../../ideas/records/IDEA-000003.json) — Compare candidate and baseline graphs | product | v0.0.9.5 | FEAT-000017, FEAT-000043 | Compare two pinned snapshots; distinguish immutable storage from comparison. |
| [IDEA-000004](../../ideas/records/IDEA-000004.json) — Measure graph-guided discovery | verification | v0.0.9.8 | FEAT-000037 | Benchmark measures benefit, not proof of correctness. |
| [IDEA-000005](../../ideas/records/IDEA-000005.json) — Index graphs by project, branch, and version | product | v0.0.9.4 | FEAT-000017, FEAT-000044 | Single-version discovery first; broader indexing belongs with comparison. |
| [IDEA-000006](../../ideas/records/IDEA-000006.json) — Feature-to-code-and-test navigation | product | v0.0.9.4 | FEAT-000005, FEAT-000018, FEAT-000044 | Existing implementation citations distinct from test/doc traversal. |
| [IDEA-000007](../../ideas/records/IDEA-000007.json) — Reproducible document discovery | product | v0.0.9.4 | FEAT-000018 | Document discovery belongs with navigation, not README authoring. |
| [IDEA-000008](../../ideas/records/IDEA-000008.json) — Detect Git-mode archive drift | product | v0.0.9.3 | FEAT-000003, FEAT-000019 | Mode-only drift is not byte drift; preserve old format. |
| [IDEA-000009](../../ideas/records/IDEA-000009.json) — Publish evidence as one immutable unit | product | v0.0.9.3 | FEAT-000003, FEAT-000004, FEAT-000008, FEAT-000035, FEAT-000040 | One immutable unit; separate durable evidence and concurrent proof. |
| [IDEA-000010](../../ideas/records/IDEA-000010.json) — Preserve evidence through repository renames | product | v0.0.9.3 | FEAT-000002, FEAT-000024 | Rename continuity needs stable identity/aliases, not slug-only substitution. |
| [IDEA-000011](../../ideas/records/IDEA-000011.json) — Make a clean checkout enough to build and replay | product | v0.0.9.7 | FEAT-000001, FEAT-000007, FEAT-000033, FEAT-000034 | Clean checkout is adoption outcome; fixture and real proof distinct. |
| [IDEA-000012](../../ideas/records/IDEA-000012.json) — Avoid stale source and misleading green checkout results | verification | v0.0.9.3 | FEAT-000008, FEAT-000011, FEAT-000017, FEAT-000027 | Exact source/run pins prevent stale green evidence. |
| [IDEA-000013](../../ideas/records/IDEA-000013.json) — Separate version namespaces | product | v0.0.9.3 | FEAT-000002, FEAT-000027, FEAT-000028, FEAT-000043 | Finalized namespace distinct from development source revisions. |
| [IDEA-000014](../../ideas/records/IDEA-000014.json) — Tie decisions to inspected evidence | verification | v0.0.9.1 | FEAT-000011, FEAT-000016, FEAT-000025, FEAT-000032 | Evidence informs decisions, not automatic authority. |
| [IDEA-000015](../../ideas/records/IDEA-000015.json) — Support explicit public, local, and private execution modes | product | v0.0.9.7 | FEAT-000015, FEAT-000020, FEAT-000041 | Optional modes; independence, no public private data. |
| [IDEA-000016](../../ideas/records/IDEA-000016.json) — Finish and retain the named Vault coverage | engineering_tool | v0.0.9.8 | FEAT-000009, FEAT-000021, FEAT-000026, FEAT-000030, FEAT-000031, FEAT-000039 | Retain existing Vault; freeze expansion. |
| [IDEA-000017](../../ideas/records/IDEA-000017.json) — Harden citation and archive boundaries | product | v0.0.9.3 | FEAT-000005, FEAT-000006, FEAT-000038 | Archive/citation guard common to all future discovery. |
| [IDEA-000018](../../ideas/records/IDEA-000018.json) — Recognize correct MCP failure categories | verification | v0.0.9.7 | FEAT-000010, FEAT-000021 | Producer protocol errors, not new Veraphify server. |
| [IDEA-000019](../../ideas/records/IDEA-000019.json) — Make PR and release evidence independently reviewable | verification | v0.0.9.9 | FEAT-000008, FEAT-000011, FEAT-000022, FEAT-000035 | Exact release provenance, no premature release claim. |
| [IDEA-000020](../../ideas/records/IDEA-000020.json) — Align the default README and its adoption trail | documentation | v0.0.9.9 | FEAT-000012, FEAT-000022, FEAT-000036 | README output only; no workspace copying. |
| [IDEA-000021](../../ideas/records/IDEA-000021.json) — Finish the product artwork when approved | branding | v0.0.9.9 | FEAT-000013, FEAT-000023 | Draft inventory distinct from owner-approved final asset. |
| [IDEA-000022](../../ideas/records/IDEA-000022.json) — Finish the reuse and contribution handoff | licensing | v0.0.9.9 | FEAT-000014, FEAT-000022 | Existing rights preserved; prospective transition needs authority. |
| [IDEA-000023](../../ideas/records/IDEA-000023.json) — Make downstream adoption claims exact | verification | v0.0.9.7 | FEAT-000024, FEAT-000034 | Adopter proof must name actual tested behavior. |
| [IDEA-000024](../../ideas/records/IDEA-000024.json) — Preserve release checks across workflow ref changes | verification | v0.0.9.2 | FEAT-000011, FEAT-000022, FEAT-000041 | Workflow ref changes must preserve legitimate PR validation; no added gates. |
| [IDEA-000025](../../ideas/records/IDEA-000025.json) — Use retained evidence to recover a review session | product | v0.0.9.4 | FEAT-000035, FEAT-000044 | Recover session through exact archived evidence; no mandatory VIB. |
| [IDEA-000026](../../ideas/records/IDEA-000026.json) — Keep the upstream Vault template separately reproducible | engineering_tool | v0.0.9.2 | FEAT-000026, FEAT-000041 | Separate Vault workspace from runtime; preserve pins. |
| [IDEA-000027](../../ideas/records/IDEA-000027.json) — Make archive selection explicit at the command boundary | product | v0.0.9.3 | FEAT-000001, FEAT-000027, FEAT-000028 | Explicit selectors, no ambiguous archive selection. |
| [IDEA-000028](../../ideas/records/IDEA-000028.json) — Give adopters the archive budget before graph generation | product | v0.0.9.7 | FEAT-000006, FEAT-000029, FEAT-000033 | Preflight and runtime share budget; documentation not preflight. |
| [IDEA-000029](../../ideas/records/IDEA-000029.json) — Require complete runner verdicts for standalone replay | verification | v0.0.9.8 | FEAT-000008, FEAT-000030 | Complete runner verdict, not pass-line count. |
| [IDEA-000030](../../ideas/records/IDEA-000030.json) — Prove the workflow on real downstream checkouts | verification | v0.0.9.7 | FEAT-000024, FEAT-000034 | Real downstream vs disposable fixture; no cross-repo writes. |
| [IDEA-000031](../../ideas/records/IDEA-000031.json) — Prove that each named Vault assertion detects its intended regression | verification | v0.0.9.8 | FEAT-000031 | Prove intended guard with isolated negative; no expanded roster. |
| [IDEA-000032](../../ideas/records/IDEA-000032.json) — Validate Provenistem records and evidence links from a clean checkout | engineering_tool | v0.0.9.1 | FEAT-000025, FEAT-000032 | Native catalog validation vs actual external evidence verification. |
| [IDEA-000033](../../ideas/records/IDEA-000033.json) — Preserve replayable release evidence after artifact expiry | verification | v0.0.9.7 | FEAT-000035 | Distinguish exact replay from fresh reconstruction. |
| [IDEA-000034](../../ideas/records/IDEA-000034.json) — Give integrators a versioned CLI and archive reference | documentation | v0.0.9.4 | FEAT-000036, FEAT-000044 | Reference is navigation support, not second CLI. |
| [IDEA-000035](../../ideas/records/IDEA-000035.json) — Make producer and physical Git citation coordinates explicit | product | v0.0.9.3 | FEAT-000038 | Typed producer vs physical coordinate contract. |
| [IDEA-000036](../../ideas/records/IDEA-000036.json) — Give each runtime an independently observable Veraphify job | verification | v0.0.9.8 | FEAT-000039 | Runtime jobs are proof, not customer feature; freeze expansion. |
| [IDEA-000037](../../ideas/records/IDEA-000037.json) — Observe archive consistency while callers overlap | verification | v0.0.9.3 | FEAT-000040, FEAT-000043 | Concurrent final archive proof distinct from snapshot feature. |
| [IDEA-000038](../../ideas/records/IDEA-000038.json) — Independent product and template workspaces | product | v0.0.9.2 | FEAT-000041 | Runtime independence; templates retained in own branches. |
| [IDEA-000039](../../ideas/records/IDEA-000039.json) — Retain version-bound relationship discoveries | product | v0.0.9.6 | FEAT-000042 | Persistent discovery observations, not automatic verified claims. |
| [IDEA-000040](../../ideas/records/IDEA-000040.json) — Preserve development graph snapshots separately | product | v0.0.9.5 | FEAT-000043 | Append-only development snapshots independent of final archives. |
| [IDEA-000041](../../ideas/records/IDEA-000041.json) — Agent-ready discovery within one selected archive | product | v0.0.9.4 | FEAT-000044 | Bounded discovery inside one selected archive, no multi-version search prerequisite. |

## Pipeline — one primary checkpoint per record

| Checkpoint | Feature count | Feature IDs |
| --- | ---: | --- |
| v0.0.9.1 | 3 | 011, 025, 032 |
| v0.0.9.2 | 2 | 026, 041 |
| v0.0.9.3 | 13 | 001, 002, 003, 004, 005, 006, 008, 019, 027, 028, 029, 038, 040 |
| v0.0.9.4 | 4 | 016, 018, 036, 044 |
| v0.0.9.5 | 2 | 017, 043 |
| v0.0.9.6 | 1 | 042 |
| v0.0.9.7 | 8 | 007, 010, 015, 020, 024, 033, 034, 035 |
| v0.0.9.8 | 6 | 009, 021, 030, 031, 037, 039 |
| v0.0.9.9 | 5 | 012, 013, 014, 022, 023 |

v0.0.10 remains final integration/publication subject to owner approval. Existing Vault checks only; paused expansion and unapproved artwork/licensing are not artificial product blockers.

## Architecture

- **A1 Runtime coupled to Vault** (confirmed): veraphifiy.mjs:5–9; test-vault/javascript/inspect-evidence.mjs:5–8. Extract existing production parser/profile without copying whole test tooling; reuse PR #73 after rebasing/review; .9.2.
- **A2 Workspace duplication** (confirmed): main tree: 38 test-vault files, 18 brand-identity files. Keep existing permanent refs and history; remove only redundant workspace copies in approved product candidate .9.2.
- **A3 CI triggers target old branch names** (confirmed): main:.github/workflows/test-vault.yml. Align product and permanent Vault checkout pins/triggers without adding mandatory gates; .9.2.
- **A4 Documentation parity is not runtime proof** (confirmed): main:.github/workflows/engineering-laws.yml; docs/verification.md. Keep six owner laws; reduce repeated generated prose only if exact parity remains; no new enforcement; .9.2/.9.9.
- **A5 Independent pins optional** (confirmed): veraphifiy.mjs:164–185. Keep integrity-only mode useful but label trust boundary; do not force external services; .9.3.
- **A6 Archive key cannot store multiple candidate SHAs** (confirmed): veraphifiy.mjs:19–31,125–161. Separate append-only snapshot namespace with backward compatibility; .9.5.
- **A7 No feature enumeration** (confirmed): veraphifiy.mjs:164–188. Add bounded read-only discovery before broader graph comparison; .9.4.
- **A8 Source-size and fixed producer constraints** (design_tradeoff): veraphifiy.mjs:12–17,44–80; test-vault/javascript/inspect-evidence.mjs:5–8. Keep safety limits; add transparent preflight and evaluate compatible producer versions; no unbounded ingestion; .9.7.
- **A9 Old preview evidence not current main evidence** (confirmed): README.md; docs/verification.md. Preserve 66e822b historical proof and obtain exact candidate tests; no implied release; .9.9.

## Issues

All 78 issues have catalog references. Historical closures remain historical; open items stay open. #77/#69 are owner decisions; #90–91 are adopter context; #82–86 are acceptance requirements of FEAT-42. Full links, current state and dispositions: [reconciliation.json](reconciliation.json).

## Missing concepts

Existing identities cover the identified gaps; use the relevant feature acceptance work rather than create duplicates.

- Repository rename/transfer continuity: FEAT-000002, IDEA-000010 — Expand design at .9.3, no new identity record.
- Integrity-only vs independently pinned verification: FEAT-000004, FEAT-000042, FEAT-000044 — Explicit result semantics, no mandatory pin policy on ordinary read.
- Public/private archive handling and retention: FEAT-000006, FEAT-000020, FEAT-000035, FEAT-000043 — Specify storage boundary, expiry and retention; no forced upload.
- Compatibility and source budget preflight: FEAT-000010, FEAT-000019, FEAT-000033, FEAT-000036 — Document version compatibility and consistent budgets.

## CodeCatch

Blocked: exact tool identity not established. No scanner execution claimed. Static findings above are independent of that tool.

No new enforcement, external dependencies, release or main changes. The audit is bounded; runtime acceptance and current exact-source evidence must be demonstrated in the appropriate checkpoint.
