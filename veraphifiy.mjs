import { execFileSync } from "node:child_process";
import { linkSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  GRAPH_BYTES, PINNED_PRODUCER, RECEIPT_BYTES, implementationLocations, inspectEvidenceBytes,
  parseEvidenceObject, readBytes, repositoryPath, sha256,
} from "./lib/inspect-evidence.mjs";
import { discoverFeatures, navigateFeature, pageOptions, coordinates } from "./lib/navigation.mjs";

const ARCHIVE_FORMAT = 2;
const TOOL_VERSION = "v0.0.9.4";
const SOURCE_BYTES = 8 * 1024 * 1024;
const ENTRY_BYTES = 40 * 1024 * 1024;
const COMMIT = /^[a-f0-9]{40}$/;
const DIGEST = /^[a-f0-9]{64}$/;
const PROJECT = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/(?!\.{1,2}$)[A-Za-z0-9_.][A-Za-z0-9_.-]{0,99}$/;
const VERSION = /^v(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2,3}$/;

function projectKey(project) {
  return typeof project === "string" && PROJECT.test(project) ? project.toLowerCase() : null;
}

function requireIdentity(project, version) {
  if (!projectKey(project) || !VERSION.test(version ?? "") || version.length > 64) {
    throw new Error("Specify an exact owner/repository and a version such as v1.2.3");
  }
}

function entryPath(archive, project, version) {
  return join(archive, sha256(JSON.stringify([projectKey(project), version])) + ".json");
}

function readArchiveFile(path) {
  if (!lstatSync(path).isFile()) throw new Error("Archive entry must be a regular file");
  return readBytes(path, ENTRY_BYTES, Infinity, { noFollow: true });
}

function git(checkout, args, env, maxBuffer = 32 * 1024) {
  return execFileSync("git", ["--no-replace-objects", "-C", checkout, ...args], {
    env, maxBuffer, timeout: 15_000, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
  });
}

function readGitBlobs(checkout, commit, manifest) {
  const invalidSource = "Source must be a full commit SHA in the selected Git checkout";
  if (!COMMIT.test(commit ?? "")) throw new Error(invalidSource);
  // Git hooks export repository-local settings that can override -C and object lookup.
  const localVariables = git(checkout, ["rev-parse", "--local-env-vars"], process.env);
  const repositoryVariables = new Set(localVariables.toString().trim().split(/\r?\n/));
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => !repositoryVariables.has(key.toUpperCase())));
  let type;
  try {
    type = git(checkout, ["cat-file", "-t", commit], env).toString().trim();
  } catch (error) {
    throw new Error(invalidSource + ": " + (error.stderr?.toString().trim() || error.message), { cause: error });
  }
  if (type !== "commit") throw new Error(invalidSource);
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    throw new Error("Invalid source inventory");
  }
  const blobs = [];
  const source_modes = [];
  let total = 0;
  for (const path of Object.keys(manifest).sort()) {
    if (!repositoryPath(path)) throw new Error("Invalid source path: " + path);
    const listing = git(checkout, ["ls-tree", "-r", "-z", "--full-tree", commit, "--", ":(literal)" + path], env);
    const match = /^(100644|100755) blob ([a-f0-9]{40})\t([^\0]+)\0$/.exec(new TextDecoder("utf-8", { fatal: true }).decode(listing));
    if (!match || match[3] !== path) throw new Error("Not an ordinary committed source file: " + path);
    const size = Number(git(checkout, ["cat-file", "-s", match[2]], env).toString().trim());
    if (!Number.isSafeInteger(size) || size < 0) throw new Error("Invalid Git blob size: " + path);
    if (total + size > SOURCE_BYTES) {
      throw new Error(`Source inventory exceeds the ${SOURCE_BYTES}-byte archive limit at ${path}. Build a smaller map.`);
    }
    const bytes = git(checkout, ["cat-file", "blob", match[2]], env, Math.max(1, size));
    if (bytes.length !== size) throw new Error("Git blob size changed: " + path);
    total += bytes.length;
    blobs.push([path, bytes.toString("base64")]);
    source_modes.push([path, match[1]]);
  }
  return { blobs, source_modes };
}

function decodeBytes(value, budget) {
  if (typeof value !== "string" || value.length > Math.ceil(budget / 3) * 4) {
    throw new Error("Invalid or oversized encoded evidence");
  }
  const bytes = Buffer.from(value, "base64");
  if (bytes.length > budget || bytes.toString("base64") !== value) {
    throw new Error("Invalid or oversized encoded evidence");
  }
  return bytes;
}

function verifyEntry(entry, project, version) {
  if (![1, ARCHIVE_FORMAT].includes(entry.format) || projectKey(entry.project) !== projectKey(project) || entry.version !== version ||
      !COMMIT.test(entry.source ?? "") || !Array.isArray(entry.blobs)) {
    throw new Error("Archive entry does not match the selected project and version");
  }
  const graph = decodeBytes(entry.graph, GRAPH_BYTES);
  const receipt = decodeBytes(entry.receipt, RECEIPT_BYTES);
  if (sha256(receipt) !== entry.receipt_sha256) throw new Error("Receipt digest mismatch");
  const sourceBlobs = new Map();
  let remaining = SOURCE_BYTES;
  for (const item of entry.blobs) {
    if (!Array.isArray(item) || item.length !== 2 || !repositoryPath(item[0]) || sourceBlobs.has(item[0])) {
      throw new Error("Invalid or repeated source inventory path");
    }
    const bytes = decodeBytes(item[1], remaining);
    sourceBlobs.set(item[0], bytes);
    remaining -= bytes.length;
  }
  if (entry.format === 1 && Object.hasOwn(entry, "source_modes")) {
    throw new Error("Legacy archive cannot claim recorded source modes");
  }
  if (entry.format === 2) {
    if (!Array.isArray(entry.source_modes) || entry.source_modes.length !== sourceBlobs.size) {
      throw new Error("Invalid source mode inventory");
    }
    const modes = new Set();
    for (const item of entry.source_modes) {
      if (!Array.isArray(item) || item.length !== 2 || !sourceBlobs.has(item[0]) ||
          modes.has(item[0]) || !["100644", "100755"].includes(item[1])) {
        throw new Error("Invalid source mode inventory");
      }
      modes.add(item[0]);
    }
  }
  const inventory = parseEvidenceObject(receipt, "receipt.json").source_sha256;
  if (!inventory || Object.keys(inventory).length !== sourceBlobs.size ||
      [...sourceBlobs].some(([path, bytes]) => !Object.hasOwn(inventory, path) || sha256(bytes) !== inventory[path])) {
    throw new Error("Archived source inventory does not match the receipt");
  }
  const evidence = inspectEvidenceBytes(graph, receipt, entry.source, {
    repository: entry.project, producerVersion: PINNED_PRODUCER, sourceBlobs,
  });
  return { evidence, sourceBlobs, summary: {
    project: entry.project, version, source: entry.source, format: entry.format,
    source_modes: entry.format === 2 ? entry.source_modes : null,
    veraphifiy_version: TOOL_VERSION, producer: PINNED_PRODUCER,
    graph_sha256: evidence.digest, receipt_sha256: entry.receipt_sha256,
  } };
}

function importVersion(options) {
  const { archive, project, version, source, checkout, evidence } = options;
  for (const input of [source, checkout, evidence]) {
    if (!input) throw new Error("Import requires --source, --checkout and --evidence");
  }
  const graph = readBytes(join(evidence, "graph.json"), GRAPH_BYTES);
  const receipt = readBytes(join(evidence, "receipt.json"), RECEIPT_BYTES);
  const { repository, source_sha256: inventory } = parseEvidenceObject(receipt, "receipt.json");
  if (projectKey(repository) !== projectKey(project)) throw new Error("Evidence scope or repository mismatch");
  // Store the producer's spelling so a case-only alias imports the same bytes.
  inspectEvidenceBytes(graph, receipt, source, { repository, producerVersion: PINNED_PRODUCER });
  const entry = {
    format: ARCHIVE_FORMAT, project: repository, version, source,
    graph: graph.toString("base64"), receipt: receipt.toString("base64"), receipt_sha256: sha256(receipt),
    ...readGitBlobs(checkout, source, inventory),
  };
  let { summary } = verifyEntry(entry, project, version);
  let bytes = Buffer.from(JSON.stringify(entry) + "\n");
  if (bytes.length > ENTRY_BYTES) throw new Error("Archive entry exceeds the total byte budget");
  mkdirSync(archive, { recursive: true, mode: 0o700 });
  const staging = mkdtempSync(join(archive, ".import-"));
  try {
    const staged = join(staging, "entry.json");
    writeFileSync(staged, bytes, { flag: "wx", flush: true, mode: 0o600 });
    const destination = entryPath(archive, project, version);
    try {
      linkSync(staged, destination);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const existing = readArchiveFile(destination);
      if (!existing.equals(bytes)) {
        // An exact format-1 retry remains idempotent. Do not rewrite history
        // or imply that the legacy archive retained Git modes.
        const { source_modes, ...legacy } = entry;
        legacy.format = 1;
        if (!existing.equals(Buffer.from(JSON.stringify(legacy) + "\n"))) {
          throw new Error("An existing project version cannot be replaced");
        }
        ({ summary } = verifyEntry(legacy, project, version));
        bytes = existing;
      }
    }
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  return { ...summary, archive_sha256: sha256(bytes), verification: "checkout_validated" };
}

function readVersion(command, { archive, project, version, feature, source, "archive-sha256": expectedDigest, query, limit, offset, change }) {
  if (source !== undefined && !COMMIT.test(source)) throw new Error("Expected source must be a full commit SHA");
  if (expectedDigest !== undefined && !DIGEST.test(expectedDigest)) {
    throw new Error("Expected archive digest must be a lowercase SHA-256");
  }
  let bytes;
  try {
    bytes = readArchiveFile(entryPath(archive, project, version));
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("Project version is not archived");
    throw error;
  }
  const digest = sha256(bytes);
  if (expectedDigest !== undefined && digest !== expectedDigest) throw new Error("Archive SHA-256 mismatch");
  const { evidence, sourceBlobs, summary } = verifyEntry(parseEvidenceObject(bytes, "archive entry"), project, version);
  if (source !== undefined && summary.source !== source) throw new Error("Archive source commit mismatch");
  const verification = source !== undefined && expectedDigest !== undefined ? "source_and_archive_pinned"
    : source !== undefined ? "source_pinned" : expectedDigest !== undefined ? "archive_pinned" : "integrity_only";
  const result = { ...summary, archive_sha256: digest, verification };
  if (command === "verify") return result;
  if (command === "discover") return { ...result, ...discoverFeatures(evidence, query, pageOptions(limit, offset)) };
  if (!feature?.startsWith("feature:") || !evidence.nodes.has(feature)) {
    throw new Error("Feature is not present in the selected version");
  }
  if (command === "lookup") return { ...result, feature, citations: implementationLocations(evidence, feature),
    citation_coordinates: coordinates };
  if (command === "brief" && (typeof change !== "string" || !change.trim() || change.length > 1000)) {
    throw new Error("Brief requires --change with 1 to 1000 characters");
  }
  const { relationships, ...page } = navigateFeature(evidence, sourceBlobs, feature, pageOptions(limit, offset));
  const context = { ...result, feature, citation_coordinates: coordinates, ...page,
    evidence_kind: "extracted_relationships_not_test_results" };
  return command === "navigate" ? { ...context, relationships }
    : { ...context, requested_change: change, inspection_targets: relationships,
        planning_basis: "Inspect these recorded relationships before proposing edits; completeness and behavior are not established." };
}

const usage = "Usage: node veraphifiy.mjs <import|verify|lookup|discover|navigate|brief> --archive DIR --project OWNER/REPO --version vX.Y.Z\n"
  + "  import requires --source SHA --checkout DIR --evidence DIR\n"
  + "  lookup, navigate and brief require --feature feature:ID; brief also requires --change TEXT\n"
  + "  discover accepts --query TEXT; discover, navigate and brief accept --limit 1..200 and --offset N\n"
  + "  specify each option at most once\n"
  + "  project casing is ignored for selection; results keep the receipt spelling\n"
  + "  all read commands accept --source SHA and --archive-sha256 HASH to check independently recorded pins\n"
  + "  new archives record Git file modes (format 2); format 1 remains readable";

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === "--help") {
    console.log(usage);
  } else if (command === "--version") {
    console.log(TOOL_VERSION);
  } else {
    if (!["import", "verify", "lookup", "discover", "navigate", "brief"].includes(command)) throw new Error(usage);
    const validOptions = {
      archive: { type: "string" }, project: { type: "string" }, version: { type: "string" },
      source: { type: "string" },
      ...(command === "import" ? { checkout: { type: "string" }, evidence: { type: "string" } } : {}),
      ...(command !== "import" ? { "archive-sha256": { type: "string" } } : {}),
      ...(["lookup", "navigate", "brief"].includes(command) ? { feature: { type: "string" } } : {}),
      ...(["discover", "navigate", "brief"].includes(command) ? { limit: { type: "string" }, offset: { type: "string" } } : {}),
      ...(command === "discover" ? { query: { type: "string" } } : {}),
      ...(command === "brief" ? { change: { type: "string" } } : {}),
    };
    const { values, tokens } = parseArgs({ args, options: validOptions, tokens: true });
    const seen = new Set();
    for (const token of tokens) {
      if (token.kind !== "option") continue;
      if (seen.has(token.name)) throw new Error("Option --" + token.name + " may only be specified once");
      seen.add(token.name);
    }
    if (!values.archive) throw new Error("Specify an archive directory");
    requireIdentity(values.project, values.version);
    const result = command === "import" ? importVersion(values) : readVersion(command, values);
    console.log(JSON.stringify(result));
  }
} catch (error) {
  console.error("Veraphify: " + error.message);
  process.exitCode = 1;
}
