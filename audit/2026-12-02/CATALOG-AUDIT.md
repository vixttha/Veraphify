# Veraphify catalog reconciliation — 2026-12-02

Pinned baseline: `26dd39f516a0f4a138e5337d77b2dbac3c8fe9e9`. All 37 original ideas and 40 original features inspected for semantic scope, relationships and acceptance criteria. No original canonical record changed. Historical verification is not current verification. No feature implementation, issue closure, approval, or release asserted.

## Existing ideas

| ID | Title | Review disposition |
| --- | --- | --- |
| [IDEA-000001](../../ideas/records/IDEA-000001.json) | Graph-guided change planning | Retain graph-guided planning; linked feature brief not complete. |
| [IDEA-000002](../../ideas/records/IDEA-000002.json) | Coverage across feature boundaries | Retain coverage idea; existing Vault scope paused. |
| [IDEA-000003](../../ideas/records/IDEA-000003.json) | Compare candidate and baseline graphs | Retain exact revision comparison; link development snapshots. |
| [IDEA-000004](../../ideas/records/IDEA-000004.json) | Measure graph-guided discovery | Retain measurement idea; benchmark proposal. |
| [IDEA-000005](../../ideas/records/IDEA-000005.json) | Index graphs by project, branch, and version | Retain graph discovery; distinguish bounded single-version workflow. |
| [IDEA-000006](../../ideas/records/IDEA-000006.json) | Feature-to-code-and-test navigation | Retain code/test navigation; linked implemented lookup is partial. |
| [IDEA-000007](../../ideas/records/IDEA-000007.json) | Reproducible document discovery | Retain documentation navigation; linked feature proposal. |
| [IDEA-000008](../../ideas/records/IDEA-000008.json) | Detect Git-mode archive drift | Retain mode-aware drift; existing archive immutability is partial. |
| [IDEA-000009](../../ideas/records/IDEA-000009.json) | Publish evidence as one immutable unit | Retain immutable evidence; development snapshots must not overwrite final archives. |
| [IDEA-000010](../../ideas/records/IDEA-000010.json) | Preserve evidence through repository renames | Retain repo identity/rename; reconcile open evidence and casing issues. |
| [IDEA-000011](../../ideas/records/IDEA-000011.json) | Make a clean checkout enough to build and replay | Retain clean checkout; real adopter proof separate. |
| [IDEA-000012](../../ideas/records/IDEA-000012.json) | Avoid stale source and misleading green checkout results | Retain exact checkouts and run evidence; no inference from green checks. |
| [IDEA-000013](../../ideas/records/IDEA-000013.json) | Separate version namespaces | Retain namespace separation; development snapshot identity extends scope. |
| [IDEA-000014](../../ideas/records/IDEA-000014.json) | Tie decisions to inspected evidence | Retain evidence-backed decisions; library entries not authority. |
| [IDEA-000015](../../ideas/records/IDEA-000015.json) | Support explicit public, local, and private execution modes | Retain optional execution modes; no private runner claim. |
| [IDEA-000016](../../ideas/records/IDEA-000016.json) | Finish and retain the named Vault coverage | Retain Vault coverage plan; expansion paused. |
| [IDEA-000017](../../ideas/records/IDEA-000017.json) | Harden citation and archive boundaries | Retain archive/citation integrity; reconcile outstanding defects. |
| [IDEA-000018](../../ideas/records/IDEA-000018.json) | Recognize correct MCP failure categories | Retain protocol failure categories; upstream Graphify boundary distinct. |
| [IDEA-000019](../../ideas/records/IDEA-000019.json) | Make PR and release evidence independently reviewable | Retain independent release proof; no release claim. |
| [IDEA-000020](../../ideas/records/IDEA-000020.json) | Align the default README and its adoption trail | Retain README alignment; scoped outputs only. |
| [IDEA-000021](../../ideas/records/IDEA-000021.json) | Finish the product artwork when approved | Retain artwork idea; approval and validation separate. |
| [IDEA-000022](../../ideas/records/IDEA-000022.json) | Finish the reuse and contribution handoff | Retain reuse terms; #80 prospective rights review. |
| [IDEA-000023](../../ideas/records/IDEA-000023.json) | Make downstream adoption claims exact | Retain exact adopter claims; #90–91 context only. |
| [IDEA-000024](../../ideas/records/IDEA-000024.json) | Preserve release checks across workflow ref changes | Retain ref/trigger proof; no automatic enforcement. |
| [IDEA-000025](../../ideas/records/IDEA-000025.json) | Use retained evidence to recover a review session | Retain session recovery; bounded agent workflow complements. |
| [IDEA-000026](../../ideas/records/IDEA-000026.json) | Keep the upstream Vault template separately reproducible | Retain standalone Vault; expansion paused. |
| [IDEA-000027](../../ideas/records/IDEA-000027.json) | Make archive selection explicit at the command boundary | Retain explicit archive selection; historical tests not current proof. |
| [IDEA-000028](../../ideas/records/IDEA-000028.json) | Give adopters the archive budget before graph generation | Retain input budgets; preflight distinct. |
| [IDEA-000029](../../ideas/records/IDEA-000029.json) | Require complete runner verdicts for standalone replay | Retain full verdicts; historical evidence separate. |
| [IDEA-000030](../../ideas/records/IDEA-000030.json) | Prove the workflow on real downstream checkouts | Retain real adopter proof; #87 and #90–91. |
| [IDEA-000031](../../ideas/records/IDEA-000031.json) | Prove that each named Vault assertion detects its intended regression | Retain isolated regression intent; expansion paused. |
| [IDEA-000032](../../ideas/records/IDEA-000032.json) | Validate Provenistem records and evidence links from a clean checkout | Retain catalog checks; native structure passed, external evidence not authenticated. |
| [IDEA-000033](../../ideas/records/IDEA-000033.json) | Preserve replayable release evidence after artifact expiry | Retain durable replay; #87 reinforces. |
| [IDEA-000034](../../ideas/records/IDEA-000034.json) | Give integrators a versioned CLI and archive reference | Retain versioned reference; agent workflow complements. |
| [IDEA-000035](../../ideas/records/IDEA-000035.json) | Make producer and physical Git citation coordinates explicit | Retain physical coordinate contract; #49 remains open. |
| [IDEA-000036](../../ideas/records/IDEA-000036.json) | Give each runtime an independently observable Veraphify job | Retain independently observable runtime jobs; expansion paused. |
| [IDEA-000037](../../ideas/records/IDEA-000037.json) | Observe archive consistency while callers overlap | Retain concurrent archive testing; development snapshots distinct. |

## Existing features

| ID | Title | Historical migration state | Review disposition |
| --- | --- | --- | --- |
| [FEAT-000001](../../features/records/FEAT-000001.json) | Version archive CLI | implemented | Exact import/verify/lookup remains foundational; reconcile #36–37 and #47. |
| [FEAT-000002](../../features/records/FEAT-000002.json) | Canonical project and version identity | implemented | Identity is implemented historically; reconcile #47, #51 and #61. |
| [FEAT-000003](../../features/records/FEAT-000003.json) | Immutable evidence import | implemented | Immutable final archives; preserve bytes while designing development snapshots. |
| [FEAT-000004](../../features/records/FEAT-000004.json) | Independent source and archive pins | implemented | Independent digest pins are foundational for discovery; historical proof only. |
| [FEAT-000005](../../features/records/FEAT-000005.json) | Physical source citation readback | implemented | Review physical Git coordinate issue #49 and related typed contract. |
| [FEAT-000006](../../features/records/FEAT-000006.json) | Archive input and storage safeguards | implemented | Review archive safeguards, permissions #50 and size bounds. |
| [FEAT-000007](../../features/records/FEAT-000007.json) | Copyable two-version adopter walkthrough | implemented | Two-version fixture proof is not real adopter qualification. |
| [FEAT-000008](../../features/records/FEAT-000008.json) | Cross-platform retained evidence replay | implemented | Review attempt binding #18, artifact retention #2, and durable replay. |
| [FEAT-000009](../../features/records/FEAT-000009.json) | Six-lane Test Vault catalog | implemented | Catalog count is historical; expansion paused. Preserve named cases. |
| [FEAT-000010](../../features/records/FEAT-000010.json) | Pinned producer build and MCP compatibility | implemented | Pinned upstream producer; do not infer Graphify MCP is Veraphify MCP. |
| [FEAT-000011](../../features/records/FEAT-000011.json) | Exact-release evidence rule | implemented | Exact-release rule is not release authorization; #21 remains open. |
| [FEAT-000012](../../features/records/FEAT-000012.json) | Candidate README and reproducible verification guide | implemented | Historical candidate docs; compare against actual main before closure. |
| [FEAT-000013](../../features/records/FEAT-000013.json) | Brand inventory and approval checks | implemented | Brand validation separate from artwork approval; #46, #52 remain open. |
| [FEAT-000014](../../features/records/FEAT-000014.json) | First-party MIT and imported notices | implemented | Historical MIT terms; prospective #80 is separate and must preserve rights. |
| [FEAT-000015](../../features/records/FEAT-000015.json) | Public and local operation | implemented | Public and local behavior historically supported; private execution distinct. |
| [FEAT-000016](../../features/records/FEAT-000016.json) | Graph-guided implementation brief | proposed | Useful graph-guided brief; depends on clear source citations, not graph assertions. |
| [FEAT-000017](../../features/records/FEAT-000017.json) | Exact-ref comparison and graph discovery | proposed | Cross-version comparison is broader than current single-version agent workflow. |
| [FEAT-000018](../../features/records/FEAT-000018.json) | Feature code-to-test and document navigation | proposed | Test and documentation navigation is broader than exact implementation lookup. |
| [FEAT-000019](../../features/records/FEAT-000019.json) | Git mode-aware archive drift checks | proposed | Mode-aware drift proposal; separate from content integrity. |
| [FEAT-000020](../../features/records/FEAT-000020.json) | Optional private execution mode | proposed | Private mode optional, not a current deployment. |
| [FEAT-000021](../../features/records/FEAT-000021.json) | Remaining Vault adoption and protocol tests | planned | Existing planned Vault expansion; paused by owner, retain scope. |
| [FEAT-000022](../../features/records/FEAT-000022.json) | Canonical landing and release publication | planned | Canonical release/publication remains separately authorized; #21–22. |
| [FEAT-000023](../../features/records/FEAT-000023.json) | Approved final artwork handoff | planned | Owner-approved artwork handoff not established by inventory test. |
| [FEAT-000024](../../features/records/FEAT-000024.json) | Checkpoints and cross-project adoption record | planned | Adopter tracking; #90–91 are evidence, not upstream release. |
| [FEAT-000025](../../features/records/FEAT-000025.json) | Standalone ideas and features library | implemented | Library migration validated at pinned baseline; current expansion must validate again. |
| [FEAT-000026](../../features/records/FEAT-000026.json) | Standalone Lydite v0.0.4 template branch | implemented | Historical exact Lydite import; keep branch and evidence, no expansion. |
| [FEAT-000027](../../features/records/FEAT-000027.json) | Checkout-bound archive import | implemented | Historical checkout binding; do not infer current regression qualification. |
| [FEAT-000028](../../features/records/FEAT-000028.json) | Unambiguous archive CLI options | implemented | Historical selector safeguards; preserve existing behavior. |
| [FEAT-000029](../../features/records/FEAT-000029.json) | Documented archive source and input limits | implemented | Existing documented archive budget; preflight distinct. |
| [FEAT-000030](../../features/records/FEAT-000030.json) | Standalone suite completion reconciliation | implemented | Historical suite reconciliation; #53 remains open; no expansion. |
| [FEAT-000031](../../features/records/FEAT-000031.json) | Vault assertions that isolate their failure condition | proposed | Existing regression-quality proposal; paused Vault expansion. |
| [FEAT-000032](../../features/records/FEAT-000032.json) | Read-only Provenistem inventory validation | proposed | Catalog structural validation passed at migration baseline; source-link authenticity separate. |
| [FEAT-000033](../../features/records/FEAT-000033.json) | Preflight an adopter map against the import budget | proposed | Distinct pre-generation budget check; not implemented by documentation. |
| [FEAT-000034](../../features/records/FEAT-000034.json) | Clean-checkout proof for downstream adopters | proposed | Real adopter proof proposal; #87 and #90–91 inform scope, not automatic completion. |
| [FEAT-000035](../../features/records/FEAT-000035.json) | Replay evidence beyond the Actions artifact lifetime | proposed | Durable replay proposal; #87 reinforces need. |
| [FEAT-000036](../../features/records/FEAT-000036.json) | Versioned CLI and archive format reference | proposed | Versioned CLI reference complements bounded agent orientation. |
| [FEAT-000037](../../features/records/FEAT-000037.json) | Graph-guided discovery benchmark | proposed | Benchmark remains separate from product correctness. |
| [FEAT-000038](../../features/records/FEAT-000038.json) | Typed citation coordinate contract | proposed | Typed coordinate proposal; distinguish physical Git lines from producer offsets. |
| [FEAT-000039](../../features/records/FEAT-000039.json) | First-party Veraphify mechanical proof across Lydite languages | planned | 14-language proof plan retained; paused expansion. |
| [FEAT-000040](../../features/records/FEAT-000040.json) | Concurrent archive publication and readback proof | planned | Concurrency proposal for finalized archives; related but distinct from development snapshots. |

## New captures

Four new ideas and four proposed features. See [new-records.json](new-records.json) and the [pinned issue snapshot](issue-sources.json). No decision-bearing states, priority scores or release membership were asserted.

## Issue reconciliation

All 78 issues accounted for: 58 have existing direct catalog references; 20 required disposition. #77 remains an authority record, not a product feature. #90–91 are adopter evidence; #80 is prospective licensing review. #87 extends existing proof proposals. #63–69 are related architecture/owner-rule obligations; #81–86 define one discovery capability with five design contracts.

| Issue | State | Record IDs | Disposition |
| --- | --- | --- | --- |
| [#1](https://github.com/vixttha/Veraphify/issues/1) | open | FEAT-000009, IDEA-000016 | Existing linked obligation; inspect current evidence before closure. |
| [#2](https://github.com/vixttha/Veraphify/issues/2) | open | FEAT-000008, IDEA-000009, IDEA-000019, IDEA-000033 | Existing linked obligation; inspect current evidence before closure. |
| [#3](https://github.com/vixttha/Veraphify/issues/3) | closed | FEAT-000003, IDEA-000009 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#4](https://github.com/vixttha/Veraphify/issues/4) | closed | FEAT-000010 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#5](https://github.com/vixttha/Veraphify/issues/5) | closed | FEAT-000010 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#6](https://github.com/vixttha/Veraphify/issues/6) | closed | FEAT-000010 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#7](https://github.com/vixttha/Veraphify/issues/7) | closed | FEAT-000010 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#8](https://github.com/vixttha/Veraphify/issues/8) | closed | FEAT-000010 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#9](https://github.com/vixttha/Veraphify/issues/9) | closed | FEAT-000015, IDEA-000012, IDEA-000024 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#10](https://github.com/vixttha/Veraphify/issues/10) | closed | FEAT-000009 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#11](https://github.com/vixttha/Veraphify/issues/11) | closed | FEAT-000010 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#12](https://github.com/vixttha/Veraphify/issues/12) | closed | FEAT-000009 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#13](https://github.com/vixttha/Veraphify/issues/13) | open | FEAT-000009, IDEA-000016 | Existing linked obligation; inspect current evidence before closure. |
| [#14](https://github.com/vixttha/Veraphify/issues/14) | closed | FEAT-000009, FEAT-000030, IDEA-000029 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#15](https://github.com/vixttha/Veraphify/issues/15) | open | FEAT-000021, IDEA-000002, IDEA-000016 | Existing linked obligation; inspect current evidence before closure. |
| [#16](https://github.com/vixttha/Veraphify/issues/16) | closed | FEAT-000010 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#17](https://github.com/vixttha/Veraphify/issues/17) | open | IDEA-000010 | Existing linked obligation; inspect current evidence before closure. |
| [#18](https://github.com/vixttha/Veraphify/issues/18) | open | FEAT-000008, IDEA-000012, IDEA-000019 | Existing linked obligation; inspect current evidence before closure. |
| [#19](https://github.com/vixttha/Veraphify/issues/19) | closed | FEAT-000009 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#20](https://github.com/vixttha/Veraphify/issues/20) | closed | FEAT-000010, IDEA-000017 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#21](https://github.com/vixttha/Veraphify/issues/21) | open | FEAT-000011, FEAT-000022, FEAT-000035, IDEA-000019, IDEA-000033 | Existing linked obligation; inspect current evidence before closure. |
| [#22](https://github.com/vixttha/Veraphify/issues/22) | open | FEAT-000012, FEAT-000022, IDEA-000020 | Existing linked obligation; inspect current evidence before closure. |
| [#23](https://github.com/vixttha/Veraphify/issues/23) | open | FEAT-000022, IDEA-000010 | Existing linked obligation; inspect current evidence before closure. |
| [#24](https://github.com/vixttha/Veraphify/issues/24) | open | FEAT-000015, IDEA-000020, IDEA-000024 | Existing linked obligation; inspect current evidence before closure. |
| [#25](https://github.com/vixttha/Veraphify/issues/25) | open | FEAT-000022, IDEA-000010, IDEA-000020, IDEA-000024 | Existing linked obligation; inspect current evidence before closure. |
| [#26](https://github.com/vixttha/Veraphify/issues/26) | open | FEAT-000013, FEAT-000023, IDEA-000021 | Existing linked obligation; inspect current evidence before closure. |
| [#27](https://github.com/vixttha/Veraphify/issues/27) | open | FEAT-000024, FEAT-000034, IDEA-000023, IDEA-000030 | Existing linked obligation; inspect current evidence before closure. |
| [#28](https://github.com/vixttha/Veraphify/issues/28) | open | FEAT-000010, FEAT-000021, IDEA-000018 | Existing linked obligation; inspect current evidence before closure. |
| [#29](https://github.com/vixttha/Veraphify/issues/29) | open | FEAT-000014, FEAT-000022, IDEA-000022 | Existing linked obligation; inspect current evidence before closure. |
| [#30](https://github.com/vixttha/Veraphify/issues/30) | closed | FEAT-000008 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#31](https://github.com/vixttha/Veraphify/issues/31) | closed | FEAT-000010, IDEA-000017 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#32](https://github.com/vixttha/Veraphify/issues/32) | closed | FEAT-000008 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#33](https://github.com/vixttha/Veraphify/issues/33) | closed | FEAT-000009 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#34](https://github.com/vixttha/Veraphify/issues/34) | closed | FEAT-000008, FEAT-000011, IDEA-000012, IDEA-000019 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#35](https://github.com/vixttha/Veraphify/issues/35) | open | FEAT-000024, IDEA-000013 | Existing linked obligation; inspect current evidence before closure. |
| [#36](https://github.com/vixttha/Veraphify/issues/36) | open | FEAT-000001, FEAT-000007, FEAT-000015, IDEA-000011 | Existing linked obligation; inspect current evidence before closure. |
| [#37](https://github.com/vixttha/Veraphify/issues/37) | open | FEAT-000001, FEAT-000007, IDEA-000006, IDEA-000011 | Existing linked obligation; inspect current evidence before closure. |
| [#38](https://github.com/vixttha/Veraphify/issues/38) | closed | FEAT-000008 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#39](https://github.com/vixttha/Veraphify/issues/39) | closed | FEAT-000009 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#40](https://github.com/vixttha/Veraphify/issues/40) | closed | FEAT-000008 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#41](https://github.com/vixttha/Veraphify/issues/41) | closed | FEAT-000014 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#42](https://github.com/vixttha/Veraphify/issues/42) | closed | FEAT-000003, FEAT-000004, FEAT-000008, IDEA-000009 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#43](https://github.com/vixttha/Veraphify/issues/43) | closed | FEAT-000005, FEAT-000010, IDEA-000017 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#44](https://github.com/vixttha/Veraphify/issues/44) | closed | FEAT-000006, IDEA-000017 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#45](https://github.com/vixttha/Veraphify/issues/45) | closed | FEAT-000008, FEAT-000011, IDEA-000012, IDEA-000019, IDEA-000024 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#46](https://github.com/vixttha/Veraphify/issues/46) | open | FEAT-000013, FEAT-000023, IDEA-000021 | Existing linked obligation; inspect current evidence before closure. |
| [#47](https://github.com/vixttha/Veraphify/issues/47) | open | FEAT-000001, FEAT-000002, FEAT-000004, IDEA-000013 | Existing linked obligation; inspect current evidence before closure. |
| [#49](https://github.com/vixttha/Veraphify/issues/49) | open | FEAT-000005, FEAT-000038, IDEA-000017, IDEA-000035 | Existing linked obligation; inspect current evidence before closure. |
| [#50](https://github.com/vixttha/Veraphify/issues/50) | open | FEAT-000006, IDEA-000017 | Existing linked obligation; inspect current evidence before closure. |
| [#51](https://github.com/vixttha/Veraphify/issues/51) | open | FEAT-000002, IDEA-000010, IDEA-000017 | Existing linked obligation; inspect current evidence before closure. |
| [#52](https://github.com/vixttha/Veraphify/issues/52) | open | FEAT-000013, FEAT-000023, IDEA-000021 | Existing linked obligation; inspect current evidence before closure. |
| [#53](https://github.com/vixttha/Veraphify/issues/53) | open | FEAT-000009, FEAT-000021, FEAT-000030, IDEA-000016, IDEA-000029 | Existing linked obligation; inspect current evidence before closure. |
| [#54](https://github.com/vixttha/Veraphify/issues/54) | open | FEAT-000010, FEAT-000018, IDEA-000006, IDEA-000017 | Existing linked obligation; inspect current evidence before closure. |
| [#57](https://github.com/vixttha/Veraphify/issues/57) | closed | FEAT-000001, FEAT-000027, IDEA-000027 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#58](https://github.com/vixttha/Veraphify/issues/58) | closed | FEAT-000008, FEAT-000009, FEAT-000030, IDEA-000029 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#59](https://github.com/vixttha/Veraphify/issues/59) | closed | FEAT-000006, FEAT-000007, FEAT-000012, FEAT-000029, FEAT-000033, IDEA-000028 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#60](https://github.com/vixttha/Veraphify/issues/60) | closed | FEAT-000001, FEAT-000002, FEAT-000028, IDEA-000027 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#61](https://github.com/vixttha/Veraphify/issues/61) | closed | FEAT-000002 | Historical closed issue, retain evidence; current regression not independently replayed. |
| [#63](https://github.com/vixttha/Veraphify/issues/63) | open | IDEA-000038, FEAT-000041 | Corrective architecture; preserve brand evidence and approval under existing artwork records. |
| [#64](https://github.com/vixttha/Veraphify/issues/64) | open | IDEA-000038, FEAT-000041 | Corrective runtime decoupling; no Vault expansion. |
| [#65](https://github.com/vixttha/Veraphify/issues/65) | open | IDEA-000038, FEAT-000041 | Existing consolidation obligation; paused expansion. |
| [#66](https://github.com/vixttha/Veraphify/issues/66) | open | IDEA-000038, FEAT-000041 | Scoped README output; relates to existing documentation/release records. |
| [#67](https://github.com/vixttha/Veraphify/issues/67) | open | IDEA-000038, FEAT-000041 | Existing owner branch rule; current catalog ref migration is separate. |
| [#68](https://github.com/vixttha/Veraphify/issues/68) | open | IDEA-000038, FEAT-000041 | Shared isolation incident; no cross-repository implementation. |
| [#69](https://github.com/vixttha/Veraphify/issues/69) | open | IDEA-000038, FEAT-000041 | Owner rule context; no new enforcement authorization. |
| [#77](https://github.com/vixttha/Veraphify/issues/77) | open | Authority record | Authority record, not a product idea; existing ENGINEERING-LAWS.md remains authoritative. |
| [#80](https://github.com/vixttha/Veraphify/issues/80) | open | IDEA-000022, FEAT-000014 | Prospective licensing review; do not rewrite historical rights or imply approval. |
| [#81](https://github.com/vixttha/Veraphify/issues/81) | open | IDEA-000039, FEAT-000042 | New proposed capability. |
| [#82](https://github.com/vixttha/Veraphify/issues/82) | open | IDEA-000039, FEAT-000042 | Identity and matching requirement. |
| [#83](https://github.com/vixttha/Veraphify/issues/83) | open | IDEA-000039, FEAT-000042 | Concurrency and transaction requirement. |
| [#84](https://github.com/vixttha/Veraphify/issues/84) | open | IDEA-000039, FEAT-000042 | Independent evidence and epistemic state requirement. |
| [#85](https://github.com/vixttha/Veraphify/issues/85) | open | IDEA-000039, FEAT-000042 | Untrusted ingestion and safe export requirement. |
| [#86](https://github.com/vixttha/Veraphify/issues/86) | open | IDEA-000039, FEAT-000042 | Interoperability and bounded index requirement. |
| [#87](https://github.com/vixttha/Veraphify/issues/87) | open | IDEA-000030, FEAT-000034 | Extend existing adopter proof and durable replay scope; also IDEA-000033 and FEAT-000035. No duplicate. |
| [#88](https://github.com/vixttha/Veraphify/issues/88) | open | IDEA-000040, FEAT-000043 | New proposed capability, separate from finalized archives. |
| [#89](https://github.com/vixttha/Veraphify/issues/89) | open | IDEA-000041, FEAT-000044 | Bounded agent workflow for current v0.0.9; not multi-version search. |
| [#90](https://github.com/vixttha/Veraphify/issues/90) | open | IDEA-000023, FEAT-000024 | Adopter-side evidence only; also IDEA-000030 and FEAT-000034; no upstream implementation. |
| [#91](https://github.com/vixttha/Veraphify/issues/91) | open | IDEA-000023, FEAT-000024 | Adopter freeze and synchronization decision only; no upstream release or change authorization. |

## Advisory sequencing (not reviewed Provenistem priority scores)

1. Bounded current-version agent usability (#89).
2. Runtime/template separation and archive/citation integrity (#63–69, #47, #49–51, #54).
3. Development snapshot design (#88).
4. Relationship Discoveries design (#81–86) after evidence, identity and compatibility contracts are explicit.
5. Reconcile real adopter and durable evidence gaps (#87); retain Lydite expansion proposals without executing them.

Original 37 ideas have unknown importance and complexity; no approved prioritization inputs exist. Formal scoring and reviewed ready queue are not claimed. The issue census is not independent reproduction of every reported defect.
