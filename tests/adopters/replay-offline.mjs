#!/usr/bin/env node
import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [handoffArg, expectedPinsSha256, reportArg] = process.argv.slice(2);
if (!handoffArg || !expectedPinsSha256) {
  throw new Error("Usage: replay-offline.mjs <handoff-directory> <trusted-pins-sha256> [report-path]");
}

const handoffRoot = resolve(handoffArg);
const reportPath = resolve(reportArg || join(process.cwd(), "offline-adopter-replay.json"));
const cliPath = fileURLToPath(new URL("../../veraphifiy.mjs", import.meta.url));
const fixturesRoot = fileURLToPath(new URL("../fixtures/adopters/", import.meta.url));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const gitBlobSha1 = (bytes) => createHash("sha1").update(Buffer.from("blob " + bytes.length + "\0")).update(bytes).digest("hex");

function verifyExternalPins(bytes, expected) {
  assert.match(expected, /^[0-9a-f]{64}$/, "trusted pins digest must be lowercase SHA-256");
  const actual = hash(bytes);
  if (actual !== expected) throw new Error("External pins SHA-256 mismatch");
  return actual;
}

function safeFile(root, relativePath) {
  assert.equal(typeof relativePath, "string", "packet path must be a string");
  assert.ok(relativePath.length > 0, "packet path must not be empty");
  assert.ok(!isAbsolute(relativePath), "absolute packet paths are forbidden");
  assert.ok(!relativePath.includes(".."), "parent traversal is forbidden");
  assert.ok(!relativePath.includes("\\"), "packet paths must use forward slashes");
  assert.ok(!relativePath.includes(":"), "drive-qualified packet paths are forbidden");
  const expectDirectory = relativePath.endsWith("/");
  const normalized = expectDirectory ? relativePath.slice(0, -1) : relativePath;
  const parts = normalized.split("/");
  assert.ok(parts.length > 0 && parts.every(part => part && part !== "." && part !== ".."),
    "empty and dot path segments are forbidden");
  const rootInfo = lstatSync(root);
  assert.ok(rootInfo.isDirectory() && !rootInfo.isSymbolicLink(), "packet root must be a real directory");
  const resolvedRoot = realpathSync(root);
  let resolved = resolvedRoot;
  for (let index = 0; index < parts.length; index += 1) {
    resolved = join(resolved, parts[index]);
    const info = lstatSync(resolved);
    assert.ok(!info.isSymbolicLink(), "symbolic links are not allowed in handoff paths");
    if (index < parts.length - 1 || expectDirectory) {
      assert.ok(info.isDirectory(), "handoff path parent is not a directory");
    } else {
      assert.ok(info.isFile(), "handoff path must be a regular file");
    }
  }
  const actual = realpathSync(resolved);
  const fromRoot = relative(resolvedRoot, actual);
  assert.ok(fromRoot && fromRoot !== ".." && !fromRoot.startsWith(".." + sep) && !isAbsolute(fromRoot),
    "packet path escaped the packet root");
  return actual;
}

function assertRejectsSymlinkEscape() {
  const root = mkdtempSync(join(tmpdir(), "veraphify-packet-root-"));
  const outside = mkdtempSync(join(tmpdir(), "veraphify-packet-outside-"));
  try {
    mkdirSync(join(root, "reports"));
    writeFileSync(join(outside, "outside.json"), "{}\n");
    symlinkSync(outside, join(root, "reports", "outside"), process.platform === "win32" ? "junction" : "dir");
    assert.throws(() => safeFile(root, "reports/outside/outside.json"), /symbolic links|packet root/i);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
}
assertRejectsSymlinkEscape();
function readJson(root, relativePath) {
  return JSON.parse(readFileSync(safeFile(root, relativePath), "utf8"));
}

function cliEnvironment() {
  return {
    ...process.env,
    GIT_ALLOW_PROTOCOL: "file",
    GIT_TERMINAL_PROMPT: "0",
    GIT_CONFIG_NOSYSTEM: "1",
    HTTP_PROXY: "http://127.0.0.1:9",
    HTTPS_PROXY: "http://127.0.0.1:9",
    ALL_PROXY: "http://127.0.0.1:9",
    NO_PROXY: ""
  };
}

function runCli(args, cwd, env) {
  const output = execFileSync(process.execPath, [cliPath, ...args], {
    cwd, env, encoding: "utf8", timeout: 30000, maxBuffer: 32 * 1024 * 1024
  });
  return JSON.parse(output);
}

function runCliRaw(args, cwd, env) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd, env, encoding: "utf8", timeout: 30000, maxBuffer: 32 * 1024 * 1024
  });
}

function assertCliRejects(args, cwd, env, label) {
  const result = runCliRaw(args, cwd, env);
  if (result.error || result.status !== 0) return;
  let accepted = false;
  try {
    accepted = JSON.parse(result.stdout).verification === "source_and_archive_pinned";
  } catch {
    accepted = false;
  }
  assert.equal(accepted, false, label + " was incorrectly accepted");
}

function loadFixture(name) {
  return JSON.parse(readFileSync(join(fixturesRoot, name), "utf8"));
}

function assertExactSourceCitations(citations, archiveEntry, fixture, featureId, label) {
  const feature = fixture.features.find((item) => item.id === featureId);
  assert.ok(feature, label + ": feature fixture is missing");
  const expected = feature.implemented_in || [];
  assert.ok(expected.length > 0, label + ": no implemented_in fixture entries");
  assert.ok(Array.isArray(archiveEntry.blobs), label + ": archive evidence source blobs are missing");
  const blobs = new Map(archiveEntry.blobs.map(([path, encoded]) => [path, Buffer.from(encoded, "base64")]));
  const observed = new Set();
  for (const citation of citations) {
    const item = expected.find((candidate) => candidate.path === citation.path);
    if (!item) continue;
    assert.ok(Number.isInteger(citation.line) && citation.line > 0, label + ": invalid citation line for " + citation.path);
    const bytes = blobs.get(item.path);
    assert.ok(bytes, label + ": source blob is missing for " + item.path);
    const lines = bytes.toString("utf8").split(/\r?\n/);
    assert.ok(lines[citation.line - 1]?.includes(item.anchor), label + ": citation does not identify the pinned implementation anchor");
    observed.add(item.path);
  }
  assert.deepEqual([...observed].sort(), expected.map((item) => item.path).sort(), label + ": exact implementation citations are incomplete");
}

function assertExactRelationshipCitations(relationships, archiveEntry, fixture, featureId, relation, label) {
  const feature = fixture.features.find((item) => item.id === featureId);
  assert.ok(feature, label + ": feature fixture is missing");
  const expected = feature[relation] || [];
  const edges = relationships.filter((item) => item.relation === relation);
  assert.equal(edges.length, expected.length, label + ": unexpected " + relation + " edge count");
  assert.ok(Array.isArray(archiveEntry.blobs), label + ": archive evidence source blobs are missing");
  const blobs = new Map(archiveEntry.blobs.map(([path, encoded]) => [path, Buffer.from(encoded, "base64")]));
  const observed = new Set();
  for (const edge of edges) {
    const citation = edge.citation;
    const bytes = blobs.get(citation.path);
    assert.ok(bytes, label + ": source blob is missing for " + citation.path);
    const lines = bytes.toString("utf8").split(/\r?\n/);
    assert.ok(Number.isInteger(citation.line) && citation.line > 0 && citation.line <= lines.length, label + ": invalid " + relation + " source line");
    const matches = expected.filter(item => item.path === citation.path && lines[citation.line - 1].includes(item.anchor));
    assert.equal(matches.length, 1, label + ": citation does not resolve to one exact " + relation + " anchor");
    observed.add(matches[0].path + "\0" + matches[0].anchor);
  }
  const expectedKeys = expected.map(item => item.path + "\0" + item.anchor).sort();
  assert.deepEqual([...observed].sort(), expectedKeys, label + ": not every " + relation + " anchor was returned");
}

function verifyArchiveEntry(packetRoot, entry) {
  const raw = readFileSync(safeFile(packetRoot, entry.archive_file));
  assert.equal(hash(raw), entry.archive_sha256, entry.id + ": archive byte digest mismatch");
  const archiveEntry = JSON.parse(raw.toString("utf8"));
  assert.equal(archiveEntry.format, entry.archive_format, entry.id + ": archive format mismatch");
  assert.equal(archiveEntry.project.toLowerCase(), entry.project.toLowerCase(), entry.id + ": project identity mismatch");
  assert.equal(archiveEntry.version, entry.version, entry.id + ": version identity mismatch");
  assert.equal(archiveEntry.source, entry.source, entry.id + ": source identity mismatch");
  const graphBytes = Buffer.from(archiveEntry.graph, "base64");
  const receiptBytes = Buffer.from(archiveEntry.receipt, "base64");
  assert.equal(hash(graphBytes), entry.graph_sha256, entry.id + ": graph digest mismatch");
  assert.equal(hash(receiptBytes), entry.receipt_sha256, entry.id + ": receipt digest mismatch");
  assert.equal(archiveEntry.receipt_sha256, entry.receipt_sha256, entry.id + ": embedded receipt digest mismatch");
  const receipt = JSON.parse(receiptBytes.toString("utf8"));
  assert.equal(receipt.repository.toLowerCase(), entry.project.toLowerCase(), entry.id + ": receipt repository mismatch");
  assert.equal(receipt.source_commit, entry.source, entry.id + ": receipt source mismatch");
  assert.equal(receipt.graph_sha256, entry.graph_sha256, entry.id + ": receipt graph digest mismatch");
  assert.ok(Array.isArray(archiveEntry.blobs), entry.id + ": archive source blobs are missing");
  const blobMap = new Map(archiveEntry.blobs.map(([path, encoded]) => [path, Buffer.from(encoded, "base64")]));
  assert.deepEqual([...blobMap.keys()].sort(), Object.keys(receipt.source_sha256).sort(), entry.id + ": source inventory and blob paths differ");
  assert.deepEqual([...receipt.source_files].sort(), [...blobMap.keys()].sort(), entry.id + ": receipt source file list differs");
  for (const [path, expected] of Object.entries(receipt.source_sha256)) {
    assert.equal(hash(blobMap.get(path)), expected, entry.id + ": source blob digest mismatch for " + path);
  }
  return { archiveEntry, receipt };
}

const pinsPath = safeFile(handoffRoot, "pins.json");
const pinsBytes = readFileSync(pinsPath);
const pinsSha256 = verifyExternalPins(pinsBytes, expectedPinsSha256);
const pins = JSON.parse(pinsBytes.toString("utf8"));
assert.equal(pins.schema, "veraphify-adopter-handoff/v3");
assert.equal(pins.archive_root, "archive");
assert.equal(pins.version_archives.length, 2);
assert.equal(pins.snapshots.length, 1);

for (const [environmentName, pinName] of [
  ["GITHUB_RUN_ID", "run_id"],
  ["GITHUB_RUN_ATTEMPT", "attempt"],
  ["GITHUB_WORKFLOW_SHA", "workflow_sha"],
  ["VERAPHIFY_PRODUCT_SHA", "product_sha"]
]) {
  if (process.env[environmentName]) assert.equal(pins.run[pinName], process.env[environmentName], "handoff " + pinName + " does not match this run");
}
if (process.env.GITHUB_REPOSITORY) assert.equal(pins.run.repository.toLowerCase(), process.env.GITHUB_REPOSITORY.toLowerCase());

const minimalRoot = mkdtempSync(join(tmpdir(), "veraphify-offline-adopter-"));
try {
  for (const directory of ["archive", "manifests", "reports", "workspace-current"]) {
    cpSync(safeFile(handoffRoot, directory + "/"), join(minimalRoot, directory), { recursive: true });
  }
  copyFileSync(pinsPath, join(minimalRoot, "pins.json"));
  assert.equal(existsSync(join(minimalRoot, "source-assets")), false, "offline replay copy must omit source assets");

  const archiveRoot = join(minimalRoot, pins.archive_root);
  const env = cliEnvironment();
  const targets = readJson(minimalRoot, "manifests/targets.json");
  const archiveResults = new Map();

  for (const entry of pins.version_archives) {
    const verified = verifyArchiveEntry(minimalRoot, entry);
    archiveResults.set(entry.id, verified.archiveEntry);
    const result = runCli(["verify", "--archive", archiveRoot, "--project", entry.project, "--version", entry.version,
      "--source", entry.source, "--archive-sha256", entry.archive_sha256], minimalRoot, env);
    assert.equal(result.verification, "source_and_archive_pinned", entry.id + ": CLI archive verification failed");
  }

  const provenistem = pins.version_archives.find((entry) => entry.id === "provenistem");
  const arch17 = pins.version_archives.find((entry) => entry.id === "arch-v0.0.1.7");
  const arch18 = pins.snapshots.find((entry) => entry.id === "arch-v0.0.1.8");
  assert.ok(provenistem && arch17 && arch18, "expected adopter identities are missing");
  assert.equal(provenistem.source, targets.provenistem.source_commit);
  assert.equal(arch17.source, targets.arch.integrated.source_commit);
  assert.equal(arch18.source, targets.arch.development.source_commit);
  assert.equal(arch18.version, targets.arch.development.version);

  const release = pins.provenistem_release;
  const releaseReport = readJson(minimalRoot, "reports/provenistem-release-verification.json");
  assert.deepEqual(releaseReport, release, "Provenistem release report and trusted pins differ");
  assert.equal(release.repository, targets.provenistem.repository);
  assert.equal(release.version, targets.provenistem.version);
  assert.equal(release.source_commit, targets.provenistem.source_commit);
  assert.equal(release.profile, "full");
  assert.equal(release.distribution_manifest_sha256, targets.provenistem.distribution_manifest_sha256);
  assert.equal(release.full_asset_name, targets.provenistem.full_asset.name);
  assert.equal(release.full_asset_sha256, targets.provenistem.full_asset.sha256);
  assert.equal(release.full_asset_bytes, targets.provenistem.full_asset.size);
  assert.equal(release.sha256sums_asset_sha256, targets.provenistem.sha256sums_asset.sha256);
  assert.equal(release.preparation_receipt_asset_sha256, targets.provenistem.preparation_receipt_asset.sha256);
  assert.equal(release.distribution_manifest_git_blob, targets.provenistem.distribution_manifest_git_blob);
  assert.equal(release.adoption_plan, "NEW_DESTINATION");
  assert.equal(release.adoption_plan_writes, false);
  assert.equal(release.adoption_plan_entries, 35);
  assert.equal(release.package_tests, "passed");

  const immutability = readJson(minimalRoot, pins.archive_immutability.report_file);
  assert.equal(hash(readFileSync(safeFile(minimalRoot, pins.archive_immutability.report_file))), pins.archive_immutability.report_sha256);
  assert.equal(immutability.provenistem.after_initial_import, provenistem.archive_sha256);
  assert.equal(immutability.provenistem.after_arch_v0_0_1_7_import, provenistem.archive_sha256);
  assert.equal(immutability.provenistem.after_arch_v0_0_1_8_snapshot, provenistem.archive_sha256);
  assert.equal(immutability.provenistem.unchanged_after_arch_v0_0_1_7_import, true);
  assert.equal(immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot, true);
  assert.equal(immutability.arch_v0_0_1_7.after_initial_import, arch17.archive_sha256);
  assert.equal(immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot, arch17.archive_sha256);
  assert.equal(immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot, true);

  const workspace = readJson(minimalRoot, pins.workspace_observation.record_file);
  assert.equal(hash(readFileSync(safeFile(minimalRoot, pins.workspace_observation.record_file))), pins.workspace_observation.record_sha256);
  assert.equal(workspace.observation_commit, targets.arch.workspace_observation.observation_commit);
  assert.equal(workspace.installed_source_revision, arch17.source);
  assert.equal(workspace.live_inventory, "unverified");
  assert.equal(workspace.counts.unresolved, 31);
  assert.equal(workspace.counts.branch_records, 35);
  assert.equal(workspace.pending_operations, 0);

  const reconstructionPath = pins.reconstruction_boundaries.report_file;
  const reconstruction = readJson(minimalRoot, reconstructionPath);
  assert.equal(hash(readFileSync(safeFile(minimalRoot, reconstructionPath))), pins.reconstruction_boundaries.report_sha256);
  assert.equal(reconstruction.schema, "veraphify-reconstruction-boundaries/v2");
  for (const [key, value] of Object.entries(pins.run)) assert.equal(reconstruction.run[key], value, "reconstruction run context mismatch: " + key);
  assert.equal(reconstruction.source_pins.provenistem.source_commit, provenistem.source);
  assert.equal(reconstruction.source_pins.arch_v0_0_1_7.source_commit, arch17.source);
  assert.equal(reconstruction.source_pins.arch_v0_0_1_8_snapshot.source_commit, arch18.source);
  assert.equal(reconstruction.source_pins.arch_current_workspace.source_commit, pins.arch_development_branch_observation.current_workspace_product_source);
  assert.equal(reconstruction.workspace_observations.historical.commit, targets.arch.workspace_observation.observation_commit);
  assert.equal(reconstruction.workspace_observations.current.branch_head, pins.arch_development_branch_observation.observed_workspace_branch_head);
  assert.equal(reconstruction.workspace_observations.current.observation_id, pins.arch_development_branch_observation.current_workspace_observation_id);
  assert.equal(reconstruction.replay_contract.prior_actions_artifact_required, false);
  assert.equal(reconstruction.replay_contract.prior_packet_required, false);
  assert.equal(reconstruction.replay_contract.regenerate_from_pinned_public_sources, true);
  assert.equal(reconstruction.replay_contract.fresh_external_pins_sha256_required, true);
  assert.equal(reconstruction.replay_contract.offline_replay_requires_network, false);
  assert.equal(reconstruction.replay_contract.original_snapshot_capture_event_reconstructed, false);
  assert.equal(reconstruction.replay_contract.original_actions_run_attestation_reconstructed, false);
  assert.ok(reconstruction.not_reconstructible_byte_identically.some(item => item.includes("snapshot capture envelope")));
  assert.ok(reconstruction.not_reconstructible_byte_identically.some(item => item.includes("artifact ZIP")));

  const branchObservation = readJson(minimalRoot, pins.arch_development_branch_observation.report_file);
  assert.equal(hash(readFileSync(safeFile(minimalRoot, pins.arch_development_branch_observation.report_file))), pins.arch_development_branch_observation.report_sha256);
  assert.equal(targets.schema, "veraphify-adopter-targets/v2");
  assert.equal(targets.arch.development.status, "unreleased_candidate");
  assert.equal(targets.arch.main_candidate.status, "unreleased_candidate");
  assert.equal(branchObservation.schema, "veraphify-arch-branch-observation/v3");
  assert.equal(branchObservation.repository, targets.arch.repository);
  assert.equal(branchObservation.integrated_source_branch, targets.arch.integrated.source_branch);
  assert.equal(branchObservation.integrated_source_commit, arch17.source);
  assert.equal(branchObservation.integrated_source_branch_head, arch17.source);
  assert.equal(branchObservation.integrated_source_is_ancestor_of_main, true);
  assert.equal(branchObservation.development_branch, targets.arch.development.branch);
  assert.equal(branchObservation.development_branch_version, targets.arch.development.version);
  assert.equal(branchObservation.pinned_snapshot_source, arch18.source);
  assert.equal(branchObservation.pinned_snapshot_source_is_ancestor_of_development_head, true);
  assert.equal(branchObservation.pinned_snapshot_source_is_ancestor_of_main, true);
  assert.equal(branchObservation.main_branch, targets.arch.main_candidate.branch);
  assert.equal(branchObservation.observed_main_head, pins.arch_development_branch_observation.observed_main_head);
  assert.equal(branchObservation.main_version, targets.arch.main_candidate.version);
  assert.equal(branchObservation.main_readme_marks_unreleased, true);
  assert.equal(branchObservation.main_contains_integrated_source, true);
  assert.equal(branchObservation.main_contains_pinned_snapshot_source, true);
  assert.equal(branchObservation.workspace_branch, targets.arch.workspace_observation.branch);
  assert.equal(branchObservation.pinned_historical_workspace_observation_commit, targets.arch.workspace_observation.observation_commit);
  assert.equal(branchObservation.pinned_historical_workspace_observation_is_ancestor_of_current_branch_head, true);
  assert.equal(branchObservation.pinned_historical_workspace_observation_product_version, targets.arch.integrated.version);
  assert.equal(branchObservation.pinned_historical_workspace_observation_product_source, targets.arch.integrated.source_commit);
  assert.equal(branchObservation.observed_workspace_branch_head, branchObservation.current_workspace_state.branch_head);
  assert.equal(reconstruction.observed_branch_heads.arch_workspace, branchObservation.observed_workspace_branch_head);
  assert.equal(branchObservation.current_workspace_product_version, targets.arch.main_candidate.version);
  assert.equal(branchObservation.current_workspace_product_source, branchObservation.observed_main_head);
  assert.equal(branchObservation.current_workspace_product_source_is_main_head, true);
  assert.equal(branchObservation.current_workspace_counts.unresolved, branchObservation.current_workspace_state.index.counts.unresolved);
  assert.equal(branchObservation.current_workspace_live_inventory, "unverified");
  assert.equal(branchObservation.current_workspace_observation_mode, "manual");
  assert.equal(branchObservation.current_workspace_host_schedule_activation, "unverified");
  assert.equal(branchObservation.current_workspace_pending_operations, 0);
  assert.equal(branchObservation.snapshot_uses_exact_pinned_source_not_branch_head, true);

  const currentWorkspace = readJson(minimalRoot, pins.workspace_current_state.report_file);
  assert.equal(hash(readFileSync(safeFile(minimalRoot, pins.workspace_current_state.report_file))), pins.workspace_current_state.report_sha256);
  assert.equal(currentWorkspace.schema, "veraphify-arch-current-workspace-state/v1");
  assert.equal(currentWorkspace.repository, targets.arch.repository);
  assert.equal(currentWorkspace.branch, targets.arch.workspace_observation.branch);
  assert.equal(currentWorkspace.branch_head, branchObservation.observed_workspace_branch_head);
  assert.equal(currentWorkspace.product.version, targets.arch.main_candidate.version);
  assert.equal(currentWorkspace.product.source_commit, branchObservation.current_workspace_product_source);
  assert.equal(currentWorkspace.product.is_main_head, true);
  assert.equal(currentWorkspace.historical_observation.commit, workspace.observation_commit);
  assert.equal(currentWorkspace.historical_observation.source_commit, arch17.source);
  assert.equal(currentWorkspace.historical_observation.version, arch17.version);
  assert.equal(currentWorkspace.historical_observation.unresolved_memberships, workspace.counts.unresolved);
  assert.equal(currentWorkspace.authority_boundary.live_inventory, "unverified");
  assert.equal(currentWorkspace.authority_boundary.observation_mode, "manual");
  assert.equal(currentWorkspace.authority_boundary.host_schedule_activation, "unverified");
  assert.equal(currentWorkspace.authority_boundary.pending_operations, 0);
  const currentManifest = readJson(minimalRoot, currentWorkspace.files.manifest.path);
  const currentIndex = readJson(minimalRoot, currentWorkspace.files.index.path);
  const currentObservation = readJson(minimalRoot, currentWorkspace.files.observation.path);
  const currentMarkdownBytes = readFileSync(safeFile(minimalRoot, currentWorkspace.files.workspace_markdown.path));
  const currentMarkdown = currentMarkdownBytes.toString("utf8");
  for (const [name, file] of Object.entries(currentWorkspace.files)) {
    const bytes = readFileSync(safeFile(minimalRoot, file.path));
    assert.equal(hash(bytes), file.sha256, "current workspace SHA-256 mismatch: " + name);
    assert.equal(gitBlobSha1(bytes), file.git_blob, "current workspace Git blob mismatch: " + name);
  }
  assert.equal(currentManifest.workspace_id, currentWorkspace.workspace_id);
  assert.equal(currentManifest.canonical_branch, currentWorkspace.branch);
  assert.equal(currentManifest.source_revision, currentWorkspace.product.source_commit);
  assert.equal(currentIndex.workspace_id, currentWorkspace.workspace_id);
  assert.equal(currentIndex.installed_source_revision, currentWorkspace.product.source_commit);
  assert.equal(currentIndex.observation_id, currentWorkspace.observation.id);
  assert.equal(currentIndex.last_observed_at, currentWorkspace.observation.recorded_at);
  assert.equal(currentIndex.counts.unresolved, currentWorkspace.index.counts.unresolved);
  assert.equal(currentObservation.id, currentWorkspace.observation.id);
  assert.equal(currentObservation.provenance.refs.main, branchObservation.observed_main_head);
  assert.equal(currentObservation.provenance.refs[targets.arch.development.branch], branchObservation.observed_development_head);
  assert.equal(currentIndex.observation_configuration.mode, "manual");
  assert.equal(currentIndex.observation_configuration.host_schedule_activation, "unverified");
  assert.deepEqual(currentIndex.investigation.pending, []);
  assert.ok(currentMarkdown.includes("Live inventory: unverified by saved view"));
  assert.equal(currentWorkspace.index.counts.unresolved, branchObservation.current_workspace_counts.unresolved);

  const snapshotBytes = readFileSync(safeFile(minimalRoot, arch18.snapshot_file));
  assert.equal(hash(snapshotBytes), arch18.snapshot_sha256);
  const snapshotEntry = JSON.parse(snapshotBytes.toString("utf8"));
  assert.equal(snapshotEntry.status, "development_only");
  assert.equal(snapshotEntry.evidence.format, 2);
  assert.equal(snapshotEntry.evidence.project.toLowerCase(), arch18.project.toLowerCase());
  assert.equal(snapshotEntry.evidence.version, arch18.version);
  assert.equal(snapshotEntry.evidence.source, arch18.source);
  assert.ok(Array.isArray(snapshotEntry.evidence.blobs), "A.R.C.H .1.8 snapshot evidence source blobs are missing");
  assert.equal(snapshotEntry.capture.kind, "github_actions");
  assert.equal(snapshotEntry.capture.repository.toLowerCase(), pins.run.repository.toLowerCase());
  assert.equal(snapshotEntry.capture.run_id, pins.run.run_id);
  assert.equal(snapshotEntry.capture.attempt, pins.run.attempt);
  assert.equal(snapshotEntry.capture.workflow_sha, pins.run.workflow_sha);
  assert.equal(snapshotEntry.capture.run_source, arch18.source);
  assert.equal(snapshotEntry.capture.artifact_id, null);
  assert.equal(snapshotEntry.association, null);

  const snapshotVerification = runCli(["snapshot", "verify", "--archive", archiveRoot, "--project", arch18.project,
    "--version", arch18.version, "--source", arch18.source, "--snapshot-sha256", arch18.snapshot_sha256], minimalRoot, env);
  assert.equal(snapshotVerification.verification, "source_and_snapshot_pinned");
  assert.equal(snapshotVerification.status, "development_only");
  assert.equal(snapshotVerification.provenance, "caller_supplied_capture_not_ci_attestation");
  assert.equal(snapshotVerification.tree_verification, "recorded_only");

  const comparison = runCli(["compare", "--archive", archiveRoot, "--project", arch17.project,
    "--left-kind", "version", "--left-version", arch17.version, "--left-source", arch17.source, "--left-sha256", arch17.archive_sha256,
    "--right-kind", "snapshot", "--right-version", arch18.version, "--right-source", arch18.source, "--right-sha256", arch18.snapshot_sha256], minimalRoot, env);
  assert.equal(comparison.scope, "selected_feature_evidence_not_repository_diff");
  assert.equal(comparison.counts.feature.added, 1);
  assert.equal(comparison.counts.feature.removed, 0);
  assert.ok(comparison.changes.some((item) => item.category === "feature" && item.change === "added" && item.identity === "feature:product-consolidation"));

  const provLookup = runCli(["lookup", "--archive", archiveRoot, "--project", provenistem.project, "--version", provenistem.version,
    "--source", provenistem.source, "--archive-sha256", provenistem.archive_sha256, "--feature", "feature:portable-adoption"], minimalRoot, env);
  const archLookup = runCli(["lookup", "--archive", archiveRoot, "--project", arch17.project, "--version", arch17.version,
    "--source", arch17.source, "--archive-sha256", arch17.archive_sha256, "--feature", "feature:workspace-observation"], minimalRoot, env);
  assertExactSourceCitations(provLookup.citations, archiveResults.get("provenistem"), loadFixture("provenistem-v0.0.2.32.json"), "portable-adoption", "Provenistem");
  assertExactSourceCitations(archLookup.citations, archiveResults.get("arch-v0.0.1.7"), loadFixture("arch-v0.0.1.7.json"), "workspace-observation", "A.R.C.H .1.7");

  const arch17Discover = runCli(["discover", "--archive", archiveRoot, "--project", arch17.project, "--version", arch17.version,
    "--source", arch17.source, "--archive-sha256", arch17.archive_sha256, "--query", "saved workspace observation"], minimalRoot, env);
  assert.ok(arch17Discover.features.some((item) => item.id === "feature:workspace-observation"));

  const arch18Discover = runCli(["snapshot", "discover", "--archive", archiveRoot, "--project", arch18.project, "--version", arch18.version,
    "--source", arch18.source, "--snapshot-sha256", arch18.snapshot_sha256, "--query", "product consolidation"], minimalRoot, env);
  assert.ok(arch18Discover.features.some((item) => item.id === "feature:product-consolidation"));

  const provNavigate = runCli(["navigate", "--archive", archiveRoot, "--project", provenistem.project, "--version", provenistem.version,
    "--source", provenistem.source, "--archive-sha256", provenistem.archive_sha256, "--feature", "feature:portable-adoption"], minimalRoot, env);
  const arch17Navigate = runCli(["navigate", "--archive", archiveRoot, "--project", arch17.project, "--version", arch17.version,
    "--source", arch17.source, "--archive-sha256", arch17.archive_sha256, "--feature", "feature:workspace-observation"], minimalRoot, env);
  assertExactRelationshipCitations(provNavigate.relationships, archiveResults.get("provenistem"), loadFixture("provenistem-v0.0.2.32.json"), "portable-adoption", "tested_by", "Provenistem");
  assertExactRelationshipCitations(arch17Navigate.relationships, archiveResults.get("arch-v0.0.1.7"), loadFixture("arch-v0.0.1.7.json"), "workspace-observation", "tested_by", "A.R.C.H .1.7");
  const arch18Navigate = runCli(["snapshot", "navigate", "--archive", archiveRoot, "--project", arch18.project, "--version", arch18.version,
    "--source", arch18.source, "--snapshot-sha256", arch18.snapshot_sha256, "--feature", "feature:product-consolidation"], minimalRoot, env);
  assertExactRelationshipCitations(arch18Navigate.relationships, snapshotEntry.evidence, loadFixture("arch-v0.0.1.8.json"), "product-consolidation", "tested_by", "A.R.C.H .1.8 snapshot");
  const snapshotCitations = arch18Navigate.relationships.filter((item) => item.relation === "implemented_in").map((item) => item.citation);
  const arch18Feature = loadFixture("arch-v0.0.1.8.json").features.find((item) => item.id === "product-consolidation");
  assert.ok(arch18Feature);
  for (const implementation of arch18Feature.implemented_in) {
    const citation = snapshotCitations.find((item) => item.path === implementation.path);
    assert.ok(citation && Number.isInteger(citation.line) && citation.line > 0, "A.R.C.H .1.8 snapshot citation is missing for " + implementation.path);
  }

  const arch18Bucket = createHash("sha256").update(JSON.stringify([arch18.project.toLowerCase(), arch18.version]), "utf8").digest("hex");
  assert.equal(existsSync(join(archiveRoot, arch18Bucket + ".json")), false, "development snapshot must not be stored as a regular version archive");

  assert.throws(() => verifyExternalPins(pinsBytes, "0".repeat(64)), /External pins SHA-256 mismatch/);
  const alteredPins = Buffer.concat([pinsBytes, Buffer.from("\n")]);
  assert.throws(() => verifyExternalPins(alteredPins, pinsSha256), /External pins SHA-256 mismatch/);

  const firstArchive = pins.version_archives[0];
  const relativeArchivePath = firstArchive.archive_file.replace(/^archive\//, "");
  const tamperRoot = mkdtempSync(join(tmpdir(), "veraphify-adopter-tamper-"));
  const missingRoot = mkdtempSync(join(tmpdir(), "veraphify-adopter-missing-"));
  let negativeTests;
  try {
    cpSync(archiveRoot, join(tamperRoot, "archive"), { recursive: true });
    appendFileSync(join(tamperRoot, "archive", relativeArchivePath), "\n");
    assertCliRejects(["verify", "--archive", join(tamperRoot, "archive"), "--project", firstArchive.project,
      "--version", firstArchive.version, "--source", firstArchive.source, "--archive-sha256", firstArchive.archive_sha256],
      tamperRoot, env, "tampered archive");

    cpSync(archiveRoot, join(missingRoot, "archive"), { recursive: true });
    rmSync(join(missingRoot, "archive", relativeArchivePath));
    assertCliRejects(["verify", "--archive", join(missingRoot, "archive"), "--project", firstArchive.project,
      "--version", firstArchive.version, "--source", firstArchive.source, "--archive-sha256", firstArchive.archive_sha256],
      missingRoot, env, "missing archive entry");

    negativeTests = { wrong_external_pins: "rejected", tampered_pins: "rejected", tampered_archive: "rejected", missing_archive_entry: "rejected" };
  } finally {
    rmSync(tamperRoot, { recursive: true, force: true });
    rmSync(missingRoot, { recursive: true, force: true });
  }

  const report = {
    schema: "veraphify-offline-adopter-replay/v3",
    result: "offline_adopter_replay_passed",
    platform: process.platform,
    pins_sha256: pinsSha256,
    run: pins.run,
    offline_copy: {
      included: ["pins.json", "archive/", "manifests/", "reports/", "workspace-current/"],
      omitted: ["source-assets/", "evidence/"],
      source_assets_required: false,
      github_api_or_artifact_download_during_replay: false,
      git_protocol: "file-only",
      http_proxies: "loopback-blocked"
    },
    reconstruction_boundaries: {
      prior_actions_artifact_required: reconstruction.replay_contract.prior_actions_artifact_required,
      prior_packet_required: reconstruction.replay_contract.prior_packet_required,
      fresh_external_pins_sha256_required: reconstruction.replay_contract.fresh_external_pins_sha256_required,
      original_snapshot_capture_event_reconstructed: reconstruction.replay_contract.original_snapshot_capture_event_reconstructed,
      original_actions_run_attestation_reconstructed: reconstruction.replay_contract.original_actions_run_attestation_reconstructed,
      not_reconstructible_byte_identically: reconstruction.not_reconstructible_byte_identically
    },
    archive_verifications: pins.version_archives.map((entry) => ({
      id: entry.id, project: entry.project, version: entry.version, source: entry.source,
      archive_sha256: entry.archive_sha256, graph_sha256: entry.graph_sha256, receipt_sha256: entry.receipt_sha256,
      source_blob_count: archiveResults.get(entry.id).blobs.length, verification: "source_and_archive_pinned"
    })),
    snapshot_verification: {
      id: arch18.id, source: arch18.source, snapshot_sha256: arch18.snapshot_sha256,
      status: snapshotVerification.status, provenance: snapshotVerification.provenance,
      tree_verification: snapshotVerification.tree_verification, verification: snapshotVerification.verification
    },
    comparison: {
      scope: comparison.scope, feature_added: comparison.counts.feature.added,
      feature_removed: comparison.counts.feature.removed, product_consolidation_observed: true
    },
    citations: {
      provenistem_portable_adoption_exact_source_lines: true,
      arch_v0_0_1_7_workspace_observation_exact_source_lines: true,
      arch_v0_0_1_8_product_consolidation_pinned_paths_and_lines: true
    },
    branch_boundary: {
      development_branch_head: branchObservation.observed_development_head,
      pinned_snapshot_source: branchObservation.pinned_snapshot_source,
      pinned_source_is_ancestor: branchObservation.pinned_snapshot_source_is_ancestor_of_development_head,
      main_head: branchObservation.observed_main_head,
      main_version: branchObservation.main_version,
      main_readme_marks_unreleased: branchObservation.main_readme_marks_unreleased,
      workspace_branch: branchObservation.workspace_branch,
      workspace_branch_head: branchObservation.observed_workspace_branch_head,
      historical_observation_source: branchObservation.pinned_historical_workspace_observation_product_source,
      current_workspace_product_version: branchObservation.current_workspace_product_version,
      current_workspace_product_source: branchObservation.current_workspace_product_source,
      snapshot_source_is_ancestor_of_main: branchObservation.pinned_snapshot_source_is_ancestor_of_main
    },
    workspace_boundary: {
      historical: {
        live_inventory: workspace.live_inventory,
        unresolved_membership: workspace.counts.unresolved,
        pending_operations: workspace.pending_operations
      },
      current: {
        product_version: currentWorkspace.product.version,
        product_source: currentWorkspace.product.source_commit,
        observation_id: currentWorkspace.observation.id,
        unresolved_membership: currentWorkspace.index.counts.unresolved,
        live_inventory: currentWorkspace.authority_boundary.live_inventory,
        observation_mode: currentWorkspace.authority_boundary.observation_mode,
        host_schedule_activation: currentWorkspace.authority_boundary.host_schedule_activation,
        pending_operations: currentWorkspace.authority_boundary.pending_operations
      }
    },
    negative_tests: negativeTests
  };

  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
} finally {
  rmSync(minimalRoot, { recursive: true, force: true });
}
