# v0.0.9.7 — G7 Cross-Platform & Frozen-Vault Qualification

**Disposition:** PASSED.  
**Exact candidate SHA:** a8f855631b84218d1c8956e74423a476fb48ffa9  
**Public run:** [49939789057, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49939789057)

## Public job results

| Environment | Job | Job ID | Result |
|---|---|---:|---|
| Ubuntu 24.04 | Graph build, consumers, Bash workflow and real-adopter producer | 153924523010 | Passed |
| Windows | PowerShell receipt verifier, native tests and cross-platform replay | 153927642766 | Passed |
| Ubuntu 24.04 | Independent archive/snapshot/discovery/adopter replay | 153927642812 | Passed |

All three jobs completed successfully for the same candidate and workflow attempt.

## Candidate regression coverage

The run executed and passed the candidate's:
- clean-checkout first-run test;
- source-inventory preflight and import-parity tests;
- archive-integrity and overlapping-publication tests;
- development snapshot and comparison tests;
- Relationship Discoveries tests;
- bounded navigation tests;
- native PowerShell receipt-verifier suite;
- same-attempt cross-platform evidence replay and catalog reconciliation.

The Ubuntu producer also built the pinned Graphify evidence and ran the Bash workflow. The Windows job independently replayed the same transferred evidence rather than relying on the producer's in-memory state.

## Frozen Test Vault preservation

- Exact Vault checkout: **194567b700799a70183a1aec44192d058e44fade**.
- Frozen catalog path: test-vault/cases.md.
- Exact catalog Git blob: **77dfdf58dc095129c029a2436714c387a4b42b67**.
- The workflow's unchanged-catalog assertion passed.
- The G1 baseline-preservation record confirms the frozen catalog contains **211 unique case IDs**.
- test-vault/validate_catalog.py passed.
- Windows recorded the successful PowerShell Vault completion marker; the catalog reconciliation and required GHQ-PY-108 completion-record regression passed.

This establishes preservation and successful catalog validation; it does not inflate the result into a claim that every one of the 211 catalog entries was independently executed as a separate test in this run.

## README HQ application

The pinned README HQ v0.0.7.9 check passed on the exact candidate. It verified the .9.6 baseline README in reference mode, the .9.7 README in application mode, the first documented clone action, and the local navigation route. The checker reported zero errors and 13 local links. External-link reachability, visual rendering and independent human/fresh-agent usability remain unchecked.

See [readme-hq-application.md](readme-hq-application.md) for exact README HQ and Technique Library pins, the review artifact and limitations.

## Boundaries

- main remains at the exact .9.6 baseline.
- No external adopter repository was modified.
- The frozen 211-case catalog, archive histories, format compatibility and existing APIs remain preserved.
- No merge, release, tag or public publication was performed.
- G8 internal audit and merge review remain open.
