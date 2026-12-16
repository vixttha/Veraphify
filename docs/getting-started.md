# Getting started with Veraphify v0.0.9.7

This guide is for the reviewed development candidate on `work/veraphify-v0.0.9.7`. It is not a public release or a change to `main`. Use the exact candidate SHA recorded in [issue #96](https://github.com/vixttha/Veraphify/issues/96) when reproducibility matters.

## 1. Requirements by task

- **Read, verify, discover, lookup or navigate existing archives:** Node.js 24.
- **Import evidence or inspect a committed checkout:** Node.js 24 and Git.
- **Generate Graphify evidence:** the exact pinned Graphify producer and Python 3.12 with its hash-locked dependencies.
- **Explore a graph with Graphify MCP:** optional Graphify MCP environment.

You do not need Python, MCP, a database, an AI provider, a model or a package-manager install to read an existing Veraphify archive.

## 2. Obtain the product

Use the same source-checkout procedure on every operating system. The command spelling differs only where the shell requires it.

### Windows PowerShell

```powershell
git clone https://github.com/vixttha/Veraphify.git
Set-Location .\Veraphify
git fetch origin work/veraphify-v0.0.9.7
git checkout --detach origin/work/veraphify-v0.0.9.7
git rev-parse HEAD
node --version
node .\veraphifiy.mjs --version
node .\veraphifiy.mjs --help
```

### Linux/macOS Bash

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

Record the full SHA from `git rev-parse HEAD`. The branch is a moving ref; for a reproducible run use the exact candidate SHA in issue #96. No `npm install` is required.

## 3. Read an existing archive first

A read-only verification requires an explicit archive directory, project and version:

```powershell
node .\veraphifiy.mjs verify --archive .\archive --project OWNER/REPOSITORY --version v1.2.3 --source FULL_SOURCE_COMMIT_SHA --archive-sha256 TRUSTED_ARCHIVE_SHA256
```

Use the same selectors with `discover`, `lookup`, `navigate` and `brief`. Obtain source and archive pins separately from the archive packet. Do not treat a digest copied only from the archive being checked as an independent trust anchor.

## 4. Import only after source selection

Import requires the exact committed source SHA, its Git checkout and the Graphify evidence directory:

```powershell
node .\veraphifiy.mjs import --archive .\archive --project OWNER/REPOSITORY --version v1.2.3 --source FULL_SOURCE_COMMIT_SHA --checkout .\project --evidence .\evidence
```

The source commit must exist in the selected checkout. The source inventory is read from committed Git blobs, not the working tree. Import creates an immutable entry; a conflicting existing project/version entry cannot be replaced.

## 5. Understand the result

- `checkout_validated` means import inspected the selected committed source.
- `integrity_only` means internal archive structure and digests are consistent.
- `source_pinned` means the caller's source pin matches.
- `archive_pinned` means the caller's archive digest matches.
- `source_and_archive_pinned` means both supplied pins match.

None of these claims that the software behaves correctly or that a test ran. See [the full command and trust reference](agent-navigation.md).

## 6. Generate evidence only when needed

The pinned Graphify producer is separate from Veraphify. Its workflow uses Python 3.12. Keep the combined distinct committed source inventory within 8 MiB, and also respect the separate graph, receipt and total-entry limits. Scope the manifest before generation; never silently omit files to force a pass. The .9.7 preflight command will be documented here after its implementation and regression tests pass.

## 7. Keep data in the right place

Private source and evidence must stay in private storage and must never be sent to public runners. The public qualification fixtures use public repositories and disposable workspaces only. Keep independently trusted pins outside the packet they verify.
