import { parseArgs } from "node:util";
import { COMMIT, ENTRY_BYTES, inspectSourceInventory, projectKey } from "./archive.mjs";
import {
  GRAPH_BYTES, RECEIPT_BYTES, parseEvidenceObject, readBytes, repositoryPath, sha256,
} from "./inspect-evidence.mjs";

const MANIFEST_BYTES = 2 * 1024 * 1024;
const GRAPHIFY_SOURCE_FILE_BYTES = 1_000_000;
const MAX_SOURCE_FILES = 64;
const MAX_FEATURES = 32;
const MAX_REFERENCES = 12;
const REQUIRED_RELATIONS = ["documented_in", "changed_in", "tested_by"];

function plainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function printable(value) {
  return Array.from(value).every(character => character === " " || !/[\p{C}\p{Z}]/u.test(character));
}

function graphifyPath(path) {
  return typeof path === "string" && Array.from(path).length <= 240 && repositoryPath(path) &&
    !path.includes(":") && !path.split("/").some(segment => segment.toLowerCase() === ".git") && printable(path);
}

function collectManifestInventory(manifest) {
  if (!plainObject(manifest) || !projectKey(manifest.repository)) {
    throw new Error("Graphify manifest repository must be an owner/repository identity");
  }
  if (!COMMIT.test(manifest.source_commit ?? "")) {
    throw new Error("Graphify manifest must contain a full source_commit SHA");
  }
  if (!Array.isArray(manifest.features) || manifest.features.length > MAX_FEATURES) {
    throw new Error("Graphify manifest features must be an array of at most " + MAX_FEATURES + " entries");
  }

  const sourceFiles = manifest.source_files ?? [];
  if (!Array.isArray(sourceFiles) || sourceFiles.length > MAX_SOURCE_FILES) {
    throw new Error("Graphify manifest source_files must contain at most " + MAX_SOURCE_FILES + " paths");
  }

  const paths = new Set();
  const seenSourceFiles = new Set();
  for (const path of sourceFiles) {
    if (!graphifyPath(path)) throw new Error("Invalid Graphify source path: " + path);
    if (seenSourceFiles.has(path)) throw new Error("Duplicate Graphify source_files path: " + path);
    seenSourceFiles.add(path);
    paths.add(path);
  }

  let referenceOccurrences = 0;
  for (const feature of manifest.features) {
    if (!plainObject(feature)) throw new Error("Graphify feature entries must be objects");
    for (const relation of REQUIRED_RELATIONS) {
      const references = feature[relation];
      if (!Array.isArray(references) || references.length < 1 || references.length > MAX_REFERENCES) {
        throw new Error("Graphify " + relation + " must contain 1 to " + MAX_REFERENCES + " references");
      }
      for (const reference of references) {
        if (!plainObject(reference) || !graphifyPath(reference.path) ||
            typeof reference.anchor !== "string" || reference.anchor.length < 1 ||
            reference.anchor.length > 500 || !printable(reference.anchor)) {
          throw new Error("Invalid Graphify " + relation + " reference");
        }
        paths.add(reference.path);
        referenceOccurrences += 1;
      }
    }
    if (Object.hasOwn(feature, "implemented_in")) {
      const references = feature.implemented_in;
      if (!Array.isArray(references) || references.length < 1 || references.length > MAX_REFERENCES) {
        throw new Error("Graphify implemented_in must contain 1 to " + MAX_REFERENCES + " references when present");
      }
      for (const reference of references) {
        if (!plainObject(reference) || !graphifyPath(reference.path) ||
            typeof reference.anchor !== "string" || reference.anchor.length < 1 ||
            reference.anchor.length > 500 || !printable(reference.anchor)) {
          throw new Error("Invalid Graphify implemented_in reference");
        }
        paths.add(reference.path);
        referenceOccurrences += 1;
      }
    }
  }

  return {
    paths: [...paths],
    source_files: sourceFiles.length,
    features: manifest.features.length,
    reference_occurrences: referenceOccurrences,
  };
}

function validateGraphifySourceBlobs(files) {
  for (const file of files) {
    if (file.size === 0) throw new Error("Graphify source blob is empty: " + file.path);
    if (file.size > GRAPHIFY_SOURCE_FILE_BYTES) {
      throw new Error("Graphify source blob exceeds the pinned producer's " + GRAPHIFY_SOURCE_FILE_BYTES +
        "-byte per-file limit at " + file.path + "; exact size " + file.size + " bytes.");
    }
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(file.bytes);
    } catch {
      throw new Error("Graphify source blob is not valid UTF-8: " + file.path);
    }
  }
}

export function preflightSourceInventory({ checkout, source, manifest: manifestPath } = {}) {
  if (typeof checkout !== "string" || !checkout.trim()) {
    throw new Error("Preflight requires --checkout DIR");
  }
  if (!COMMIT.test(source ?? "")) throw new Error("Preflight requires --source FULL_COMMIT_SHA");
  if (typeof manifestPath !== "string" || !manifestPath.trim()) {
    throw new Error("Preflight requires --manifest GRAPHIFY_MANIFEST.json");
  }

  const manifestBytes = readBytes(manifestPath, MANIFEST_BYTES, MANIFEST_BYTES, { noFollow: true });
  const manifest = parseEvidenceObject(manifestBytes, "Graphify manifest");
  if (manifest.source_commit !== source) {
    throw new Error("Graphify manifest source_commit does not match --source");
  }

  const extracted = collectManifestInventory(manifest);
  let inventory;
  try {
    inventory = inspectSourceInventory(checkout, source, extracted.paths);
  } catch (error) {
    if (error?.code === "SOURCE_INVENTORY_LIMIT") {
      throw new Error("Source inventory exceeds the " + error.limit_bytes + "-byte archive limit at " +
        error.offending_path + "; exact total " + error.total_bytes + " bytes. Build a smaller map.", { cause: error });
    }
    throw error;
  }
  validateGraphifySourceBlobs(inventory.files);
  return {
    result: "source_inventory_accepted",
    repository: manifest.repository,
    repository_identity: "manifest_claim_only",
    source_commit: source,
    source_tree: inventory.tree,
    inventory_files: inventory.files.length,
    source_bytes: inventory.total_bytes,
    source_limit_bytes: inventory.limit_bytes,
    remaining_bytes: inventory.remaining_bytes,
    files: inventory.files.map(file => ({
      path: file.path,
      mode: file.mode,
      git_blob: file.blob,
      sha256: sha256(file.bytes),
      size_bytes: file.size,
    })),
    scope: {
      manifest_source_files: extracted.source_files,
      features: extracted.features,
      feature_reference_occurrences: extracted.reference_occurrences,
      full_graphify_manifest_validation: false,
      graph_and_receipt_limits_checked: false,
      graphify_source_compatibility_checked: true,
    },
    limits: {
      graphify_source_file_bytes: GRAPHIFY_SOURCE_FILE_BYTES,
      graph_bytes: GRAPH_BYTES,
      receipt_bytes: RECEIPT_BYTES,
      archive_entry_bytes: ENTRY_BYTES,
      post_generation_import_checks_required: true,
    },
    read_only: true,
  };
}

export function preflightCommand(args) {
  const { values, tokens } = parseArgs({
    args,
    options: {
      checkout: { type: "string" },
      source: { type: "string" },
      manifest: { type: "string" },
    },
    tokens: true,
  });
  const seen = new Set();
  for (const token of tokens) {
    if (token.kind !== "option") continue;
    if (seen.has(token.name)) throw new Error("Option --" + token.name + " may only be specified once");
    seen.add(token.name);
  }
  if (tokens.some(token => token.kind === "positional")) {
    throw new Error("Preflight does not accept positional arguments");
  }
  if (!values.checkout || !values.source || !values.manifest) {
    throw new Error("Preflight requires --checkout DIR --source FULL_SHA --manifest GRAPHIFY_MANIFEST.json");
  }
  return preflightSourceInventory(values);
}
