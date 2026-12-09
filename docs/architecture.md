# v0.0.9.2 — Architecture & Product Independence

## Design

This checkpoint implements the product boundary defined in FEAT-000041 and preserves the existing standalone Vault (FEAT-000026). Product code owns archive import, verification and lookup. The existing producer remains pinned and external. Engineering workspaces are not runtime dependencies. The archive format, inputs, limits, commands, output fields (except the reported tool version), and producer compatibility remain unchanged.

| Package | Implementation and acceptance |
| --- | --- |
| Runtime extraction | Move inspector and its profile to lib/; change only the relative profile import and CLI import/version. Clean Ubuntu and Windows product checkouts start without any workspace. |
| Template separation | Remove bundled test-vault/ and brand-identity/ from the candidate tree only. Preserve all original bytes in the [v0.0.9.1 parent](https://github.com/vixttha/Veraphify/tree/3e4400ec0c4da02d8eb13e888905058471c7b417) and maintain canonical workspace refs. No force push or branch deletion. |
| Independent verification | Reuse repaired immutable adapter at 6913bf172a96da044d6b257da5f40ee573e5dde4, whose case catalog equals the permanent Vault at 653aa5b1cfafdd842e34b8e99f18502d0769d598. Test the actual product checkout, not a copy of the runtime. Pass the expected version as a fixed workflow input via VERAPHIFY_EXPECTED_VERSION; the adapter assertion is committed, not patched at runtime. No new cases or permanent Vault branch writes. Same-attempt independent Ubuntu/Windows replay. |
| Documentation and attribution | Retain root MIT and Lydite notice, link historical proof and independent Brand Identity notice, update product version and workspace references. No new license or approval. |
| Continuity | Keep all 85 Provenistem records at the [reconciled catalog](https://github.com/vixttha/Veraphify/tree/45763bc622e0afc637cfb0179a9cc27eaa08fc40). Preserve existing BNAI laws, no mandatory ecosystem tools. |

## Architecture

- `veraphifiy.mjs`: existing command boundary, Git archive IO and archive selection.
- `lib/inspect-evidence.mjs`: unchanged evidence parsing and citation behavior, relocated from the bundled workspace.
- `lib/handoff-profile.json`: identical pinned producer and bounds.
- `lib/LYDITE-LICENSE`: exact retained license notice.
- `docs/`: product outputs only. The .9.1 foundation and older verification guide are historical records.

Canonical workspaces remain [Lydite-Test-Vault](https://github.com/vixttha/Veraphify/tree/653aa5b1cfafdd842e34b8e99f18502d0769d598), [Brand-Identity](https://github.com/vixttha/Veraphify/tree/63c10e8797a1803f3198387d74c59ddc10056ae1), Provenistem, README HQ and Code Stack. VIB stays paused. The permanent Vault and its existing adapter are independently pinned; the adapter is a verification input maintained on the existing work/vault-product-ci ref, not a second canonical Vault. The older bundled Brand Identity copy is preserved at the parent; its three differing messaging/logo/review documents are superseded for active work by the permanent workspace, where logo and slogan are open. This does not approve artwork. No workspace was deleted from Git history; permanent workspace branches remain unchanged. Only the existing verification adapter ref was advanced to repair the version assertion.

## Verification design

Public push/PR workflow checks out the exact product and repaired Vault adapter separately. The failed run 48289856027 exposed a dirty-checkout receipt rejection; this correction removes runtime patching and retains the existing receipt guard. It validates standalone CLI startup on Ubuntu and Windows, runs the original catalog, generates and replays the two-version archive, and retains same-attempt handoff evidence. The product does not require that workflow to run locally. The prior .9.1 catalog/source-reference proof remains pinned; this checkpoint does not repeat unrelated catalog migration tests. Existing branch enforcement and old PR #73 are not merged or enabled. No new mandatory gate, paid runner, external write or new test case is introduced.

Remaining archive integrity, discovery, snapshot, adoption and production-readiness work belongs to subsequent checkpoints. CodeCatch is unidentified; no execution claim. This is a development candidate, not a published release or main integration approval.
