# Veraphify

**Code memory for each project version.** Preserve a project's evidence graph and retrieve exact source citations for a selected version, with explicit provenance and verification boundaries.

**v0.0.9.7 — Verified Adoption & First-Run Experience (development candidate; not released)** · [Getting started](docs/getting-started.md) · [CLI and archive reference](docs/agent-navigation.md) · [Transfer and replay](docs/transfer-and-replay.md) · [Troubleshooting](docs/troubleshooting.md) · [Verification](docs/verification.md) · [Issue #96](https://github.com/vixttha/Veraphify/issues/96) · [Release tracker](https://github.com/vixttha/Veraphify/issues/21)

## Quickstart

### Requirements

| Task | Requirement |
| --- | --- |
| Read or verify an existing archive | Node.js 24 |
| Discover, look up or navigate an archived feature | Node.js 24 |
| Preflight a Graphify source inventory | Node.js 24 and Git |
| Import evidence | Node.js 24 and Git |
| Generate Graphify evidence | The pinned Graphify producer and Python 3.12 |
| Use Graphify MCP exploration | Optional Graphify MCP environment |

Veraphify has no package-manager installation step and no runtime dependency on Python, MCP, a database, an AI provider or a model. Git is needed when an operation must inspect committed source. Python 3.12 belongs to the pinned evidence-generation workflow, not ordinary archive reading.

### One installation procedure

Use the same source-checkout procedure on Windows, Linux and macOS. Install Git and Node.js 24 first.

```bash
git clone https://github.com/vixttha/Veraphify.git
cd Veraphify
git fetch origin work/veraphify-v0.0.9.7
git checkout --detach origin/work/veraphify-v0.0.9.7
git rev-parse HEAD
node --version
node veraphifiy.mjs --version
node veraphifiy.mjs --help
```

The checked-out branch is a moving development ref. Record the full SHA printed by `git rev-parse HEAD`; for a reproducible review, use the exact candidate SHA recorded in [issue #96](https://github.com/vixttha/Veraphify/issues/96). The expected CLI version for this candidate is `v0.0.9.7`. The candidate is not a published release and must not be mistaken for the current `main` branch.

There are no Basic/Tools/Full Veraphify installation profiles. There is one product with task-specific optional tools.

## First archive check

Use an archive that already exists and independently obtain the expected source and archive pins from a trusted record.

```bash
node veraphifiy.mjs verify \
  --archive ./veraphify-archive \
  --project OWNER/REPOSITORY \
  --version v1.2.3 \
  --source FULL_SOURCE_COMMIT_SHA \
  --archive-sha256 TRUSTED_ARCHIVE_SHA256
```

For a human or agent, supplying both independently retained pins is the recommended read-only verification path. See [verification results](docs/agent-navigation.md#verification-results) before interpreting the output.

## What Veraphify does

| Capability | Command | Effect |
| --- | --- | --- |
| Check a source inventory before Graphify | `preflight` | Read-only exact committed-blob inventory and 8 MiB budget check; no archive writes. |
| Create an immutable version archive | `import` | Writes a new entry or accepts an exact retry; never replaces conflicting history. |
| Verify an archive | `verify` | Read-only identity, structure, digest and optional independent-pin checks. |
| Retrieve exact implementation citations | `lookup` | Read-only feature lookup in one selected version. |
| Find features | `discover` | Read-only bounded ID/label discovery in one selected version. |
| Inspect relationships | `navigate` | Read-only source-backed implementation, test, documentation and change relationships. |
| Prepare investigation targets | `brief` | Read-only evidence-backed inspection targets for a caller-supplied change. |
| Preserve development revisions | `snapshot` | `import` writes a development-only snapshot; list/verify/discover/navigate read. |
| Compare exact revisions | `compare` | Read-only comparison of two independently selected version/snapshot records. |
| Preserve relationship observations | `discovery` | `add`/`append` write; review and verification commands read. |

See the complete [CLI, result and trust reference](docs/agent-navigation.md). The [development snapshot guide](docs/development-snapshots.md) and [Relationship Discoveries guide](docs/relationship-discoveries.md) describe their separate contracts.

## Verification results

| Result | What it proves |
| --- | --- |
| `checkout_validated` | Import checked the selected committed source and built the archive from those Git blobs. |
| `integrity_only` | The stored archive structure and its internal digests are consistent. |
| `source_pinned` | The selected source SHA matches the caller-supplied source pin. |
| `archive_pinned` | The archive SHA-256 matches the caller-supplied archive pin. |
| `source_and_archive_pinned` | Both supplied pins match the selected entry. |

These results are not interchangeable. An integrity-only pass does not establish that the caller's expected pins are trustworthy, that the software behaves correctly, or that a test actually ran. A graph relationship is not a test result.

## Generate evidence

Before running Graphify, calculate the exact source inventory against the committed Git tree:

```bash
node veraphifiy.mjs preflight --checkout ./project --source FULL_SOURCE_COMMIT_SHA --manifest ./graphify-manifest.json
```

Preflight is read-only. It counts the union of `source_files` and every feature-reference path once, reports each committed blob's mode, Git object ID, SHA-256 and byte size, and checks the combined inventory against **8 MiB (8,388,608 bytes)** and checks the pinned Graphify producer's per-file requirements: nonempty UTF-8 blobs no larger than **1,000,000 bytes each**. The manifest's `source_commit` must equal `--source`. Preflight does not modify the checkout or create an archive.

Preflight checks inventory paths and bytes, not the complete Graphify schema or whether every anchor resolves. The pinned Graphify producer remains responsible for full manifest validation and graph generation. Graph, receipt and total archive-entry sizes cannot be known before generation; import checks their existing limits.

Veraphify consumes evidence from the existing [pinned Graphify producer](https://github.com/vixttha/Blender-Agent-Refinement-Toolkit/tree/6af3c2025be3f51e02dca4e4502088c526aae6d1/versions/v0.0.8). The producer workflow uses Python 3.12 and its pinned dependencies. Scope the source manifest before generation; never silently exclude files to force a pass. See the [adopter walkthrough](docs/adopter-walkthrough.md).

Keep archives from private repositories in private storage. Do not put private project source or evidence on public runners.

## Adoption and independence

The .9.7 candidate has passed real-adopter qualification against the official Provenistem v0.0.2.32 Full package and the exact A.R.C.H v0.0.1.7 integrated source baseline. Provenistem's Basic, Tools and Full labels are its own distribution profiles; they are not Veraphify installation modes. The Full package is a read-only adopter test input, not a Veraphify install option or runtime dependency. A.R.C.H v0.0.1.8 remains a separate development-only snapshot comparison and must not be described as integrated or released. The handoff has also passed independent offline replay on Ubuntu and Windows. See [issue #96](https://github.com/vixttha/Veraphify/issues/96) for exact pins and candidate evidence.

## Verification status

The .9.6 baseline passed its three-job public run [49719097624](https://github.com/vixttha/Veraphify/actions/runs/49719097624). The .9.7 G3 first-run gate passed on Ubuntu and Windows in [run 49916863203](https://github.com/vixttha/Veraphify/actions/runs/49916863203), and G4 source-inventory preflight passed in [run 49921866309](https://github.com/vixttha/Veraphify/actions/runs/49921866309). G5 real-adopter qualification first passed in [run 49936080884](https://github.com/vixttha/Veraphify/actions/runs/49936080884). The exact current candidate a8f855631b84218d1c8956e74423a476fb48ffa9 then passed G6 portable offline replay and G7 cross-platform/Vault qualification in [run 49939789057](https://github.com/vixttha/Veraphify/actions/runs/49939789057), with all three Ubuntu/Windows jobs successful. G8 same-agent internal audit and merge review remain open; no merge or release is authorized. See [verification.md](docs/verification.md) for exact pins and boundaries.

Historical preview evidence remains available at [the original preview commit](https://github.com/vixttha/Veraphify/tree/66e822b56528c5f3e7b7730709d4b472ae2d5f1e).

## License and project links

Veraphify-authored code and tests are available under the [MIT license](LICENSE). Imported material and notices remain governed by their separately recorded attribution and reuse terms. [Report an issue](https://github.com/vixttha/Veraphify/issues/new/choose) · [Release tracker](https://github.com/vixttha/Veraphify/issues/21).

We use and support the open-source [Graphify project](https://github.com/Graphify-Labs/graphify). Veraphify is developed and maintained independently of Graphify Labs.

## Owner-approved engineering ecosystem laws

Decision ENGINEERING-ECOSYSTEM-LAWS-001 (2026-11-24). Mission: Build a toolkit that gives compatible LLM agents a structured engineering environment, rather than building another AI model.

<!-- engineering-laws:start -->
1. **Independence:** Every tool must remain independently installable, usable, versioned and maintained.
2. **Composability:** Installing additional tools expands the agent's capabilities without creating mandatory dependencies.
3. **Portability:** No mandatory AI provider, model, agent harness or paid execution service.
4. **Persistence:** Project knowledge, decisions, progress and evidence survive the termination of an AI session.
5. **Verification:** Development claims must be supported by reproducible, revision-bound evidence.
6. **Owner authority:** The human retains control over scope, architectural decisions, integration and releases.
<!-- engineering-laws:end -->

Remain standalone. Other tools are optional; their absence must not block normal operation. Preserve project-local authority and evidence; never automatically install, merge, synchronize or write to another tool's branch. No mandatory seventh coordinator, paid service or AI provider. Existing product scope remains authoritative. Change these laws only by explicit owner approval.

## Agent capability discovery — v1

<!-- agent-capability:v1
{"schema_version":1,"id":"veraphify","branch":"Veraphify","entrypoint":"README.md","scope":"Version archive and exact-source citations","required_ecosystem_tools":[],"authority":"owner","discovery":"read-only","versioning":"independent"}
-->

A compatible agent may enumerate the target repository's branch refs, resolve this branch to a commit, and read its entry point at that exact commit. Read-only discovery confers no execution, write, integration or release authority. If this branch or marker is absent, the tool is absent or legacy/unverified; continue independently. Check the target's own instructions and owner scope before any action. The marker describes a capability, not a required registry or package version.

Installation convention: select a reviewed exact source SHA, check the dedicated target branch and collisions, follow this product's own installation guide, and record source/target SHA and preserved product state. Never merge a template workspace wholesale into product source. Existing installations require explicit reviewed upgrades; preserve local records and prior receipts. Optional evidence links do not authorize writes. No mandatory coordinator or other ecosystem tool.
