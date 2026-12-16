# Veraphify v0.0.9.7 — verification and evidence

**Candidate status:** implementation in progress; G3 first-run sub-gate passed, but complete .9.7 qualification is not yet claimed.  
**Tracking:** [Issue #96](https://github.com/vixttha/Veraphify/issues/96).  
**Baseline:** exact .9.6 main commit `2ec33af2ed07168793f8ccd3f341596ae9260d54`.

## Verified baseline (not .9.7 qualification)

The exact .9.6 main push run [49719097624, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49719097624) completed successfully with all three jobs:

- Graph build, consumers and Bash workflow.
- Independent version archive replay on Ubuntu.
- PowerShell receipt verifier on Windows.

The baseline's exact tree and 51-entry preservation inventory are pinned in [baseline-preservation.json](evidence/v0.0.9.7/baseline-preservation.json). The frozen Vault case file is pinned by its original Git blob SHA and contains exactly 211 unique case IDs.

## G3 — First-run experience (passed)

Candidate SHA: `94459393a9f89a75313e5ea5c4183869611bbabc`.

Public run [49916863203, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49916863203) completed successfully with all three jobs:

- Graph build, consumers and Bash workflow — job `153844780445`.
- PowerShell receipt verifier on Windows — job `153847494321`.
- Independent version archive replay on Ubuntu — job `153847494739`.

The first-run clean-clone step passed in both the Ubuntu and Windows jobs. Ubuntu executed the documented Bash clone/fetch/detach/version/help route; Windows executed the documented PowerShell route. Both checked the exact candidate SHA, Node.js 24, CLI version `v0.0.9.7` and `tests/first-run.test.mjs`. The test checked command help, required documentation files, local Markdown links, the single Veraphify installation route and truthful pending status for transfer qualification.

The complete G3 evidence record is [g3-first-run.md](evidence/v0.0.9.7/g3-first-run.md). This is a gate-specific pass, not a claim that preflight, adopter qualification, portable replay or the full .9.7 candidate has passed.

## Candidate evidence required

The final G8 review will link the actual candidate head SHA, workflow run IDs and attempts, Ubuntu and Windows job outcomes, frozen Vault result, adopter package/source pins, archive and transfer digests, offline replay results, and the independent auditor's findings. No candidate check will be marked passed without the corresponding run or retained file evidence.

The .9.6 baseline run must not be reused as a .9.7 result. Temporary Actions artifacts are not the permanent evidence archive; durable bytes and independent pins must be retained separately.

## Historical preview

The earlier v0.0.9 preview evidence remains available at [commit 66e822b56528c5f3e7b7730709d4b472ae2d5f1e](https://github.com/vixttha/Veraphify/tree/66e822b56528c5f3e7b7730709d4b472ae2d5f1e) and its [historical verification page](https://github.com/vixttha/Veraphify/blob/66e822b56528c5f3e7b7730709d4b472ae2d5f1e/docs/verification.md).

The separate [release tracker (#21)](https://github.com/vixttha/Veraphify/issues/21) remains authoritative for any later release decision. This milestone stops at merge review; no merge, tag or public release is authorized.
