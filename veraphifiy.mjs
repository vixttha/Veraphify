import { parseArgs } from "node:util";
import { TOOL_VERSION, requireIdentity, importVersion, readVersion } from "./lib/archive.mjs";
import { snapshotCommand } from "./lib/snapshots.mjs";
import { compareCommand } from "./lib/compare.mjs";
import { discoveryCommand } from "./lib/discoveries.mjs";
import { preflightCommand } from "./lib/preflight.mjs";

const usage = "Usage: node veraphifiy.mjs <command> [options]\n"
  + "  version archives: import, verify, lookup, discover, navigate, brief\n"
  + "  source inventory: preflight --checkout DIR --source FULL_SHA --manifest GRAPHIFY_MANIFEST.json (read-only)\n"
  + "  common archive selectors: --archive DIR --project OWNER/REPO --version vX.Y.Z\n"
  + "  import requires --source FULL_SHA --checkout DIR --evidence DIR (writes an immutable entry)\n"
  + "  verify, lookup, discover, navigate and brief are read-only; read commands accept independent --source SHA and --archive-sha256 HASH pins\n"
  + "  lookup, navigate and brief require --feature feature:ID; brief also requires --change TEXT\n"
  + "  discover, navigate and brief accept --limit 1..200 and --offset N; discover accepts --query TEXT\n"
  + "  development snapshots: snapshot <import|list|verify|discover|navigate>; snapshot import writes, other snapshot commands read\n"
  + "  compare reads and compares two exact version/snapshot selectors\n"
  + "  relationship discoveries: discovery <add|append|list|search|index|show|verify|export|verify-export>; add/append write\n"
  + "  specify each option at most once; unknown options and positional selectors fail\n"
  + "  project casing is ignored for selection; results keep the receipt spelling\n"
  + "  new archives record Git file modes (format 2); format 1 remains readable\n"
  + "  see docs/agent-navigation.md, docs/development-snapshots.md and docs/relationship-discoveries.md";

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === "--help") {
    console.log(usage);
  } else if (command === "--version") {
    console.log(TOOL_VERSION);
  } else if (command === "preflight") {
    console.log(JSON.stringify(preflightCommand(args)));
  } else if (command === "discovery") {
    console.log(JSON.stringify(discoveryCommand(args)));
  } else if (command === "snapshot" || command === "compare") {
    console.log(JSON.stringify(command === "snapshot" ? snapshotCommand(args) : compareCommand(args)));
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
