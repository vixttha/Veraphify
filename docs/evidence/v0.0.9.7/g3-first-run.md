# v0.0.9.7 — G3 First-Run Qualification

**Gate:** G3 — First-run experience  
**Disposition:** PASSED  
**Candidate:** `work/veraphify-v0.0.9.7`  
**Exact candidate SHA tested:** `94459393a9f89a75313e5ea5c4183869611bbabc`  
**Public run:** [49916863203, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49916863203)

## Public job results

| Job | Job ID | Result |
|---|---:|---|
| Graph build, consumers and Bash workflow | 153844780445 | Passed |
| PowerShell receipt verifier on Windows | 153847494321 | Passed |
| Independent version archive replay on Ubuntu | 153847494739 | Passed |

The first-run step passed in both operating-system jobs:

- Ubuntu 24.04 executed the actual public clone, branch fetch, detached checkout, exact candidate SHA check, Node.js version check, CLI version check, help command and first-run test using Bash.
- Windows executed the corresponding actual public clone and commands using PowerShell.
- Both clean clones resolved to the exact candidate SHA above.
- Both used Node.js 24 and returned CLI version `v0.0.9.7`.
- Both passed `tests/first-run.test.mjs`.

## Delivered first-run surface

- `README.md`: one source-checkout route, task-based prerequisites, capability map and verification semantics.
- `docs/getting-started.md`: explicit PowerShell and Bash installation commands, first archive read, evidence generation and import sequence.
- `docs/agent-navigation.md`: complete existing command and result reference, read/write boundaries and trust semantics.
- `docs/troubleshooting.md`: actionable first-run and evidence error explanations.
- `docs/transfer-and-replay.md`: approved handoff contract, explicitly marked not yet qualified.
- `docs/verification.md`: separates .9.6 baseline evidence from .9.7 candidate gate results.
- `veraphifiy.mjs --help`: complete command groups and write/read boundaries.
- `tests/first-run.test.mjs`: verifies Node.js 24, Git, CLI version/help, required documents, local links, single installation route and honest qualification status.

## Validation correction

Workflow attempt [49916777979](https://github.com/vixttha/Veraphify/actions/runs/49916777979) failed before creating jobs because a duplicate step block was introduced while converting the Windows first-run step to PowerShell. No product test ran in that attempt. The duplicate block was removed in commit `94459393a9f89a75313e5ea5c4183869611bbabc`; successful run 49916863203 verifies the corrected workflow. This was a workflow-authoring defect, not a product-test failure.

## Boundaries

- `main` remains at the exact .9.6 baseline.
- No adopter repository, branch, issue, installation or record was modified.
- No release, tag or public publication was performed.
- G3 does not qualify the new preflight, adopter demonstrations or portable evidence replay. Those remain later gates.
