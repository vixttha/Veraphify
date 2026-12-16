# Veraphify v0.0.9.7 README plan — Adoption & Portability

**Status:** planning only. No .9.7 implementation, release or README publication is asserted.

## Exact planning inputs

- Veraphify baseline: `v0.0.9.6`, main commit [`2ec33af2ed07168793f8ccd3f341596ae9260d54`](https://github.com/vixttha/Veraphify/commit/2ec33af2ed07168793f8ccd3f341596ae9260d54); integration [PR #95](https://github.com/vixttha/Veraphify/pull/95).
- README HQ authoring source: `v0.0.7.9`, candidate commit [`99301fbb685c8a933f9b52b7c28c6bb40d26c587`](https://github.com/vixttha/README-HQ/commit/99301fbb685c8a933f9b52b7c28c6bb40d26c587). This is not an official package release; use its authoring guidance as a pinned source only.
- Technique Library: released `v0.1.11`, [exact branch commit](https://github.com/vixttha/README-HQ/commit/792c4647fe7746206acf68627e82adaff1af7013).
- Product positioning: **code memory for each project version**, preserving source-bound engineering context and relationships.

## Intended reader outcomes

1. A human maintainer can understand what Veraphify does, its current maturity and how to perform the first useful task.
2. A coding agent can discover the exact project/version identity, read the agent entry point and navigate relevant source, tests and documentation without assuming authority.
3. An adopting project's own agent can independently select, install, verify and maintain its local Veraphify copy using exact source and package pins.
4. A maintainer can distinguish stored evidence, integrity verification, independent replay, semantic conclusions and release authorization.
5. An adopter can preserve its own project records and private data without sending them to public runners.

## Proposed README structure

1. **Identity and status:** Veraphify name, one-sentence purpose, exact current version and release/candidate status.
2. **First useful task:** a clean-checkout two-version walkthrough with expected source-bound results.
3. **What is implemented:** version archives, exact-source citations, development snapshots/comparison, bounded relationship discoveries, agent navigation and verification.
4. **Adoption and portability:** only the capabilities actually delivered in .9.7; explain the adopter-owned installation/upgrade boundary.
5. **Verification:** exact commit, workflow run and attempt, platform, retained artifact ID/digest, and separate producer versus independent replay claims.
6. **Human and agent routes:** quickstart, CLI reference, agent entry point, architecture, schemas, recovery and issue reporting.
7. **Privacy and limits:** local/private records remain local; public runners receive only public or synthetic fixtures; no inference-to-bug or autonomous write claims.
8. **Development and terms:** support, contribution route, licensing and current roadmap.

## .9.7 capabilities the README must account for

The existing catalog records these as the intended Adoption & Portability scope:

| Capability | Existing recorded status | README treatment |
| --- | --- | --- |
| Two-version walkthrough | Implemented | Keep as the first useful task; revalidate on .9.7 candidate. |
| Pinned Graphify integration | Implemented | Explain as an optional pinned producer integration, not a mandatory service. |
| Public and local operation | Implemented | Explain the exact boundary and supported commands. |
| Optional private execution mode | Proposed | First determine whether local operation already satisfies the need; do not duplicate capability. |
| Cross-project checkpoint records | Planned | Define project/version identity and evidence references; no automatic adopter writes. |
| Archive-budget preflight | Proposed | Reuse the importer's exact inventory accounting; never maintain a divergent estimate. |
| Clean-checkout adopter verification | Proposed | Prove a disposable clean consumer workflow; real adopter repositories remain read-only unless separately authorized. |
| Evidence retention beyond artifact expiry | Proposed | Preserve exact bytes and digests in durable Git history, then demonstrate independent replay; do not equate a reconstruction recipe with original-byte retention. |

## Explicit responsibility boundary

**Veraphify builds and documents the capability. Each adopting project's own agent owns installation, upgrades, local configuration, private records and adopter-side validation.**

This Veraphify work must not install or upgrade Veraphify inside Provenistem, A.R.C.H., README HQ, or any other adopting repository. Public runners may use synthetic fixtures and already-public pinned source only. No private adopter source, records, credentials or evidence may be uploaded to public runners.

## README HQ work package

- Use README HQ `v0.0.7.9` source-pinned authoring guidance and the external Technique Library `v0.1.11`.
- Keep README HQ and the Technique Library independent; no mandatory runtime dependency.
- Select only techniques that solve demonstrated reader problems. The 107-technique portfolio is a research reference, not a requirement for a 100-technique README.
- Draft against the exact .9.7 candidate commit after implementation is complete enough to describe truthfully.
- Verify all relative links, exact source permalinks, CLI examples, platform labels, and evidence routes.
- Run the documented first-use path from a clean checkout and inspect the rendered page at desktop and narrow widths.
- Preserve the draft, accepted README and published homepage as separate revisions with separate evidence.
- Do not update product main or claim publication until the separate owner-approved integration.

## Proposed acceptance checks

- [ ] README accurately labels .9.7 as candidate/unreleased until a release is actually authorized.
- [ ] Every capability statement maps to implemented code and a source-bound acceptance result.
- [ ] The first useful workflow works from a clean checkout and has a recognizable expected result.
- [ ] Human and agent routes are discoverable without crowding the landing page.
- [ ] Adopter installation/upgrade responsibility is explicit and no external repository is modified by this agent.
- [ ] Public/private data boundaries are clear and tested.
- [ ] Evidence links identify exact source SHA, workflow run/attempt and artifact ID/digest where applicable.
- [ ] README HQ source and Technique Library revision are pinned; no unpublished candidate package is redistributed.
- [ ] Desktop/narrow layout, link integrity, headings, images/alt text and license notices are reviewed.
- [ ] Owner reviews the final README before any product-main integration.

## Exclusions

No public release, no main merge, no adopter installation or upgrade, no automatic issue filing, no private-data public CI, no mandatory Graphify/README HQ dependency, no new paid service, no advanced qualification, no meta-prompt creation, and no changes to the frozen 211-case Vault.
