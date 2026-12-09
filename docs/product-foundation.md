# v0.0.9.1 — Product Reconciliation & Foundation

## Product identity

Veraphify is **code memory for each project version**. It preserves exact Graphify evidence, committed source bytes and independently pinned citations so humans and agents can recover what implemented a feature at a particular revision. It is not a graph producer, scheduler, issue manager, AI model, or test-framework distribution.

The current CLI is `veraphifiy.mjs` (historical spelling). Its public operations remain import, verify and lookup. The runtime checkpoint is v0.0.9.1; archive format 1, producer pin, source budget, command semantics and existing historical archive bytes remain unchanged. This checkpoint is not a published release.

## Design and bounded implementation

Six working product responsibilities guide the provisional v0.0.9.x generation: persistent code memory, evidence and verification, graph intelligence, human/agent navigation, development continuity, and universal adoption. They are product design groupings, not new restrictions or mandatory dependencies. Only the first checkpoint is implemented here; future capability proposals are not claims of current functionality.

The authoritative starting points are the [product baseline](https://github.com/vixttha/Veraphify/tree/add4a029312c958a5e126990fc49e802c0112c27) and [reconciled Provenistem catalog](https://github.com/vixttha/Veraphify/blob/45763bc622e0afc637cfb0179a9cc27eaa08fc40/audit/2026-12-09/CATALOG-AUDIT.md). The catalog contains 41 ideas, 44 features (21 product capability records, 23 supporting records), and 78 mapped issues at that pin. The [native catalog validation](https://github.com/vixttha/Veraphify/actions/runs/48286909661) passed on Ubuntu and Windows. The catalog owns ideas/features; this document links rather than copies it.

| Work package | Scope | Acceptance |
| --- | --- | --- |
| Product baseline | Runtime and README identity; preserve all existing interfaces and format | CLI reports v0.0.9.1; existing archive walkthrough and replay succeed; no unrelated runtime change |
| FEAT-000011 | Exact-source evidence | Existing public push workflow and both replay consumers identify source, run and attempt; historical evidence is labeled separately |
| FEAT-000025 | Standalone library navigation | Exact pinned catalog validates; all 85 canonical records and legacy history remain in Provenistem |
| FEAT-000032 | Read-only inventory and source inspection | Native index/identity/relationship controls; inspect recorded exact source paths with specific missing/unavailable diagnostics; no claim that existence proves the evidence assertion |

The source inspection is a scoped engineering check, not a Veraphify runtime dependency or a new release gate. The native library remains independent. Historical reference failures must be reported, not silently rewritten. The check resolves recorded feature source SHAs relative to this repository and idea references relative to their explicit repository. It does not authenticate receipts or establish semantic correctness. The full original catalog remains untouched.

## Continuity

The [reconciled pipeline](https://github.com/vixttha/Veraphify/blob/45763bc622e0afc637cfb0179a9cc27eaa08fc40/audit/2026-12-09/reconciliation.json) assigns all existing records to provisional checkpoints. v0.0.9.2 addresses product/template separation (including the current Vault import and duplicate workspaces); .9.3 archive integrity; .9.4 navigation; .9.5 snapshots and comparison; .9.6 relationship discoveries; .9.7 adoption; .9.8 engineering refinement; .9.9 production readiness. v0.0.10 is reserved for the completed generation. No automatic integration or release is implied.

Use the existing public Test Vault without expanding its case roster. The legacy VIB workspace remains paused. Brand Identity, README HQ, Code Stack and Provenistem remain optional independent engineering tools; do not copy their workspaces into the runtime. Current main still contains historical Vault and Brand Identity copies; do not remove them in this checkpoint. CodeCatch remains unidentified and was not run. No external repository changes or mandatory model, backend or coordination dependency.

## Evidence boundary

The historical [v0.0.9 verification guide](verification.md) refers to its own exact revision and retained run. Do not attribute that evidence to v0.0.9.1. For the present checkpoint use the push workflow at its reviewed commit, including same-attempt Ubuntu and Windows archive replay and the scoped catalog check. A green PR merge-ref run is not a substitute for an exact-head push run. The existing workflow retains its handoff by run and attempt. A candidate pass is not release publication or owner integration approval.
