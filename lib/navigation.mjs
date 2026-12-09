import { mapSourceLines, matchedLocation, sha256 } from "./inspect-evidence.mjs";

export const coordinates = Object.freeze({ line: "git-lf-one-based", producer_line: "python-splitlines-one-based-when-different" });
const relations = ["implemented_in", "tested_by", "documented_in", "changed_in"];
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function integer(value, fallback, name, min, max) {
  if (value === undefined) return fallback;
  if (!/^(0|[1-9][0-9]*)$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < min || Number(value) > max) {
    throw new Error("Invalid --" + name + "; expected integer " + min + ".." + max);
  }
  return Number(value);
}
export function pageOptions(limit, offset) {
  return { limit: integer(limit, 50, "limit", 1, 200), offset: integer(offset, 0, "offset", 0, Number.MAX_SAFE_INTEGER) };
}
function page(rows, { limit, offset }) {
  const items = rows.slice(offset, offset + limit);
  return { items, pagination: { total: rows.length, limit, offset, next_offset: offset + items.length < rows.length ? offset + items.length : null } };
}
export function discoverFeatures({ nodes }, query, options) {
  if (query !== undefined && (typeof query !== "string" || query.length > 256 || !query.trim())) {
    throw new Error("Discovery query must contain 1 to 256 characters");
  }
  const needle = query?.toLowerCase();
  const rows = [...nodes.values()].filter(node => node.id.startsWith("feature:") &&
    (needle === undefined || node.id.toLowerCase().includes(needle) || node.label.toLowerCase().includes(needle)))
    .sort((a,b) => compare(a.id,b.id)).map(node => ({ id: node.id, label: node.label }));
  const { items, pagination } = page(rows, options);
  return { features: items, pagination, search: "literal_case_insensitive_id_or_label", content_trust: "untrusted_archive_data" };
}
export function navigateFeature({ nodes, links }, sourceBlobs, feature, options) {
  const edges = links.filter(edge => edge.source === feature && relations.includes(edge.relation))
    .sort((a,b) => relations.indexOf(a.relation)-relations.indexOf(b.relation) || compare(a.target,b.target));
  const { items, pagination } = page(edges, options);
  const requested = new Map();
  const located = items.map(edge => {
    const location = matchedLocation(edge, nodes.get(edge.target));
    if (!location || !sourceBlobs.has(location.path)) throw new Error("Invalid navigation location: " + edge.target);
    if (!requested.has(location.path)) requested.set(location.path,new Set());
    requested.get(location.path).add(location.line);
    return { edge, location };
  });
  const physical = new Map([...requested].map(([path, lines]) => [path,mapSourceLines(sourceBlobs.get(path),path,lines)]));
  const relationships = located.map(({edge,location}) => {
    const line = physical.get(location.path).get(location.line);
    const citation = { path: location.path, line, ...(line !== location.line ? { producer_line: location.line } : {}) };
    return { relation: edge.relation, target: edge.target, citation, source_sha256: sha256(sourceBlobs.get(location.path)),
      confidence: edge.confidence, evidence: "source_backed_extracted_edge" };
  });
  return { relationships, pagination, content_trust: "untrusted_archive_data" };
}
