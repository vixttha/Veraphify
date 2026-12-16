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

A read-only verification requires an explicit archive directory, project and version. Use both independently retained pins when available.

**Windows PowerShell**

```powershell
node .\veraphifiy.mjs verify --archive .\archive --project OWNER/REPOSITORY --version v1.2.3 --source FULL_SOURCE_COMMIT_SHA --archive-sha256 TRUSTED_ARCHIVE_SHA256
```

**Linux/macOS Bash**

```bash
node veraphifiy.mjs verify --archive ./archive --project OWNER/REPOSITORY --version v1.2.3 --source FULL_SOURCE_COMMIT_SHA --archive-sha256 TRUSTED_ARCHIVE_SHA256
```

Use the same selectors with `discover`, `lookup`, `navigate` and `brief`. Obtain source and archive pins separately from the archive packet. Do not treat a digest copied only from the archive being checked as an independent trust anchor.

## 4. Preflight the source inventory

After selecting the exact source commit and preparing the Graphify manifest, run preflight **before** generating evidence.

**Windows PowerShell**

```powershell
node .\veraphifiy.mjs preflight --checkout .\project --source FULL_SOURCE_COMMIT_SHA --manifest .\graphify-manifest.json
```

**Linux/macOS Bash**

```bash
node veraphifiy.mjs preflight --checkout ./project --source FULL_SOURCE_COMMIT_SHA --manifest ./graphify-manifest.json
```

The manifest's `source_commit` must exactly match `--source`. Preflight resolves the union of `source_files` and every feature-reference path against the committed Git tree, counts each unique path once, and checks ordinary Git blob modes and exact blob sizes. It passes at exactly 8,388,608 bytes and rejects one byte over with the exact total and first path that crosses the limit. It also checks the pinned Graphify producer's per-file requirements: each source blob must be nonempty, valid UTF-8 and no larger than 1,000,000 bytes.

Preflight is read-only. It does not edit the checkout, exclude files, generate Graphify evidence or create an archive. It checks inventory paths, not the full Graphify schema or anchor existence. Graphify validates the complete manifest; Veraphify import checks graph, receipt and total archive-entry limits after generation.

## 5. Generate Graphify evidence

Use the exact pinned Graphify producer and its Python 3.12 environment. Generate the graph and receipt from the same checkout and full source commit used for preflight. Keep the resulting evidence directory together; Veraphify import expects `graph.json` and `receipt.json`.

Python 3.12 is required for this producer workflow only. It is not required to read or verify an existing Veraphify archive.

## 6. Import the evidence

Import requires the exact committed source SHA, its Git checkout and the generated Graphify evidence directory.

**Windows PowerShell**

```powershell
node .\veraphifiy.mjs import --archive .\archive --project OWNER/REPOSITORY --version v1.2.3 --source FULL_SOURCE_COMMIT_SHA --checkout .\project --evidence .\evidence
```

**Linux/macOS Bash**

```bash
node veraphifiy.mjs import --archive ./archive --project OWNER/REPOSITORY --version v1.2.3 --source FULL_SOURCE_COMMIT_SHA --checkout ./project --evidence ./evidence
```

The source commit must exist in the selected checkout. Import uses the same canonical source-inventory inspection as preflight and reads committed Git blobs, not working-tree file sizes. Import creates an immutable entry; a conflicting existing project/version entry cannot be replaced.

## 7. Independently verify the imported archive

Record the `archive_sha256` returned by import in a separate trusted record. Then verify with both the full source commit and that independently retained archive digest:

```powershell
node .\veraphifiy.mjs verify --archive .\archive --project OWNER/REPOSITORY --version v1.2.3 --source FULL_SOURCE_COMMIT_SHA --archive-sha256 TRUSTED_ARCHIVE_SHA256
```

A source pin and archive pin establish identity/integrity only to the extent that the pins themselves are trusted. They do not prove that the source software behaves correctly or that a test ran.

## 8. Keep data in the right place

Private source and evidence must stay in private storage and must never be sent to public runners. The public qualification fixtures use public repositories and disposable workspaces only. Keep independently trusted pins outside the packet they verify.
