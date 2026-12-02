# Veraphify catalog migration and issue audit

Source catalog: `046697b9babf215b8cf1950644c5d8b8d9ba0d65`. Upstream package v0.0.2.23: `1b19e2b6f64cd93134a82fb0d599c450e9e62abf`. Exact original tree retained under `legacy/`.

## Record audit
- 37 ideas, 40 features; no missing/self-linked idea references.
- 15 historical verified labels conservatively retained in migration receipts, not asserted as current verification.
- Legacy evidence URLs and raw records remain recoverable; unbound feature evidence is attributed to the historical record rather than represented as direct proof.
- Ideas with no feature relationship: none.
- No feature implementation, release membership, owner decision, or issue closure newly asserted.

## Issue audit
- 46 open issues, 32 closed issues, 13 pull requests in the retrieved collection.
- 20 issues have no direct URL reference in the 77 original JSON records; this is a traceability gap, not proof of no conceptual relationship.

| Issue | State | Direct catalog links | Title |
| --- | --- | --- | --- |
| [#1](https://github.com/vixttha/Veraphify/issues/1) | open | FEAT-000009, IDEA-000016 | Fail Vault validation when a registered Graphify assertion disappears |
| [#2](https://github.com/vixttha/Veraphify/issues/2) | open | FEAT-000008, IDEA-000009, IDEA-000019, IDEA-000033 | \[Red Team\] Retain the Graphify handoff files and Lydite verdict from public CI |
| [#3](https://github.com/vixttha/Veraphify/issues/3) | closed | FEAT-000003, IDEA-000009 | \[Red Team\] Bind the Graphify handoff receipt to both graph and provenance bytes |
| [#4](https://github.com/vixttha/Veraphify/issues/4) | closed | FEAT-000010 | \[Red Team\] Validate the Graphify source-root identity and inventory digests in Node |
| [#5](https://github.com/vixttha/Veraphify/issues/5) | closed | FEAT-000010 | \[Red Team\] Reject contradictory graph direction and duplicate logical edges |
| [#6](https://github.com/vixttha/Veraphify/issues/6) | closed | FEAT-000010 | \[Red Team\] Reject ambiguous or invalid UTF-8 Graphify JSON in the Node consumer |
| [#7](https://github.com/vixttha/Veraphify/issues/7) | closed | FEAT-000010 | \[Red Team\] Make Node and TypeScript reject malformed implementation citations |
| [#8](https://github.com/vixttha/Veraphify/issues/8) | closed | FEAT-000010 | \[Red Team\] Validate Graphify node label types and finite graph numbers |
| [#9](https://github.com/vixttha/Veraphify/issues/9) | closed | FEAT-000015, IDEA-000012, IDEA-000024 | \[Red Team\] Run the Graphify Vault on pull requests to its dedicated branch |
| [#10](https://github.com/vixttha/Veraphify/issues/10) | closed | FEAT-000009 | \[Red Team\] Reject contradictory terminal case outcomes in standalone run reconciliation |
| [#11](https://github.com/vixttha/Veraphify/issues/11) | closed | FEAT-000010 | \[Red Team\] Refuse invalid environment metadata before writing a passing handoff receipt |
| [#12](https://github.com/vixttha/Veraphify/issues/12) | closed | FEAT-000009 | \[Red Team\] Bind compile-time Vault cases to their intended TypeScript diagnostics |
| [#13](https://github.com/vixttha/Veraphify/issues/13) | open | FEAT-000009, IDEA-000016 | \[Blue Team\] Reconcile available Graphify case results when a runner step fails |
| [#14](https://github.com/vixttha/Veraphify/issues/14) | closed | FEAT-000009, FEAT-000030, IDEA-000029 | Require terminal Go package success in standalone Vault reconciliation |
| [#15](https://github.com/vixttha/Veraphify/issues/15) | open | FEAT-000021, IDEA-000002, IDEA-000016 | Complete and track the remaining Vault test proposals |
| [#16](https://github.com/vixttha/Veraphify/issues/16) | closed | FEAT-000010 | Use a stable UTF-8 rejection contract in the frozen-builder test |
| [#17](https://github.com/vixttha/Veraphify/issues/17) | open | IDEA-000010 | \[Purple Team\] Use the canonical Veraphifiy repository in maintained evidence references |
| [#18](https://github.com/vixttha/Veraphify/issues/18) | open | FEAT-000008, IDEA-000012, IDEA-000019 | \[Purple Team\] Bind Graphify observer records to the run attempt that produced them |
| [#19](https://github.com/vixttha/Veraphify/issues/19) | closed | FEAT-000009 | \[Purple Team\] Reject catalog case IDs that no Graphify runner will reconcile |
| [#20](https://github.com/vixttha/Veraphify/issues/20) | closed | FEAT-000010, IDEA-000017 | \[Purple Team\] Reject malformed source revisions in typed implementation navigation |
| [#21](https://github.com/vixttha/Veraphify/issues/21) | open | FEAT-000011, FEAT-000022, FEAT-000035, IDEA-000019, IDEA-000033 | Veraphify v0.0.9 — first-party release and Test Vault |
| [#22](https://github.com/vixttha/Veraphify/issues/22) | open | FEAT-000012, FEAT-000022, IDEA-000020 | Put the approved Veraphify identity on the default README and About |
| [#23](https://github.com/vixttha/Veraphify/issues/23) | open | FEAT-000022, IDEA-000010 | Reconcile the Veraphifiy naming decision with current branding records |
| [#24](https://github.com/vixttha/Veraphify/issues/24) | open | FEAT-000015, IDEA-000020, IDEA-000024 | Rebrand Test Vault workflow labels and coordinate any branch ref migration |
| [#25](https://github.com/vixttha/Veraphify/issues/25) | open | FEAT-000022, IDEA-000010, IDEA-000020, IDEA-000024 | Document and verify Test Vault identifier compatibility through the rebrand |
| [#26](https://github.com/vixttha/Veraphify/issues/26) | open | FEAT-000013, FEAT-000023, IDEA-000021 | Complete and verify the Veraphify logo and wordmark handoff |
| [#27](https://github.com/vixttha/Veraphify/issues/27) | open | FEAT-000024, FEAT-000034, IDEA-000023, IDEA-000030 | Align the Branchwell adoption branch with Veraphifiy and clarify its CI coverage |
| [#28](https://github.com/vixttha/Veraphify/issues/28) | open | FEAT-000010, FEAT-000021, IDEA-000018 | Distinguish invalid MCP node-selector types from valid no-match queries |
| [#29](https://github.com/vixttha/Veraphify/issues/29) | open | FEAT-000014, FEAT-000022, IDEA-000022 | \[White Team\] State reuse terms for Veraphify-authored code and tests |
| [#30](https://github.com/vixttha/Veraphify/issues/30) | closed | FEAT-000008 | Preserve exact Lydite case-plan bytes across Ubuntu and Windows checkouts |
| [#31](https://github.com/vixttha/Veraphify/issues/31) | closed | FEAT-000010, IDEA-000017 | Reject duplicate evidence in typed graph intake and citation lookup |
| [#32](https://github.com/vixttha/Veraphify/issues/32) | closed | FEAT-000008 | Bind the published Vault verdict to tracked inputs and copied verifier modules |
| [#33](https://github.com/vixttha/Veraphify/issues/33) | closed | FEAT-000009 | Catch missing and invisible case rows in the copied Vault catalog parser |
| [#34](https://github.com/vixttha/Veraphify/issues/34) | closed | FEAT-000008, FEAT-000011, IDEA-000012, IDEA-000019 | Explain or handle Windows-only Vault reruns with a prior-attempt handoff |
| [#35](https://github.com/vixttha/Veraphify/issues/35) | open | FEAT-000024, IDEA-000013 | Scope four-part checkpoints by repository and exact source revision |
| [#36](https://github.com/vixttha/Veraphify/issues/36) | open | FEAT-000001, FEAT-000007, FEAT-000015, IDEA-000011 | Provide a clean-checkout entry point for the Veraphifiy release |
| [#37](https://github.com/vixttha/Veraphify/issues/37) | open | FEAT-000001, FEAT-000007, IDEA-000006, IDEA-000011 | Prove feature navigation across two independently pinned project versions |
| [#38](https://github.com/vixttha/Veraphify/issues/38) | closed | FEAT-000008 | Preserve native failure logs at literal PowerShell paths |
| [#39](https://github.com/vixttha/Veraphify/issues/39) | closed | FEAT-000009 | \[Full-stack audit\] Make standalone Vault reconciliation reject failures outside the case catalog |
| [#40](https://github.com/vixttha/Veraphify/issues/40) | closed | FEAT-000008 | Make receipt extension matching consistent across runners |
| [#41](https://github.com/vixttha/Veraphify/issues/41) | closed | FEAT-000014 | \[Integration audit\] Correct the installed-file provenance for the adapted Lydite verifier |
| [#42](https://github.com/vixttha/Veraphify/issues/42) | closed | FEAT-000003, FEAT-000004, FEAT-000008, IDEA-000009 | \[Red Team\] Bind the public handoff to independently replayable source evidence |
| [#43](https://github.com/vixttha/Veraphify/issues/43) | closed | FEAT-000005, FEAT-000010, IDEA-000017 | \[Red Team\] Reject nonexistent source lines and non-code implementation citations |
| [#44](https://github.com/vixttha/Veraphify/issues/44) | closed | FEAT-000006, IDEA-000017 | \[Red Team\] Enforce artifact read limits on the normal Vault replay path |
| [#45](https://github.com/vixttha/Veraphify/issues/45) | closed | FEAT-000008, FEAT-000011, IDEA-000012, IDEA-000019, IDEA-000024 | \[Red Team\] Keep PR-generated Vault receipts distinct from release evidence |
| [#46](https://github.com/vixttha/Veraphify/issues/46) | open | FEAT-000013, FEAT-000023, IDEA-000021 | \[Red Team\] Apply upstream brand-approval and PNG integrity checks before artwork handoff |
| [#47](https://github.com/vixttha/Veraphify/issues/47) | open | FEAT-000001, FEAT-000002, FEAT-000004, IDEA-000013 | \[Red Team\] Bind version lookup to the selected project and archive identity |
| [#49](https://github.com/vixttha/Veraphify/issues/49) | open | FEAT-000005, FEAT-000038, IDEA-000017, IDEA-000035 | \[Red Team\] Preserve physical Git line numbers in archived citations |
| [#50](https://github.com/vixttha/Veraphify/issues/50) | open | FEAT-000006, IDEA-000017 | \[Red Team\] Give archived source blobs restrictive permissions by default |
| [#51](https://github.com/vixttha/Veraphify/issues/51) | open | FEAT-000002, IDEA-000010, IDEA-000017 | \[Red Team Dev\] Use one repository casing policy for archive keys and verification |
| [#52](https://github.com/vixttha/Veraphify/issues/52) | open | FEAT-000013, FEAT-000023, IDEA-000021 | Reject out-of-range palette indices in indexed brand PNGs |
| [#53](https://github.com/vixttha/Veraphify/issues/53) | open | FEAT-000009, FEAT-000021, FEAT-000030, IDEA-000016, IDEA-000029 | Require a completed successful unittest run during Vault replay |
| [#54](https://github.com/vixttha/Veraphify/issues/54) | open | FEAT-000010, FEAT-000018, IDEA-000006, IDEA-000017 | Require source-file links for inventoried evidence anchors |
| [#57](https://github.com/vixttha/Veraphify/issues/57) | closed | FEAT-000001, FEAT-000027, IDEA-000027 | Bind archive import to the checkout explicitly selected by the caller |
| [#58](https://github.com/vixttha/Veraphify/issues/58) | closed | FEAT-000008, FEAT-000009, FEAT-000030, IDEA-000029 | Require successful PowerShell suite completion during standalone Vault replay |
| [#59](https://github.com/vixttha/Veraphify/issues/59) | closed | FEAT-000006, FEAT-000007, FEAT-000012, FEAT-000029, FEAT-000033, IDEA-000028 | Document Veraphify's archive size limit before adopters build a map |
| [#60](https://github.com/vixttha/Veraphify/issues/60) | closed | FEAT-000001, FEAT-000002, FEAT-000028, IDEA-000027 | Reject conflicting CLI flags that select an archive or project version |
| [#61](https://github.com/vixttha/Veraphify/issues/61) | closed | FEAT-000002 | Allow dot-prefixed repository names in the Veraphify CLI |
| [#63](https://github.com/vixttha/Veraphify/issues/63) | open | Unmapped | Restore Brand Identity to its permanent branch and remove the workspace from main |
| [#64](https://github.com/vixttha/Veraphify/issues/64) | open | Unmapped | Restore the Test Vault branch boundary and decouple the product CLI from test tooling |
| [#65](https://github.com/vixttha/Veraphify/issues/65) | open | Unmapped | Consolidate Veraphify into one permanent Lydite-Test-Vault branch |
| [#66](https://github.com/vixttha/Veraphify/issues/66) | open | Unmapped | Publish Veraphify README output without merging the README HQ workspace |
| [#67](https://github.com/vixttha/Veraphify/issues/67) | open | Unmapped | Keep the Provenistem idea and feature library on its permanent branch |
| [#68](https://github.com/vixttha/Veraphify/issues/68) | open | Unmapped | Prevent Graphify HQ template imports from landing on product main |
| [#69](https://github.com/vixttha/Veraphify/issues/69) | open | Unmapped | Enforce one permanent named branch for every adopted template |
| [#77](https://github.com/vixttha/Veraphify/issues/77) | open | Unmapped | Owner decision: ENGINEERING-ECOSYSTEM-LAWS-001 — six architectural laws |
| [#80](https://github.com/vixttha/Veraphify/issues/80) | open | Unmapped | Plan prospective PolyForm Strict licensing transition — preserve existing rights |
| [#81](https://github.com/vixttha/Veraphify/issues/81) | open | Unmapped | Feature: permanent Relationship Discoveries library for version-bound Graphify findings |
| [#82](https://github.com/vixttha/Veraphify/issues/82) | open | Unmapped | RDL #81: define stable discovery identity, graph scope and cross-version matching |
| [#83](https://github.com/vixttha/Veraphify/issues/83) | open | Unmapped | RDL #81: enforce transactional append-only revisions and concurrent writer recovery |
| [#84](https://github.com/vixttha/Veraphify/issues/84) | open | Unmapped | RDL #81: separate provenance, verification, lifecycle and trusted evidence |
| [#85](https://github.com/vixttha/Veraphify/issues/85) | open | Unmapped | RDL #81: bound untrusted discovery ingestion, rendering and export |
| [#86](https://github.com/vixttha/Veraphify/issues/86) | open | Unmapped | RDL #81: versioned interoperability contract and bounded discovery indexing |
| [#87](https://github.com/vixttha/Veraphify/issues/87) | open | Unmapped | Qualify shared adoption verifier beyond disposable single-version receipts |
| [#88](https://github.com/vixttha/Veraphify/issues/88) | open | Unmapped | Feature: append-only development graph snapshots, separate from finalized version archives |
| [#89](https://github.com/vixttha/Veraphify/issues/89) | open | Unmapped | Agent-ready read-only workflow for the current Veraphify v0.0.9 installation |
| [#90](https://github.com/vixttha/Veraphify/issues/90) | open | Unmapped | Provenistem adoption record — historical feature reconciliation and comprehensive production evidence map |
| [#91](https://github.com/vixttha/Veraphify/issues/91) | open | Unmapped | Provenistem adoption lifecycle — accepted graph freeze, future synchronization and v0.0.3 readiness handoff |

Full machine-readable inventory: [issue-audit.json](issue-audit.json). Native library validation and independent evidence replay remain pending.
