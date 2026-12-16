# README HQ workspace for Veraphify

**Workspace purpose:** design, author, validate and preserve Veraphify's human- and agent-facing repository README. This branch is a documentation workspace, not Veraphify product runtime and not an adopter installation.

## Current pinned sources

- **README HQ:** latest identified source candidate `v0.0.7.9`, commit [`99301fbb685c8a933f9b52b7c28c6bb40d26c587`](https://github.com/vixttha/README-HQ/commit/99301fbb685c8a933f9b52b7c28c6bb40d26c587). Its distribution README explicitly says this is an unpublished development candidate; this workspace uses the pinned authoring guidance as a source reference only. No README HQ distribution package is installed or redistributed here.
- **Technique Library:** released `v0.1.11`, branch [`README-Technique-Library`](https://github.com/vixttha/README-HQ/tree/README-Technique-Library), exact branch commit [`792c4647fe7746206acf68627e82adaff1af7013`](https://github.com/vixttha/README-HQ/commit/792c4647fe7746206acf68627e82adaff1af7013). It contains 1,000 technique IDs, 107 combinations and 31 presets. The library is optional; its definitions remain in that external branch.
- **Veraphify product baseline:** `v0.0.9.6` is integrated on main at [`2ec33af2ed07168793f8ccd3f341596ae9260d54`](https://github.com/vixttha/Veraphify/commit/2ec33af2ed07168793f8ccd3f341596ae9260d54), through [PR #95](https://github.com/vixttha/Veraphify/pull/95). No official GitHub release is currently published.
- **Next target:** `v0.0.9.7 — Adoption & Portability`, planning only. Its README is an explicit deliverable of that version, not a claim that proposed .9.7 features already exist.

## Workspace files

- [v0.0.9.7 README plan](VERAPHIFY-V0.0.9.7-README-PLAN.md) — current product facts, proposed reader journey, evidence rules and README acceptance requirements.
- [README authoring template](TEMPLATE.md) — current structure and review checklist.
- [Technique learning log](LEARNING.md) — historical .9.0 trial plus current v0.1.11 research.
- [README HQ source pin](README-HQ-SOURCE-PIN.json) — exact source and distribution-status record.
- [Historical v0.0.9 README plan](VERAPHIFY-MAIN-PLAN.md) — retained unchanged as the original trial record.

## Operating boundaries

1. Keep this workspace independent from Veraphify product source and the internal Provenistem catalog.
2. Use relative links for files shipped together on the same branch; pin claims about other revisions to exact commits.
3. Bind verification claims to the exact commit, workflow run and attempt; preserve artifact ID and digest when applicable.
4. Clearly separate implemented behavior, proposed .9.7 work, unverified claims and release membership.
5. Use only the minimum relevant techniques for the reader task. A 100+ technique portfolio is a research/selection aid, not a requirement to put 100 techniques into one README.
6. The agent maintaining Veraphify does not install or upgrade Veraphify in adopter repositories. Each adopter's own agent owns its installation, upgrade and local records.
7. Use public GitHub-hosted runners only for public evidence. Never publish private adopter data, source or credentials to public runners.
8. Preserve the six engineering laws: independence, composability, portability, persistence, verification and owner authority.

## Current status

The .9.7 README is not ready for publication until the exact .9.7 candidate exists, its first-use workflow is tested from a clean checkout, all links and evidence are verified, and the owner approves the final page. Do not merge this workspace into product main wholesale.
