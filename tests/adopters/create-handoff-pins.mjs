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
const gitBlobSha1 = bytes => createHash("sha1").update(Buffer.from("blob " + bytes.length + "\\0")).update(bytes).digest("hex");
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
assert.equal(snapshotEntry.capture.kind, "github_actions", "snapshot capture kind mismatch");
assert.equal(snapshotEntry.capture.repository.toLowerCase(), process.env.GITHUB_REPOSITORY.toLowerCase(), "snapshot capture repository mismatch");
assert.equal(snapshotEntry.capture.run_id, process.env.GITHUB_RUN_ID, "snapshot capture run ID mismatch");
assert.equal(snapshotEntry.capture.attempt, process.env.GITHUB_RUN_ATTEMPT, "snapshot capture attempt mismatch");
assert.equal(snapshotEntry.capture.workflow_sha, process.env.GITHUB_WORKFLOW_SHA, "snapshot workflow SHA mismatch");
assert.equal(snapshotEntry.capture.run_source, arch18.source_commit, "snapshot capture source mismatch");
assert.equal(snapshotEntry.capture.artifact_id, null, "snapshot must not invent an artifact ID");
assert.equal(snapshotEntry.association, null, "snapshot association must remain unset");

const releaseReport = readJson(releaseReportPath);
assert.equal(releaseReport.repository, targets.provenistem.repository, "release report repository mismatch");
assert.equal(releaseReport.version, targets.provenistem.version, "release report version mismatch");
assert.equal(releaseReport.source_commit, targets.provenistem.source_commit, "release report source mismatch");
assert.equal(releaseReport.full_asset_sha256, targets.provenistem.full_asset.sha256, "Full ZIP digest mismatch");
assert.equal(releaseReport.sha256sums_asset_sha256, targets.provenistem.sha256sums_asset.sha256, "SHA256SUMS digest mismatch");
assert.equal(releaseReport.preparation_receipt_asset_sha256, targets.provenistem.preparation_receipt_asset.sha256, "preparation receipt digest mismatch");
assert.equal(releaseReport.distribution_manifest_sha256, targets.provenistem.distribution_manifest_sha256, "distribution manifest digest mismatch");
assert.equal(releaseReport.distribution_manifest_git_blob, targets.provenistem.distribution_manifest_git_blob, "distribution manifest Git blob mismatch");
assert.equal(releaseReport.manifest_file_count, targets.provenistem.manifest_file_count, "manifest file count mismatch");
assert.equal(releaseReport.full_package_file_count, targets.provenistem.full_package_file_count, "Full package file count mismatch");
assert.equal(releaseReport.adoption_plan, "NEW_DESTINATION", "adopter plan status mismatch");
assert.equal(releaseReport.adoption_plan_writes, false, "adopter plan must be read-only");
assert.equal(releaseReport.adoption_plan_entries, targets.provenistem.full_package_file_count, "adopter plan entry count mismatch");
assert.equal(releaseReport.package_tests, "passed", "official package tests did not pass");
for (const [field, digestField] of [
  ["full_asset_file", "full_asset_sha256"],
  ["sha256sums_asset_file", "sha256sums_asset_sha256"],
  ["preparation_receipt_asset_file", "preparation_receipt_asset_sha256"],
  ["distribution_manifest_file", "distribution_manifest_sha256"]
]) {
  const file = join(handoffRoot, releaseReport[field]);
  assert.ok(existsSync(file), "release source asset missing: " + field);
  assert.equal(hashFile(file), releaseReport[digestField], "release source asset digest mismatch: " + field);
}
const developmentBranchObservationPath = join(handoffRoot, "reports/arch-development-branch-observation.json");
const currentWorkspaceStatePath = join(handoffRoot, "reports/arch-current-workspace-state.json");
const archiveImmutabilityPath = join(handoffRoot, "reports/archive-immutability.json");
const reconstructionBoundariesPath = join(handoffRoot, "reports/reconstruction-boundaries.json");
const developmentBranchObservation = readJson(developmentBranchObservationPath);
const reconstructionBoundaries = readJson(reconstructionBoundariesPath);
assert.equal(reconstructionBoundaries.schema, "veraphify-reconstruction-boundaries/v1", "unsupported reconstruction boundary report");
assert.equal(reconstructionBoundaries.run.repository, process.env.GITHUB_REPOSITORY, "reconstruction report repository mismatch");
assert.equal(reconstructionBoundaries.run.run_id, process.env.GITHUB_RUN_ID, "reconstruction report run ID mismatch");
assert.equal(reconstructionBoundaries.run.attempt, process.env.GITHUB_RUN_ATTEMPT, "reconstruction report attempt mismatch");
assert.equal(reconstructionBoundaries.run.workflow_sha, process.env.GITHUB_WORKFLOW_SHA, "reconstruction report workflow SHA mismatch");
assert.equal(reconstructionBoundaries.run.product_sha, process.env.VERAPHIFY_PRODUCT_SHA, "reconstruction report product SHA mismatch");
assert.equal(reconstructionBoundaries.source_pins.provenistem.source_commit, targets.provenistem.source_commit, "reconstruction Provenistem source pin mismatch");
assert.equal(reconstructionBoundaries.source_pins.arch_v0_0_1_7.source_commit, targets.arch.integrated.source_commit, "reconstruction A.R.C.H .1.7 source pin mismatch");
assert.equal(reconstructionBoundaries.source_pins.arch_v0_0_1_8_snapshot.source_commit, targets.arch.development.source_commit, "reconstruction A.R.C.H .1.8 source pin mismatch");
assert.equal(reconstructionBoundaries.source_pins.arch_current_workspace.source_commit, developmentBranchObservation.current_workspace_product_source, "reconstruction current A.R.C.H workspace source pin mismatch");
assert.equal(reconstructionBoundaries.observed_branch_heads.arch_main, developmentBranchObservation.observed_main_head, "reconstruction main observation mismatch");
assert.equal(reconstructionBoundaries.observed_branch_heads.arch_development, developmentBranchObservation.observed_development_head, "reconstruction development observation mismatch");
assert.equal(reconstructionBoundaries.observed_branch_heads.arch_workspace, developmentBranchObservation.observed_workspace_branch_head, "reconstruction workspace branch observation mismatch");
assert.equal(reconstructionBoundaries.workspace_observations.historical.commit, targets.arch.workspace_observation.observation_commit, "reconstruction historical workspace observation mismatch");
assert.equal(reconstructionBoundaries.workspace_observations.current.branch_head, developmentBranchObservation.observed_workspace_branch_head, "reconstruction current workspace head mismatch");
assert.equal(reconstructionBoundaries.workspace_observations.current.observation_id, developmentBranchObservation.current_workspace_observation_id, "reconstruction current workspace observation mismatch");
assert.equal(reconstructionBoundaries.replay_contract.prior_actions_artifact_required, false, "reconstruction must not require an earlier Actions artifact");
assert.equal(reconstructionBoundaries.replay_contract.prior_packet_required, false, "reconstruction must not require an earlier handoff packet");
assert.equal(reconstructionBoundaries.replay_contract.fresh_external_pins_sha256_required, true, "reconstruction must require fresh external pins");
assert.equal(reconstructionBoundaries.replay_contract.offline_replay_requires_network, false, "offline replay must remain network-independent");
assert.equal(reconstructionBoundaries.replay_contract.original_snapshot_capture_event_reconstructed, false, "original snapshot capture must not be claimed as reconstructed");
assert.equal(reconstructionBoundaries.replay_contract.original_actions_run_attestation_reconstructed, false, "original Actions attestation must not be claimed as reconstructed");
assert.ok(reconstructionBoundaries.not_reconstructible_byte_identically.some(item => item.includes("snapshot capture envelope")), "snapshot capture limit missing");
assert.ok(reconstructionBoundaries.not_reconstructible_byte_identically.some(item => item.includes("artifact ZIP")), "artifact upload limit missing");
const reconstructionBoundariesSha256 = hashFile(reconstructionBoundariesPath);
assert.equal(targets.schema, "veraphify-adopter-targets/v2", "unsupported adopter target manifest");
assert.equal(targets.arch.development.status, "unreleased_candidate", "A.R.C.H .1.8 target must remain unreleased");
assert.equal(targets.arch.main_candidate.status, "unreleased_candidate", "A.R.C.H main candidate must remain unreleased");
assert.equal(developmentBranchObservation.schema, "veraphify-arch-branch-observation/v2", "unsupported A.R.C.H branch observation schema");
assert.equal(developmentBranchObservation.repository, targets.arch.repository, "A.R.C.H branch observation repository mismatch");
assert.equal(developmentBranchObservation.integrated_source_branch, targets.arch.integrated.source_branch, "A.R.C.H .1.7 source branch mismatch");
assert.equal(developmentBranchObservation.integrated_source_commit, targets.arch.integrated.source_commit, "A.R.C.H .1.7 source commit mismatch");
assert.equal(developmentBranchObservation.integrated_source_branch_head, targets.arch.integrated.source_commit, "A.R.C.H .1.7 source branch moved");
assert.equal(developmentBranchObservation.integrated_source_is_ancestor_of_main, true, "A.R.C.H .1.7 source is not in main history");
assert.equal(developmentBranchObservation.development_branch, targets.arch.development.branch, "A.R.C.H .1.8 candidate branch mismatch");
assert.equal(developmentBranchObservation.development_branch_version, targets.arch.development.version, "A.R.C.H .1.8 development branch version mismatch");
assert.equal(developmentBranchObservation.pinned_snapshot_source, targets.arch.development.source_commit, "A.R.C.H pinned snapshot source mismatch");
assert.equal(developmentBranchObservation.pinned_snapshot_source_is_ancestor_of_development_head, true, "pinned .1.8 source is no longer in development branch history");
assert.equal(developmentBranchObservation.pinned_snapshot_source_is_ancestor_of_main, true, "pinned .1.8 source is not in current main history");
assert.equal(developmentBranchObservation.main_branch, targets.arch.main_candidate.branch, "A.R.C.H main candidate branch mismatch");
assert.equal(developmentBranchObservation.main_version, targets.arch.main_candidate.version, "A.R.C.H main candidate version mismatch");
assert.equal(developmentBranchObservation.main_readme_marks_unreleased, true, "A.R.C.H main README no longer marks .1.8 unreleased");
assert.equal(developmentBranchObservation.main_contains_integrated_source, true, "A.R.C.H main no longer contains the integrated .1.7 source");
assert.equal(developmentBranchObservation.main_contains_pinned_snapshot_source, true, "A.R.C.H main no longer contains the pinned .1.8 snapshot source");
assert.equal(developmentBranchObservation.workspace_branch, targets.arch.workspace_observation.branch, "A.R.C.H workspace branch mismatch");
assert.equal(developmentBranchObservation.pinned_historical_workspace_observation_commit, targets.arch.workspace_observation.observation_commit, "A.R.C.H historical workspace observation commit changed");
assert.equal(developmentBranchObservation.pinned_historical_workspace_observation_is_ancestor_of_current_branch_head, true, "A.R.C.H historical workspace observation is no longer in current branch history");
assert.equal(developmentBranchObservation.pinned_historical_workspace_observation_product_version, targets.arch.integrated.version, "A.R.C.H historical observation version mismatch");
assert.equal(developmentBranchObservation.pinned_historical_workspace_observation_product_source, targets.arch.integrated.source_commit, "A.R.C.H historical observation source mismatch");
assert.equal(developmentBranchObservation.observed_workspace_branch_head, developmentBranchObservation.current_workspace_state.branch_head, "A.R.C.H current workspace branch head mismatch");
assert.equal(developmentBranchObservation.current_workspace_product_version, targets.arch.main_candidate.version, "A.R.C.H current workspace product version mismatch");
assert.equal(developmentBranchObservation.current_workspace_product_source, developmentBranchObservation.observed_main_head, "A.R.C.H current workspace source is not the observed main source");
assert.equal(developmentBranchObservation.current_workspace_product_source_is_main_head, true, "A.R.C.H current workspace source is not the observed main head");
assert.equal(developmentBranchObservation.current_workspace_counts.unresolved, developmentBranchObservation.current_workspace_state.index.counts.unresolved, "A.R.C.H current unresolved count mismatch");
assert.equal(developmentBranchObservation.current_workspace_live_inventory, "unverified", "A.R.C.H live inventory must remain unverified");
assert.equal(developmentBranchObservation.current_workspace_observation_mode, "manual", "A.R.C.H workspace observation mode changed");
assert.equal(developmentBranchObservation.current_workspace_host_schedule_activation, "unverified", "A.R.C.H host schedule activation must remain unverified");
assert.equal(developmentBranchObservation.current_workspace_pending_operations, 0, "A.R.C.H current workspace has pending operations");
assert.equal(developmentBranchObservation.snapshot_uses_exact_pinned_source_not_branch_head, true, "A.R.C.H snapshot did not use its exact source pin");
const developmentBranchObservationSha256 = hashFile(developmentBranchObservationPath);
const currentWorkspaceState = readJson(currentWorkspaceStatePath);
assert.equal(currentWorkspaceState.schema, "veraphify-arch-current-workspace-state/v1", "unsupported current A.R.C.H workspace state report");
assert.equal(currentWorkspaceState.repository, targets.arch.repository, "current A.R.C.H workspace repository mismatch");
assert.equal(currentWorkspaceState.branch, targets.arch.workspace_observation.branch, "current A.R.C.H workspace branch mismatch");
assert.equal(currentWorkspaceState.branch_head, developmentBranchObservation.observed_workspace_branch_head, "current A.R.C.H workspace branch head mismatch");
assert.equal(currentWorkspaceState.product.version, targets.arch.main_candidate.version, "current A.R.C.H workspace package version mismatch");
assert.equal(currentWorkspaceState.product.source_commit, developmentBranchObservation.current_workspace_product_source, "current A.R.C.H workspace source mismatch");
assert.equal(currentWorkspaceState.product.is_main_head, true, "current A.R.C.H workspace source is not main head");
assert.equal(currentWorkspaceState.historical_observation.commit, targets.arch.workspace_observation.observation_commit, "current state historical observation pin mismatch");
assert.equal(currentWorkspaceState.historical_observation.source_commit, targets.arch.integrated.source_commit, "historical observation source mismatch");
assert.equal(currentWorkspaceState.historical_observation.version, targets.arch.integrated.version, "historical observation version mismatch");
assert.equal(currentWorkspaceState.historical_observation.unresolved_memberships, targets.arch.workspace_observation.counts.unresolved, "historical unresolved count mismatch");
assert.equal(currentWorkspaceState.authority_boundary.live_inventory, "unverified", "current A.R.C.H live inventory must remain unverified");
assert.equal(currentWorkspaceState.authority_boundary.observation_mode, "manual", "current A.R.C.H observation mode changed");
assert.equal(currentWorkspaceState.authority_boundary.host_schedule_activation, "unverified", "current A.R.C.H schedule activation must remain unverified");
assert.equal(currentWorkspaceState.authority_boundary.pending_operations, 0, "current A.R.C.H workspace has pending operations");
for (const [name, file] of Object.entries(currentWorkspaceState.files)) {
  const rawPath = join(handoffRoot, file.path);
  const raw = readFileSync(rawPath);
  assert.equal(sha256(raw), file.sha256, "current A.R.C.H workspace file SHA-256 mismatch: " + name);
  assert.equal(gitBlobSha1(raw), file.git_blob, "current A.R.C.H workspace Git blob mismatch: " + name);
}
const currentWorkspaceStateSha256 = hashFile(currentWorkspaceStatePath);
const archiveImmutability = readJson(archiveImmutabilityPath);
for (const digest of [
  archiveImmutability.provenistem.after_initial_import,
  archiveImmutability.provenistem.after_arch_v0_0_1_7_import,
  archiveImmutability.provenistem.after_arch_v0_0_1_8_snapshot,
  archiveImmutability.arch_v0_0_1_7.after_initial_import,
  archiveImmutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot
]) assert.match(digest, /^[0-9a-f]{64}$/, "invalid archive immutability digest");
assert.equal(archiveImmutability.provenistem.unchanged_after_arch_v0_0_1_7_import, true, "Provenistem archive changed after A.R.C.H .1.7 import");
assert.equal(archiveImmutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot, true, "Provenistem archive changed after A.R.C.H .1.8 snapshot");
assert.equal(archiveImmutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot, true, "A.R.C.H .1.7 archive changed after .1.8 snapshot");
const archiveImmutabilitySha256 = hashFile(archiveImmutabilityPath);
const workspaceRecord = readJson(workspaceRecordPath);
assert.equal(workspaceRecord.observation_commit, targets.arch.workspace_observation.observation_commit, "workspace observation commit mismatch");
assert.equal(workspaceRecord.installed_source_revision, targets.arch.integrated.source_commit, "workspace installed source mismatch");
assert.equal(workspaceRecord.live_inventory, "unverified", "workspace live inventory must remain unverified");
assert.equal(workspaceRecord.counts.unresolved, 31, "workspace unresolved count mismatch");
assert.equal(workspaceRecord.pending_operations, 0, "workspace pending operation count mismatch");
const workspaceRecordSha256 = hashFile(workspaceRecordPath);
const pins = {
  schema: "veraphify-adopter-handoff/v2",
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
  arch_development_branch_observation: {
    report_file: relativePath(developmentBranchObservationPath),
    report_sha256: developmentBranchObservationSha256,
    ...developmentBranchObservation
  },
  archive_immutability: {
    report_file: relativePath(archiveImmutabilityPath),
    report_sha256: archiveImmutabilitySha256,
    ...archiveImmutability
  },
  reconstruction_boundaries: {
    report_file: relativePath(reconstructionBoundariesPath),
    report_sha256: reconstructionBoundariesSha256,
    ...reconstructionBoundaries
  },
  workspace_observation: {
    record_file: relativePath(workspaceRecordPath), record_sha256: workspaceRecordSha256,
    observation_commit: workspaceRecord.observation_commit,
    installed_source_revision: workspaceRecord.installed_source_revision,
    projection_input_head: workspaceRecord.projection_input_head,
    live_inventory: workspaceRecord.live_inventory,
    counts: workspaceRecord.counts,
    historical_observation: true
  },
  workspace_current_state: {
    report_file: relativePath(currentWorkspaceStatePath),
    report_sha256: currentWorkspaceStateSha256,
    ...currentWorkspaceState
  }
};

writeFileSync(join(handoffRoot, "pins.json"), JSON.stringify(pins, null, 2) + "\n");
process.stdout.write(JSON.stringify({
  result: "handoff_pins_created", version_archives: versionArchives.length,
  snapshots: pins.snapshots.length,
  archive_entries: [...versionArchives.map(x => x.archive_file), ...pins.snapshots.map(x => x.snapshot_file)]
}, null, 2) + "\n");
