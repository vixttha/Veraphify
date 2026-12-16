import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { buildEntry, verifyEntry } from "../lib/archive.mjs";
import { preflightSourceInventory } from "../lib/preflight.mjs";
import { PINNED_PRODUCER } from "../lib/inspect-evidence.mjs";

const cli = fileURLToPath(new URL("../veraphifiy.mjs", import.meta.url));
const project = "example/preflight";
const feature = "feature:preflight";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" }).trim();
const run = args => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 60000 });
const bad = (result, pattern) => {
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, pattern);
};

const linked = [
  ["documented_in", "src/w-docs.md", "documentation"],
  ["changed_in", "src/x-change.py", "code"],
  ["tested_by", "src/y-test.py", "test"],
  ["implemented_in", "src/z-impl.py", "code"],
];

function writeEvidence(checkout, source, evidence, sourceFiles) {
  mkdirSync(evidence, { recursive: true });
  const rootId = "source:" + source;
  const fileNodes = sourceFiles.map(path => ({ id: "file:" + path, label: path, source_file: path }));
  const anchorNodes = linked.map(([relation, path, fileType]) => ({
    id: relation + ":" + path + ":L1",
    label: "# feature",
    file_type: fileType,
    source_file: path,
    source_location: "L1",
  }));
  const nodes = [
    { id: rootId, label: "root" },
    { id: feature, label: "Source inventory preflight" },
    ...fileNodes,
    ...anchorNodes,
  ];
  const edge = (sourceId, targetId, relation, extra = {}) => ({
    source: sourceId, target: targetId, relation, confidence: "EXTRACTED", confidence_score: 1, weight: 1, ...extra,
  });
  const links = [
    edge(rootId, feature, "contains_feature"),
    ...sourceFiles.map(path => edge(rootId, "file:" + path, "contains_source", { source_file: path })),
    ...linked.map(([relation, path]) => edge(feature, relation + ":" + path + ":L1", relation, {
      source_file: path, source_location: "L1",
    })),
  ];
  const graph = {
    directed: true,
    multigraph: false,
    built_at_commit: source,
    graph: { scope: "feature-evidence", template_version: "fixture", graphify_version: PINNED_PRODUCER },
    nodes,
    links,
  };
  const graphBytes = Buffer.from(JSON.stringify(graph));
  const inventoryPaths = [...sourceFiles, ...linked.map(([, path]) => path)].sort();
  const sourceSha256 = Object.fromEntries(inventoryPaths.map(path => [
    path, hash(readFileSync(join(checkout, path))),
  ]));
  const featureLinks = Object.fromEntries(linked.map(([relation]) => [relation, 1]));
  const receipt = {
    schema_version: 1,
    source_commit: source,
    graph_sha256: hash(graphBytes),
    nodes: nodes.length,
    edges: links.length,
    mcp_verified: true,
    scope: "feature-evidence",
    repository: project,
    template_version: "fixture",
    graphify_version: PINNED_PRODUCER,
    source_files: sourceFiles,
    source_sha256: sourceSha256,
    feature_links: { [feature]: featureLinks },
  };
  writeFileSync(join(evidence, "graph.json"), graphBytes);
  writeFileSync(join(evidence, "receipt.json"), JSON.stringify(receipt));
  return receipt;
}

function boundaryFixture(root, lastLinkedSize) {
  const checkout = join(root, "checkout");
  mkdirSync(join(checkout, "src"), { recursive: true });
  git(checkout, "init", "-q");
  git(checkout, "config", "core.autocrlf", "false");
  git(checkout, "config", "user.name", "Preflight Fixture");
  git(checkout, "config", "user.email", "preflight@example.invalid");

  const sourceFiles = [];
  for (let i = 0; i < 8; i += 1) {
    const path = "src/a" + String(i).padStart(2, "0") + ".py";
    const bytes = Buffer.alloc(999999, 0x78);
    Buffer.from("# source " + i + "\n").copy(bytes);
    writeFileSync(join(checkout, path), bytes);
    sourceFiles.push(path);
  }
  for (const [relation, path] of linked) {
    const size = relation === "implemented_in" ? lastLinkedSize : 97154;
    const bytes = Buffer.alloc(size, 0x78);
    Buffer.from("# feature\n").copy(bytes);
    writeFileSync(join(checkout, path), bytes);
  }
  git(checkout, "add", "-A");
  git(checkout, "update-index", "--chmod=+x", "src/a01.py");
  git(checkout, "-c", "commit.gpgsign=false", "commit", "-qm", "preflight inventory fixture");
  const source = git(checkout, "rev-parse", "HEAD");

  const manifest = {
    repository: project,
    source_commit: source,
    title: "Preflight source inventory boundary fixture",
    source_files: sourceFiles,
    features: [{
      id: feature,
      label: "Source inventory preflight",
      documented_in: [{ path: "src/w-docs.md", anchor: "# feature" }],
      changed_in: [{ path: "src/x-change.py", anchor: "# feature" }],
      tested_by: [{ path: "src/y-test.py", anchor: "# feature" }],
      implemented_in: [{ path: "src/z-impl.py", anchor: "# feature" }],
    }],
  };
  const manifestPath = join(root, "graphify-manifest.json");
  writeFileSync(manifestPath, JSON.stringify(manifest));
  const evidence = join(root, "evidence");
  writeEvidence(checkout, source, evidence, sourceFiles);
  return { checkout, source, manifest, manifestPath, evidence, sourceFiles };
}

test("exact 8 MiB passes and preflight/import use identical committed blob bytes", t => {
  const root = mkdtempSync(join(tmpdir(), "veraphify-preflight-exact-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const fixture = boundaryFixture(root, 97154);
  const before = git(fixture.checkout, "status", "--porcelain");
  const archivePath = join(root, "archive-that-preflight-must-not-create");

  const report = preflightSourceInventory({
    checkout: fixture.checkout, source: fixture.source, manifest: fixture.manifestPath,
  });
  assert.equal(report.result, "source_inventory_accepted");
  assert.equal(report.repository_identity, "manifest_claim_only");
  assert.equal(report.inventory_files, 12);
  assert.equal(report.source_bytes, 8388608);
  assert.equal(report.source_limit_bytes, 8388608);
  assert.equal(report.remaining_bytes, 0);
  assert.equal(report.scope.manifest_source_files, 8);
  assert.equal(report.scope.feature_reference_occurrences, 4);
  assert.equal(report.read_only, true);
  assert.equal(report.files.find(file => file.path === "src/a01.py").mode, "100755");
  assert.ok(report.files.some(file => file.path === "src/z-impl.py"));

  const cliResult = run([
    "preflight", "--checkout", fixture.checkout, "--source", fixture.source, "--manifest", fixture.manifestPath,
  ]);
  assert.equal(cliResult.status, 0, cliResult.stderr);
  assert.deepEqual(JSON.parse(cliResult.stdout), report);

  const entry = buildEntry({
    archive: archivePath, project, version: "v1.0.0", source: fixture.source,
    checkout: fixture.checkout, evidence: fixture.evidence,
  });
  const importedBytes = entry.blobs.reduce((total, [, encoded]) => total + Buffer.from(encoded, "base64").length, 0);
  assert.equal(importedBytes, report.source_bytes);
  assert.deepEqual(entry.blobs.map(([path]) => path), report.files.map(file => file.path));
  assert.equal(verifyEntry(entry, project, "v1.0.0").summary.source, fixture.source);
  assert.equal(git(fixture.checkout, "status", "--porcelain"), before);
  assert.equal(existsSync(archivePath), false);
});

test("one byte over fails with exact total and first offending path", t => {
  const root = mkdtempSync(join(tmpdir(), "veraphify-preflight-over-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const fixture = boundaryFixture(root, 97155);
  const expected = /exact total 8388609 bytes\. Build a smaller map\./;
  assert.throws(() => preflightSourceInventory({
    checkout: fixture.checkout, source: fixture.source, manifest: fixture.manifestPath,
  }), error => /Source inventory exceeds the 8388608-byte archive limit at src\/z-impl\.py; exact total 8388609 bytes/.test(error.message));
  bad(run([
    "preflight", "--checkout", fixture.checkout, "--source", fixture.source, "--manifest", fixture.manifestPath,
  ]), expected);
  assert.throws(() => buildEntry({
    archive: join(root, "archive"), project, version: "v1.0.0", source: fixture.source,
    checkout: fixture.checkout, evidence: fixture.evidence,
  }), /Source inventory exceeds the 8388608-byte archive limit at src\/z-impl\.py\. Build a smaller map\./);
});

test("unsafe paths, missing blobs and mismatched manifest source fail closed", t => {
  const root = mkdtempSync(join(tmpdir(), "veraphify-preflight-invalid-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const fixture = boundaryFixture(root, 97154);
  const original = readFileSync(fixture.manifestPath, "utf8");
  const manifest = JSON.parse(original);

  writeFileSync(fixture.manifestPath, JSON.stringify({ ...manifest, source_files: [...manifest.source_files, "../outside.py"] }));
  assert.throws(() => preflightSourceInventory({
    checkout: fixture.checkout, source: fixture.source, manifest: fixture.manifestPath,
  }), /Invalid Graphify source path: \.\.\/outside\.py/);

  writeFileSync(fixture.manifestPath, JSON.stringify({ ...manifest, source_files: [...manifest.source_files, "src/a:b.py"] }));
  assert.throws(() => preflightSourceInventory({
    checkout: fixture.checkout, source: fixture.source, manifest: fixture.manifestPath,
  }), /Invalid Graphify source path: src\/a:b\.py/);

  writeFileSync(fixture.manifestPath, JSON.stringify({ ...manifest, source_files: [...manifest.source_files, "src/missing.py"] }));
  assert.throws(() => preflightSourceInventory({
    checkout: fixture.checkout, source: fixture.source, manifest: fixture.manifestPath,
  }), /Not an ordinary committed source file: src\/missing\.py/);

  writeFileSync(fixture.manifestPath, JSON.stringify({ ...manifest, source_commit: "0".repeat(40) }));
  assert.throws(() => preflightSourceInventory({
    checkout: fixture.checkout, source: fixture.source, manifest: fixture.manifestPath,
  }), /Graphify manifest source_commit does not match --source/);

  writeFileSync(fixture.manifestPath, original);
  bad(run(["preflight", "--checkout", fixture.checkout, "--source", fixture.source]), /--manifest GRAPHIFY_MANIFEST\.json/);
});

test("symbolic links and submodule entries are not accepted as source blobs", t => {
  const root = mkdtempSync(join(tmpdir(), "veraphify-preflight-objects-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const checkout = join(root, "checkout");
  mkdirSync(join(checkout, "src"), { recursive: true });
  git(checkout, "init", "-q");
  git(checkout, "config", "user.name", "Preflight Fixture");
  git(checkout, "config", "user.email", "preflight@example.invalid");
  writeFileSync(join(checkout, "src", "ordinary.py"), "# ordinary\n");
  git(checkout, "add", "src/ordinary.py");
  git(checkout, "-c", "commit.gpgsign=false", "commit", "-qm", "ordinary source");
  const symlinkBlob = execFileSync("git", ["-C", checkout, "hash-object", "-w", "--stdin"], {
    input: Buffer.from("target"), encoding: "utf8",
  }).trim();
  git(checkout, "update-index", "--add", "--cacheinfo", "120000," + symlinkBlob + ",src/link");
  git(checkout, "update-index", "--add", "--cacheinfo", "160000," + "1".repeat(40) + ",src/submodule");
  git(checkout, "-c", "commit.gpgsign=false", "commit", "-qm", "unsupported source objects");
  const source = git(checkout, "rev-parse", "HEAD");
  const manifestPath = join(root, "graphify-manifest.json");
  const manifest = { repository: project, source_commit: source, title: "Unsupported object fixture", source_files: ["src/link"], features: [] };
  writeFileSync(manifestPath, JSON.stringify(manifest));

  assert.throws(() => preflightSourceInventory({
    checkout, source, manifest: manifestPath,
  }), /Not an ordinary committed source file: src\/link/);

  manifest.source_files = ["src/submodule"];
  writeFileSync(manifestPath, JSON.stringify(manifest));
  assert.throws(() => preflightSourceInventory({
    checkout, source, manifest: manifestPath,
  }), /Not an ordinary committed source file: src\/submodule/);
});


test("pinned Graphify per-file size, empty-blob and UTF-8 constraints are checked", t => {
  const root = mkdtempSync(join(tmpdir(), "veraphify-preflight-producer-limits-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const checkout = join(root, "checkout");
  mkdirSync(join(checkout, "src"), { recursive: true });
  git(checkout, "init", "-q");
  git(checkout, "config", "user.name", "Preflight Fixture");
  git(checkout, "config", "user.email", "preflight@example.invalid");

  const max = Buffer.alloc(1000000, 0x78);
  Buffer.from("# max\n").copy(max);
  const over = Buffer.alloc(1000001, 0x78);
  Buffer.from("# over\n").copy(over);
  writeFileSync(join(checkout, "src/max.py"), max);
  writeFileSync(join(checkout, "src/over.py"), over);
  writeFileSync(join(checkout, "src/empty.py"), Buffer.alloc(0));
  writeFileSync(join(checkout, "src/binary.py"), Buffer.from([0xff, 0xfe]));
  git(checkout, "add", "-A");
  git(checkout, "-c", "commit.gpgsign=false", "commit", "-qm", "Graphify per-file constraints");
  const source = git(checkout, "rev-parse", "HEAD");
  const manifestPath = join(root, "graphify-manifest.json");
  const manifest = { repository: project, source_commit: source, title: "Producer file limits", source_files: ["src/max.py"], features: [] };
  writeFileSync(manifestPath, JSON.stringify(manifest));

  const maximum = preflightSourceInventory({ checkout, source, manifest: manifestPath });
  assert.equal(maximum.source_bytes, 1000000);
  assert.equal(maximum.limits.graphify_source_file_bytes, 1000000);

  manifest.source_files = ["src/over.py"];
  writeFileSync(manifestPath, JSON.stringify(manifest));
  assert.throws(() => preflightSourceInventory({ checkout, source, manifest: manifestPath }),
    /pinned producer's 1000000-byte per-file limit at src\/over\.py; exact size 1000001 bytes/);

  manifest.source_files = ["src/empty.py"];
  writeFileSync(manifestPath, JSON.stringify(manifest));
  assert.throws(() => preflightSourceInventory({ checkout, source, manifest: manifestPath }),
    /Graphify source blob is empty: src\/empty\.py/);

  manifest.source_files = ["src/binary.py"];
  writeFileSync(manifestPath, JSON.stringify(manifest));
  assert.throws(() => preflightSourceInventory({ checkout, source, manifest: manifestPath }),
    /Graphify source blob is not valid UTF-8: src\/binary\.py/);
});
