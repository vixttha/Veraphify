import assert from "node:assert/strict";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, readdirSync, rmSync, existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { PINNED_PRODUCER } from "../lib/inspect-evidence.mjs";

const cli = fileURLToPath(new URL("../veraphifiy.mjs", import.meta.url));
const hash = b => createHash("sha256").update(b).digest("hex");
const project = "example/archive-integrity";
const feature = "feature:export";
const fixturePath = "src/main.py";
const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" }).trim();
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function fixture(root) {
  const checkout = join(root, "checkout");
  mkdirSync(join(checkout, "src"), { recursive: true });
  git(checkout, "init", "-q");
  git(checkout, "config", "core.autocrlf", "false");
  git(checkout, "config", "user.name", "Fixture");
  git(checkout, "config", "user.email", "fixture@example.invalid");
  const bytes = Buffer.from("# prefix\u2028same physical line\ndef export():\n    return 1\n");
  writeFileSync(join(checkout, fixturePath), bytes);
  git(checkout, "add", fixturePath);
  git(checkout, "update-index", "--chmod=-x", fixturePath);
  git(checkout, "-c", "commit.gpgsign=false", "commit", "-qm", "non-executable");
  const first = git(checkout, "rev-parse", "HEAD");
  git(checkout, "update-index", "--chmod=+x", fixturePath);
  git(checkout, "-c", "commit.gpgsign=false", "commit", "-qm", "mode-only change");
  const second = git(checkout, "rev-parse", "HEAD");
  function evidence(source, directory) {
    mkdirSync(directory);
    const rootId = "source:" + source, fileId = "file:" + fixturePath, anchor = "implemented_in:" + fixturePath + ":L4";
    const edge = (source, target, relation, extra = {}) => ({ source, target, relation, confidence: "EXTRACTED", confidence_score: 1, weight: 1, ...extra });
    const graph = { directed: true, multigraph: false, built_at_commit: source, graph: { scope: "feature-evidence", template_version: "fixture", graphify_version: PINNED_PRODUCER },
      nodes: [{ id: rootId, label: "root" }, { id: feature, label: "export" }, { id: fileId, label: "source", source_file: fixturePath }, { id: anchor, label: "return", file_type: "code", source_file: fixturePath, source_location: "L4" }],
      links: [edge(rootId, feature, "contains_feature"), edge(rootId, fileId, "contains_source", { source_file: fixturePath }), edge(feature, anchor, "implemented_in", { source_file: fixturePath, source_location: "L4" }), edge(anchor, fileId, "located_in", { source_file: fixturePath })] };
    const graphBytes = Buffer.from(JSON.stringify(graph));
    const receipt = { schema_version: 1, source_commit: source, graph_sha256: hash(graphBytes), nodes: graph.nodes.length, edges: graph.links.length, mcp_verified: true, scope: "feature-evidence", repository: project, template_version: "fixture", graphify_version: PINNED_PRODUCER, source_files: [fixturePath], source_sha256: { [fixturePath]: hash(bytes) }, feature_links: { [feature]: { implemented_in: 1 } } };
    writeFileSync(join(directory, "graph.json"), graphBytes);
    writeFileSync(join(directory, "receipt.json"), JSON.stringify(receipt));
    return directory;
  }
  return { checkout, first, second, a: evidence(first, join(root,"evidence-a")), b: evidence(second, join(root,"evidence-b")) };
}
const args = (command, archive, version, extras = []) => [cli, command, "--archive", archive, "--project", project, "--version", version, ...extras];
const importArgs = (archive, version, f, which = "a") => args("import", archive, version, ["--checkout", f.checkout, "--source", which === "a" ? f.first : f.second, "--evidence", f[which]]);
const run = a => spawnSync(process.execPath, a, { encoding: "utf8", timeout: 30000 });
function ok(r) { assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); }
function bad(r, pattern) { assert.notEqual(r.status, 0); assert.equal(r.stdout, ""); assert.match(r.stderr, pattern); }
function entry(archive) { const paths = readdirSync(archive).filter(x => x.endsWith(".json")); assert.equal(paths.length, 1); return join(archive, paths[0]); }
test("mode-only changes, legacy read/retry, typed coordinates and independent pins", t => {
  const root = mkdtempSync(join(tmpdir(), "veraphify-integrity-")); t.after(() => rmSync(root, { recursive: true, force: true }));
  const f = fixture(root), a = join(root,"archive-a"), b = join(root,"archive-b");
  const first = ok(run(importArgs(a,"v1.0.0",f))), second = ok(run(importArgs(b,"v1.1.0",f,"b")));
  assert.equal(first.format, 2); assert.deepEqual(first.source_modes, [[fixturePath,"100644"]]); assert.deepEqual(second.source_modes, [[fixturePath,"100755"]]);
  assert.equal(first.verification,"checkout_validated");
  const raw = readFileSync(entry(a)), modern = JSON.parse(raw), other = JSON.parse(readFileSync(entry(b)));
  assert.deepEqual(modern.blobs, other.blobs); assert.notEqual(first.source,second.source);
  const lookup = ok(run(args("lookup",a,"v1.0.0",["--feature",feature,"--source",first.source,"--archive-sha256",first.archive_sha256])));
  assert.deepEqual(lookup.citations,[{path:fixturePath,line:3,producer_line:4}]);
  assert.equal(lookup.citation_coordinates.line,"git-lf-one-based"); assert.equal(lookup.verification,"source_and_archive_pinned");
  assert.equal(ok(run(args("verify",a,"v1.0.0"))).verification,"integrity_only");
  assert.equal(ok(run(args("verify",a,"v1.0.0",["--source",first.source]))).verification,"source_pinned");
  assert.equal(ok(run(args("verify",a,"v1.0.0",["--archive-sha256",first.archive_sha256]))).verification,"archive_pinned");
  bad(run(args("verify",a,"v1.0.0",["--source",second.source])), /source commit mismatch/);
  const malformed = {...modern,source_modes:[[fixturePath,"120000"]]};
  writeFileSync(entry(a),JSON.stringify(malformed)+"\n");
  bad(run(args("verify",a,"v1.0.0")), /Invalid source mode inventory/);
  writeFileSync(entry(a),raw);
  const {source_modes,...legacy} = modern; legacy.format=1;
  const legacyBytes = Buffer.from(JSON.stringify(legacy)+"\n"); writeFileSync(entry(a),legacyBytes);
  const old = ok(run(args("verify",a,"v1.0.0",["--source",first.source,"--archive-sha256",hash(legacyBytes)])));
  assert.equal(old.format,1); assert.equal(old.source_modes,null);
  const retry = ok(run(importArgs(a,"v1.0.0",f))); assert.equal(retry.archive_sha256,hash(legacyBytes)); assert.equal(retry.format,1);
  assert.deepEqual(readFileSync(entry(a)),legacyBytes);
  bad(run(importArgs(a,"v1.0.0",f,"b")),/cannot be replaced/);
});
test("concurrent writers and readers overlap at atomic publication", {timeout: 90000}, async t => {
  const root = mkdtempSync(join(tmpdir(),"veraphify-concurrent-")); t.after(() => rmSync(root,{recursive:true,force:true}));
  const f = fixture(root);
  // Instrument only test processes: real linkSync executes between two barriers.
  // Both writers reach the same publication point before either can publish.
  const hook = join(root,"barrier.mjs");
  writeFileSync(hook, `import fs from "node:fs"; import { syncBuiltinESMExports } from "node:module";
const original=fs.linkSync, root=process.env.BARRIER_ROOT, id=process.env.BARRIER_ID;
const wait=p=>{const deadline=Date.now()+20000;while(!fs.existsSync(p)){if(Date.now()>deadline)throw Error("barrier timeout");Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10);}};
fs.linkSync=(...args)=>{fs.writeFileSync(root+"/ready-"+id,"ready");wait(root+"/publish");let error;try{original(...args);}catch(e){error=e;}fs.writeFileSync(root+"/done-"+id,error?.code??"linked");wait(root+"/finish");if(error)throw error;};syncBuiltinESMExports();`);
  async function waitFor(paths) { const deadline=Date.now()+20000; while(!paths.every(existsSync)){if(Date.now()>deadline)throw Error("missing barrier: "+paths);await pause(20);} }
  for(const conflict of [false,true]){
    const gate=join(root,conflict?"conflict":"identical"), archive=join(gate,"archive");mkdirSync(gate);
    const children=[];
    function writer(id,which){const child=spawn(process.execPath,["--import",pathToFileURL(hook).href,...importArgs(archive,"v1.0.0",f,which)],{env:{...process.env,BARRIER_ROOT:gate,BARRIER_ID:id}});children.push(child);return new Promise((resolve,reject)=>{let stdout="",stderr="";child.stdout.on("data",b=>stdout+=b);child.stderr.on("data",b=>stderr+=b);child.on("error",reject);child.on("close",status=>resolve({status,stdout,stderr}));});}
    const runs=[writer("1","a"),writer("2",conflict?"b":"a")];
    try{
      await waitFor([join(gate,"ready-1"),join(gate,"ready-2")]);
      bad(run(args("verify",archive,"v1.0.0")),/not archived/);
      writeFileSync(join(gate,"publish"),"go");
      await waitFor([join(gate,"done-1"),join(gate,"done-2")]);
      const winner=ok(run(args("verify",archive,"v1.0.0")));
      assert.equal(winner.format,2);
      assert.equal(winner.archive_sha256,hash(readFileSync(entry(archive))));
      ok(run(args("verify",archive,"v1.0.0",["--source",winner.source,"--archive-sha256",winner.archive_sha256])));
      assert.equal(children.every(c=>c.exitCode===null),true,"writers still overlap during read");
      writeFileSync(join(gate,"finish"),"go");
      const results=await Promise.all(runs), successes=results.filter(r=>r.status===0);
      assert.equal(successes.length,conflict?1:2);
      for(const r of successes)assert.equal(JSON.parse(r.stdout).archive_sha256,winner.archive_sha256);
      if(conflict)bad(results.find(r=>r.status!==0),/cannot be replaced/);
      assert.equal(readdirSync(archive).length,1);
      console.log("Observed overlapping "+(conflict?"conflicting":"identical")+" publication: absent before link, complete while both writers remained blocked, final "+winner.archive_sha256);
    } finally { for(const child of children)if(child.exitCode===null)child.kill();await Promise.allSettled(runs); }
  }
});
