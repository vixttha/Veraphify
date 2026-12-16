# v0.0.9.7 — G4 Source Inventory Preflight

**Disposition:** Passed.

## Exact implementation and public evidence

- Implementation candidate: `70190be4459ef98a25c9e1fe3b62afdb2950f154`.
- Final G4 run: [49921866309, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49921866309).
- Follow-up workflow regression run: [49923131178, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49923131178), candidate `88d9206ea98ba862163104716a0770c5143ee7c5`.

Final G4 run jobs:

| Environment | Job | Result |
|---|---:|---|
| Ubuntu 24.04 | 153862341695 | Passed |
| Windows | 153865083711 | Passed |
| Independent archive replay (Ubuntu) | 153865084035 | Passed |

The follow-up run also passed all three jobs. It re-executed the candidate-only first-run and preflight checks after the workflow changes described below.

## Verified behavior

1. The exact 8 MiB (8,388,608-byte) source inventory passes.
2. An inventory one byte over fails with the exact total and first offending path.
3. Preflight and import use the same canonical Git-blob inventory and byte accounting.
4. The importer's existing source-limit error wording remains unchanged for compatibility.
5. Preflight is read-only; it does not modify the selected checkout or create an archive.
6. Unsafe paths, missing blobs, unsupported file modes, symlinks and submodules fail closed.
7. Graphify path validation rejects colon-containing paths before evidence generation.
8. The pinned Graphify v0.0.8 producer's actual per-file constraints are checked: each selected blob must be nonempty, valid UTF-8 and no larger than 1,000,000 bytes. The exact per-file limit passes; one byte over, empty content and invalid UTF-8 fail.
9. The tests execute on both Ubuntu 24.04 and Windows.

## Adversarial corrections retained in the record

- Run 49919797610 exposed an off-by-one error in the newly authored exact-boundary fixture. The production importer correctly rejected the fixture's actual byte total. The fixture was corrected; the production limit was not relaxed.
- Run 49920164241 exposed a test expectation that assumed the import error message had changed. The original import wording was restored and retained; the detailed total is reported by the new preflight command instead.
- The pinned Graphify producer was inspected directly. Its 1,000,000-byte, nonempty UTF-8 per-file restrictions were added to preflight and regression coverage without imposing those producer-specific restrictions on the general archive importer.
- The producer's colon-path restriction was aligned in preflight and tested.

## Workflow compatibility

The candidate workflow now:
- selects .9.6 only for the historical .9.6 branch and .9.7 for the .9.7 candidate and post-integration main;
- gates .9.7-only first-run and preflight tests by the expected candidate version;
- creates the clean first-run checkout from the triggering repository and exact SHA, including pull-request head commits, rather than fetching a fixed development branch.

The follow-up run 49923131178 passed after these changes.

## Gate boundary

G4 is complete. This result does not qualify the Provenistem or A.R.C.H adopters (G5), portable transfer (G6), full cross-platform and frozen-Vault qualification (G7), or internal audit and merge review (G8). No merge, release, tag or external adopter write is authorized.
