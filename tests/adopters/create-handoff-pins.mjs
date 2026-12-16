#!/usr/bin/env node
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const args = process.argv.slice(2);
assert.equal(args.length, 11, "expected 11 handoff pin arguments");
const [archiveRoot, handoffRoot, provenistemImportPath, arch17ImportPath, arch18SnapshotPath,
  provenistemEvidencePath, arch17EvidencePath, arch18EvidencePath,
  releaseReportPath, workspaceRecordPath, targetsPath] = args;

const { entryPath, projectKey } = await import(new URL("../../lib/archive.mjs", import.meta.url));
const { PRODUCER } = await import(new URL("../../lib/snapshots.mjs", import.meta.url));
const targets = JSON.parse(readFileSync(targetsPath, "utf8"));
const readJson = path => JSON.parse(readFileSync(path, "utf8"));
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const hashFile = path => sha256(readFileSync(path));
const relativePath = path => {
  const value = relative(handoffRoot, path).split(sep).join("/");
  assert.ok(value && value !== ".." && !value.startsWith("../") && !value.startsWith("/"),
    "handoff path escapes the packet root");
  return value;
};
const bucket = (project, version) => sha256(Buffer.from(JSON.stringify([projectKey(project), version])));

const versionTargets = [
  { id: "provenistem", project: targets.provenistem.repository, version: targets.provenistem.version,
    source: targets.provenistem.source_commit, importPath: provenistemImportPath, evidencePath: provenistemEvidencePath },
  { id: "arch-v0.0.1.7", project: targets.arch.repository, version: targets.arch.integrated.version,
    source: targets.arch.integrated.source_commit, importPath: arch17ImportPath, evidencePath: arch17EvidencePath }
];

const versionArchives = [];
for (const item of versionTargets) {
  const importResult = readJson(item.importPath);
  const file = entryPath(archiveRoot, item.project, item.version);
  assert.ok(existsSync(file), item.id + ": archive entry missing");
  const entry = readJson(file);
  const actual = hashFile(file);
  assert.equal(importResult.source, item.source, item.id + ": import source mismatch");
  assert.equal(importResult.verification, "checkout_validated", item.id + ": import was not checkout-validated");
  assert.equal(entry.project.toLowerCase(), item.project.toLowerCase(), item.id + ": archive project mismatch");
  assert.equal(entry.version, item.version, item.id + ": archive version mismatch");
  assert.equal(entry.source, item.source, item.id + ": archive source mismatch");
  assert.equal(importResult.archive_sha256, actual, item.id + ": independent archive digest mismatch");
  assert.equal(entry.format, 2, item.id + ": unexpected archive format");
  const graphFile = join(item.evidencePath, "graph.json");
  const receiptFile = join(item.evidencePath, "receipt.json");
  const graphDigest = hashFile(graphFile);
  const receiptDigest = hashFile(receiptFile);
  assert.equal(graphDigest, importResult.graph_sha256, item.id + ": graph digest mismatch");
  assert.equal(receiptDigest, importResult.receipt_sha256, item.id + ": receipt digest mismatch");
  assert.equal(sha256(Buffer.from(entry.graph, "base64")), graphDigest, item.id + ": archived graph bytes mismatch");
  assert.equal(sha256(Buffer.from(entry.receipt, "base64")), receiptDigest, item.id + ": archived receipt bytes mismatch");
  versionArchives.push({
    id: item.id, project: item.project, version: item.version, source: item.source,
    archive_file: relativePath(file), archive_sha256: actual, archive_format: entry.format,
    graph_sha256: graphDigest, receipt_sha256: receiptDigest
  });
}

const arch18 = targets.arch.development;
const snapshotImport = readJson(arch18SnapshotPath);
const snapshotBucket = bucket(targets.arch.repository, arch18.version);
const snapshotFile = join(archiveRoot, "development-v1", snapshotBucket, arch18.source_commit + ".json");
assert.ok(existsSync(snapshotFile), "A.R.C.H .1.8 development snapshot missing");
const snapshotEntry = readJson(snapshotFile);
const snapshotDigest = hashFile(snapshotFile);
assert.equal(snapshotImport.source, arch18.source_commit, "snapshot source mismatch");
assert.equal(snapshotImport.verification, "checkout_validated", "snapshot was not checkout-validated");
assert.equal(snapshotImport.source_tree, snapshotEntry.source_tree, "snapshot source tree mismatch");
assert.equal(snapshotImport.snapshot_sha256, snapshotDigest, "independent snapshot digest mismatch");
assert.equal(snapshotEntry.snapshot_schema, 1, "unexpected snapshot schema");
assert.equal(snapshotEntry.status, "development_only", ".1.8 snapshot must remain development-only");
assert.deepEqual(snapshotEntry.producer, PRODUCER, "snapshot producer differs from the CLI's exact producer pin");
assert.equal(PRODUCER.repository, targets.graphify.repository, "snapshot producer repository mismatch");
assert.equal(PRODUCER.commit, targets.graphify.commit, "snapshot producer commit mismatch");
assert.equal(PRODUCER.path, targets.graphify.path, "snapshot producer path mismatch");
assert.equal(PRODUCER.version, targets.graphify.version, "snapshot producer version mismatch");
assert.ok(!existsSync(entryPath(archiveRoot, targets.arch.repository, arch18.version)),
  ".1.8 must not be written as a regular integrated version archive");
assert.equal(snapshotEntry.evidence.source, arch18.source_commit, "snapshot evidence source mismatch");

const releaseReport = readJson(releaseReportPath);
const workspaceRecord = readJson(workspaceRecordPath);
const workspaceRecordSha256 = hashFile(workspaceRecordPath);
const pins = {
  schema: "veraphify-adopter-handoff/v1",
  archive_root: "archive",
  runtime: { node: process.version },
  producer: targets.graphify,
  run: {
    repository: process.env.GITHUB_REPOSITORY,
    run_id: process.env.GITHUB_RUN_ID,
    attempt: process.env.GITHUB_RUN_ATTEMPT,
    workflow_sha: process.env.GITHUB_WORKFLOW_SHA,
    product_sha: process.env.VERAPHIFY_PRODUCT_SHA
  },
  version_archives: versionArchives,
  snapshots: [{
    id: "arch-v0.0.1.8", project: targets.arch.repository, version: arch18.version,
    source: arch18.source_commit, snapshot_file: relativePath(snapshotFile),
    snapshot_sha256: snapshotDigest, snapshot_schema: snapshotEntry.snapshot_schema,
    status: snapshotEntry.status, provenance: "caller_supplied_capture_not_ci_attestation"
  }],
  provenistem_release: releaseReport,
  workspace_observation: {
    record_file: relativePath(workspaceRecordPath), record_sha256: workspaceRecordSha256,
    observation_commit: workspaceRecord.observation_commit,
    installed_source_revision: workspaceRecord.installed_source_revision,
    projection_input_head: workspaceRecord.projection_input_head,
    live_inventory: workspaceRecord.live_inventory,
    counts: workspaceRecord.counts
  }
};

writeFileSync(join(handoffRoot, "pins.json"), JSON.stringify(pins, null, 2) + "\n");
process.stdout.write(JSON.stringify({
  result: "handoff_pins_created", version_archives: versionArchives.length,
  snapshots: pins.snapshots.length,
  archive_entries: [...versionArchives.map(x => x.archive_file), ...pins.snapshots.map(x => x.snapshot_file)]
}, null, 2) + "\n");
