# Veraphify v0.0.9.7 — verification and evidence

**Candidate status:** G1–G5 passed; G6–G8 remain in progress. Complete .9.7 qualification is not yet claimed.  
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

## G4 — Source inventory preflight (passed)

Implementation candidate: `70190be4459ef98a25c9e1fe3b62afdb2950f154`.

Final G4 public run [49921866309, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49921866309) completed successfully:

- Graph build, consumers and Bash workflow — job `153862341695`.
- PowerShell receipt verifier on Windows — job `153865083711`.
- Independent version archive replay on Ubuntu — job `153865084035`.

The preflight regression suite passed on Ubuntu 24.04 and Windows. It demonstrates the exact 8 MiB boundary, one-byte-over rejection with the exact total and first offending path, shared inventory-byte parity with import, read-only behavior, fail-closed path/blob/mode handling, and pinned Graphify producer compatibility. The latter includes the producer's nonempty UTF-8 source requirement and 1,000,000-byte per-file ceiling. A colon-containing path is rejected before Graphify generation.

The importer's historical source-limit error wording remains unchanged for compatibility; the new preflight error adds the exact total and offending path. The initial boundary-test fixture was corrected after it was found to be one byte over its intended value; the production limit was not weakened.

Follow-up public run [49923131178, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49923131178), candidate `88d9206ea98ba862163104716a0770c5143ee7c5`, also completed with all three jobs successful. It revalidated the candidate-only workflow gates and clean first-run checkout using the triggering repository and exact candidate SHA.

The full G4 record is [g4-preflight.md](evidence/v0.0.9.7/g4-preflight.md). G4 does not imply that either real adopter, portable handoff, offline replay or the full .9.7 candidate has passed.

## G5 — Real-adopter qualification (passed)

Candidate SHA: **bfec5bf68ebc7f5cccfb89a096a11b24cf9eefae**.

Public run [49936080884, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49936080884) completed successfully:

- Linux graph/consumer/Bash producer and real-adopter qualification — job **153911791183**.
- Independent version archive replay on Ubuntu — job **153916339530**.
- PowerShell receipt verifier and same-attempt real-adopter replay on Windows — job **153916339554**.

The handoff artifact is **17063581540**, 792,662 bytes; artifact ZIP SHA-256 **0410215515c675560d125623ea711dbc4dea9b9a1b712b302f88ef265774b2b0**. The independent external SHA-256 for its pins.json is **b9f46e4cf449e47c75c63b3e15aa88a295ebc8b383a809309d00a8f047a9c899**, recorded outside the packet in issue #96.

Pinned entries:
- Provenistem v0.0.2.32 Full: **9a07c7df43a544e894e72cf7be23ed72a545db080cebbaafb2dfdd8b14a977b3**.
- A.R.C.H v0.0.1.7: **cda52e1891cac1b697efb269bb772dfc76e2007646f8a1734268f3448ec523fd**.
- A.R.C.H v0.0.1.8 development snapshot: **a2202045670c11e1cdafc1b99e96157cb7c162ac005aef61791b9b8035af34f8**.

The Provenistem Full release asset, 34-file manifest, 35-file package, read-only 35-entry adoption plan and package tests passed. Archive immutability confirmed that Provenistem and A.R.C.H .1.7 entries retained their original byte digests after subsequent imports and the .1.8 snapshot.

A.R.C.H main remained exactly .1.7 at **bb83501c4519a69084a02c4f88edb57e5949c197**. The .1.8 development branch head was observed as **f4f288ecbce7af4741ee250a18e3374c7f5b548e**; the snapshot continued to use the exact pinned ancestor **8b517ca44a832cd4eb683dbb113ddf39999d95f3**, not the moving branch tip.

The full transfer boundary and replay procedure are documented in [transfer-and-replay.md](transfer-and-replay.md). The artifact's raw source blobs and Provenistem Full ZIP are not copied into the MIT-licensed Veraphify repository. Durable reconstruction pins and regeneration evidence are recorded separately.

## Candidate evidence required

The final G8 review will link the actual candidate head SHA, workflow run IDs and attempts, Ubuntu and Windows job outcomes, frozen Vault result, adopter package/source pins, archive and transfer digests, offline replay results, and the independent auditor's findings. No candidate check will be marked passed without the corresponding run or retained file evidence.

The .9.6 baseline run must not be reused as a .9.7 result. Temporary Actions artifacts are not the permanent evidence archive; durable bytes and independent pins must be retained separately.

## Historical preview

The earlier v0.0.9 preview evidence remains available at [commit 66e822b56528c5f3e7b7730709d4b472ae2d5f1e](https://github.com/vixttha/Veraphify/tree/66e822b56528c5f3e7b7730709d4b472ae2d5f1e) and its [historical verification page](https://github.com/vixttha/Veraphify/blob/66e822b56528c5f3e7b7730709d4b472ae2d5f1e/docs/verification.md).

The separate [release tracker (#21)](https://github.com/vixttha/Veraphify/issues/21) remains authoritative for any later release decision. This milestone stops at merge review; no merge, tag or public release is authorized.
