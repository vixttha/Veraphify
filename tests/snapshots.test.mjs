import assert from "node:assert/strict";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, readdirSync, rmSync, existsSync, statSync, symlinkSync, truncateSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { PINNED_PRODUCER } from "../lib/inspect-evidence.mjs";

import { PRODUCER } from "../lib/snapshots.mjs";
export const cli = fileURLToPath(new URL("../veraphifiy.mjs", import.meta.url));
export const hash = b => createHash("sha256").update(b).digest("hex");
export const project = "example/archive-integrity";
export const feature = "feature:export";
export const fixturePath = "src/main.py";
export const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" }).trim();
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function fixture(root) {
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
export const run = a => spawnSync(process.execPath, a, { encoding: "utf8", timeout: 30000 });
export function ok(r) { assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); }
export function bad(r, pattern) { assert.notEqual(r.status, 0); assert.equal(r.stdout, ""); assert.match(r.stderr, pattern); }
function entry(archive) { const paths = readdirSync(archive).filter(x => x.endsWith(".json")); assert.equal(paths.length, 1); return join(archive, paths[0]); }

const V="v1.0.0";
const baseArgs=(archive,version=V,proj=project)=>["--archive",archive,"--project",proj,"--version",version];
const snap=(cmd,a,extras=[],v=V,p=project)=>[cli,"snapshot",cmd,...baseArgs(a,v,p),...extras];
const local={kind:"local",repository:null,run_id:null,attempt:null,artifact_id:null,workflow_sha:null,run_source:null};
const makeMeta=(root,name="meta",capture=local,association=null,producer=PRODUCER)=>{const p=join(root,name+".json");writeFileSync(p,JSON.stringify({producer,capture,association}));return p;};
const imp=(a,f,meta,which="a",extra=[],v=V,p=project)=>snap("import",a,["--source",which==="a"?f.first:f.second,"--checkout",f.checkout,"--evidence",f[which],"--metadata",meta,...extra],v,p);
const pins=p=>["--source",p.source,"--snapshot-sha256",p.snapshot_sha256];
const bucket=a=>join(a,"development-v1",hash(JSON.stringify([project,V])));
const file=(a,source)=>join(bucket(a),source+".json");
function compareArgs(a,l,r,extras=[]){return [cli,"compare","--archive",a,"--project",project,...["left","right"].flatMap((side,i)=>{const x=i?r:l;return ["--"+side+"-kind",x.snapshot_sha256?"snapshot":"version","--"+side+"-version",x.version,"--"+side+"-source",x.source,"--"+side+"-sha256",x.snapshot_sha256??x.archive_sha256];}),...extras];}
test("G1 G2 G4 G5 G6: exact snapshots coexist, mode-only compare, legacy compatibility and strict pins",t=>{
  const root=mkdtempSync(join(tmpdir(),"snapshots-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const f=fixture(root),a=join(root,"archive"),meta=makeMeta(root);
  const legacy=ok(run(importArgs(a,V,f))),legacyPath=entry(a),before=readFileSync(legacyPath);
  const s1=ok(run(imp(a,f,meta))),s2=ok(run(imp(a,f,meta,"b")));
  assert.equal(s1.source_tree,git(f.checkout,"rev-parse",f.first+"^{tree}"));
  assert.equal(s2.source_tree,git(f.checkout,"rev-parse",f.second+"^{tree}"));
  assert.equal(s1.status,"development_only");assert.equal(s1.capture.kind,"local");
  assert.equal(ok(run(imp(a,f,meta,"a",[],V,project.toUpperCase()))).snapshot_sha256,s1.snapshot_sha256);
  assert.equal(ok(run(imp(a,f,meta,"a",[],"v1.2.0"))).version,"v1.2.0");
  assert.deepEqual(readFileSync(legacyPath),before);
  assert.equal(hash(readFileSync(file(a,f.first))),s1.snapshot_sha256);
  const listed=ok(run(snap("list",a,["--limit","1"])));
  assert.equal(listed.pagination.total,2);assert.equal(listed.pagination.next_offset,1);
  assert.equal(listed.snapshots[0].source,[f.first,f.second].sort()[0]);assert.equal(listed.snapshots[0].verification,"observed_digest_not_independent_pin");
  assert.equal(ok(run(snap("list",a,["--query",f.first]))).pagination.total,1);
  assert.equal(ok(run(snap("list",a,[],"v9.9.9"))).pagination.total,0);
  const obs=join(root,"obs.json");writeFileSync(obs,JSON.stringify({repository:project,ref:"refs/heads/work",source:"0".repeat(40),provenance:"caller fixture"}));
  assert.equal(ok(run(snap("list",a,["--ref-observation",obs]))).observation.match,"no_snapshot_for_observed_source");
  assert.equal(ok(run(snap("verify",a,pins(s1)))).tree_verification,"recorded_only");
  assert.equal(ok(run(snap("discover",a,[...pins(s1),"--query","EXPORT"]))).features[0].id,feature);
  assert.deepEqual(ok(run(snap("navigate",a,[...pins(s1),"--feature",feature]))).relationships[0].citation,{path:fixturePath,line:3,producer_line:4});
  const c=ok(run(compareArgs(a,s1,s2)));assert.equal(c.pagination.total,1);
  assert.equal(c.changes[0].category,"file");assert.deepEqual(c.changes[0].fields,["mode"]);
  assert.equal(c.changes[0].before.mode,"100644");assert.equal(c.changes[0].after.mode,"100755");
  const rev=ok(run(compareArgs(a,s2,s1)));assert.equal(rev.changes[0].before.mode,"100755");
  assert.equal(ok(run(compareArgs(a,s1,s1))).pagination.total,0);
  assert.equal(ok(run(compareArgs(a,legacy,s1))).pagination.total,0);
  const oldEntry=JSON.parse(before);delete oldEntry.source_modes;oldEntry.format=1;const oldBytes=Buffer.from(JSON.stringify(oldEntry)+"\n");writeFileSync(legacyPath,oldBytes);
  const lp={...legacy,archive_sha256:hash(oldBytes)};
  assert.equal(ok(run(compareArgs(a,lp,s2))).pagination.total,0);
  assert.equal(ok(run(compareArgs(a,lp,lp))).pagination.total,0);
  assert.equal(ok(run(importArgs(a,V,f))).archive_sha256,lp.archive_sha256);assert.deepEqual(readFileSync(legacyPath),oldBytes);
  bad(run(snap("verify",a,["--source",f.first])),/requires exact/);
  bad(run(snap("verify",a,["--source",f.first,"--snapshot-sha256","0".repeat(64)])),/SHA-256 mismatch/);
  bad(run(snap("verify",a,pins(s1),V,"example/other")),/not found/);
  bad(run(snap("verify",a,pins(s1),"v9.9.9")),/not found/);
  bad(run(imp(a,f,meta,"a",["--source-tree","0".repeat(40)])),/tree mismatch/);
  bad(run(snap("import",a,["--source","HEAD","--checkout",f.checkout,"--evidence",f.a,"--metadata",meta])),/exact source/);
  const badMeta=makeMeta(root,"wrong",local,null,{...PRODUCER,commit:"0".repeat(40)});
  bad(run(imp(a,f,badMeta)),/Unsupported producer/);
  bad(run(imp(a,f,makeMeta(root,"association",local,{repository:project,version:V,source:f.second,issue:"88"}))),/association/);
  const ci={kind:"github_actions",repository:"example/runner",run_id:"12",attempt:"1",artifact_id:null,workflow_sha:f.first,run_source:f.first};
  const ciMeta=makeMeta(root,"ci",ci);
  bad(run(imp(a,f,ciMeta)),/cannot be replaced/);
  const ci2=ok(run(imp(a,f,ciMeta,"a",[],"v2.0.0")));assert.equal(ci2.capture.run_id,"12");
  bad(run(imp(a,f,makeMeta(root,"badci",{...ci,attempt:"01"}))),/Invalid CI/);
  const raw=readFileSync(file(a,f.first));writeFileSync(file(a,f.first),Buffer.concat([raw,Buffer.from("\n")]));
  bad(run(snap("verify",a,pins(s1))),/SHA-256 mismatch/);bad(run(compareArgs(a,s1,s2)),/SHA-256 mismatch/);
  writeFileSync(file(a,f.first),raw);
  const e=JSON.parse(raw);e.evidence.blobs[0][1]=Buffer.from("bad").toString("base64");const corrupt=Buffer.from(JSON.stringify(e));
  writeFileSync(file(a,f.first),corrupt);
  bad(run(snap("verify",a,["--source",f.first,"--snapshot-sha256",hash(corrupt)])),/source inventory/);
  writeFileSync(file(a,f.first),raw);
  writeFileSync(join(bucket(a),"malformed.json"),"{}");bad(run(snap("list",a)),/Malformed completed/);
  assert.deepEqual(readFileSync(legacyPath),oldBytes);
});
test("G3: exact same-source conflicting and identical snapshot writers overlap", {timeout:90000},async t=>{
  const root=mkdtempSync(join(tmpdir(),"snapshot-concurrent-"));t.after(()=>rmSync(root,{recursive:true,force:true}));const f=fixture(root),m=makeMeta(root),other=makeMeta(root,"other",{kind:"github_actions",repository:"example/runner",run_id:"1",attempt:"1",artifact_id:null,workflow_sha:f.first,run_source:f.first});
  const hook=join(root,"barrier.mjs");
  writeFileSync(hook,`import fs from "node:fs";import {syncBuiltinESMExports} from "node:module";
const original=fs.linkSync,root=process.env.BARRIER_ROOT,id=process.env.BARRIER_ID;
const wait=p=>{const until=Date.now()+20000;while(!fs.existsSync(p)){if(Date.now()>until)throw Error("barrier timeout");Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10);}};
fs.linkSync=(...args)=>{fs.writeFileSync(root+"/ready-"+id,"ready");wait(root+"/publish");let err;try{original(...args);}catch(e){err=e;}fs.writeFileSync(root+"/done-"+id,err?.code??"linked");wait(root+"/finish");if(err)throw err;};syncBuiltinESMExports();`);
  async function waitFor(paths){const deadline=Date.now()+20000;while(!paths.every(existsSync)){if(Date.now()>deadline)throw Error("missing barrier");await pause(20);}}
  for(const conflict of [false,true]){
    const gate=join(root,conflict?"conflict":"same"),a=join(gate,"archive");mkdirSync(gate);const children=[];
    function writer(id,meta){const child=spawn(process.execPath,["--import",pathToFileURL(hook).href,...imp(a,f,meta)],{env:{...process.env,BARRIER_ROOT:gate,BARRIER_ID:id}});children.push(child);return new Promise((resolve,reject)=>{let stdout="",stderr="";child.stdout.on("data",b=>stdout+=b);child.stderr.on("data",b=>stderr+=b);child.on("error",reject);child.on("close",status=>resolve({status,stdout,stderr}));});}
    const runs=[writer("1",m),writer("2",conflict?other:m)];
    try{
      await waitFor([join(gate,"ready-1"),join(gate,"ready-2")]);assert.equal(ok(run(snap("list",a))).snapshots.length,0);
      writeFileSync(join(gate,"publish"),"go");await waitFor([join(gate,"done-1"),join(gate,"done-2")]);
      const list=ok(run(snap("list",a)));assert.equal(list.snapshots.length,1);const winner=list.snapshots[0];ok(run(snap("verify",a,pins(winner))));
      assert.equal(children.every(c=>c.exitCode===null),true);writeFileSync(join(gate,"finish"),"go");
      const result=await Promise.all(runs),success=result.filter(x=>x.status===0);
      assert.equal(success.length,conflict?1:2);for(const x of success)assert.equal(JSON.parse(x.stdout).snapshot_sha256,winner.snapshot_sha256);
      if(conflict)bad(result.find(x=>x.status!==0),/cannot be replaced/);
      assert.equal(readdirSync(bucket(a)).length,1);console.log("SNAPSHOT CONCURRENCY PASS",conflict?"conflicting":"identical",winner.snapshot_sha256);
    }finally{for(const c of children)if(c.exitCode===null)c.kill();await Promise.allSettled(runs);}
  }
});

function modifiedEvidence(root,f,name,change) {
  const dir=join(root,name);mkdirSync(dir);
  const graph=JSON.parse(readFileSync(join(f.a,"graph.json"))),receipt=JSON.parse(readFileSync(join(f.a,"receipt.json")));
  change(graph,receipt);
  const bytes=Buffer.from(JSON.stringify(graph));receipt.graph_sha256=hash(bytes);receipt.nodes=graph.nodes.length;receipt.edges=graph.links.length;
  receipt.feature_links=Object.fromEntries(graph.nodes.filter(n=>n.id.startsWith("feature:")).map(n=>[n.id,{}]));
  for(const e of graph.links)if(["implemented_in","tested_by","documented_in","changed_in"].includes(e.relation))receipt.feature_links[e.source][e.relation]=(receipt.feature_links[e.source][e.relation]??0)+1;
  writeFileSync(join(dir,"graph.json"),bytes);writeFileSync(join(dir,"receipt.json"),JSON.stringify(receipt));return {...f,a:dir};
}
function extraEdge(g,line,relation="tested_by",featureId=feature){
  const fileId="file:"+fixturePath,target=relation+":"+fixturePath+":L"+line;
  const edge=(source,target,rel,extra={})=>({source,target,relation:rel,confidence:"EXTRACTED",confidence_score:1,weight:1,...extra});
  g.nodes.push({id:target,label:"anchor "+line,file_type:"code",source_file:fixturePath,source_location:"L"+line});
  g.links.push(edge(featureId,target,relation,{source_file:fixturePath,source_location:"L"+line}),edge(target,fileId,"located_in",{source_file:fixturePath}));
}
test("G2 G4 G5 G6: malformed off-page citations, normalized collisions, feature changes, canonical metadata",t=>{
  const root=mkdtempSync(join(tmpdir(),"snapshot-edges-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const f=fixture(root),a=join(root,"archive"),meta=makeMeta(root),baseline=ok(run(imp(a,f,meta)));
  const changed=modifiedEvidence(root,f,"changed",g=>{
    g.nodes.find(n=>n.id===feature).label="Export revised";
    const id="feature:new";g.nodes.push({id,label:"New feature"});g.links.push({source:"source:"+f.first,target:id,relation:"contains_feature",confidence:"EXTRACTED",confidence_score:1,weight:1});
    extraEdge(g,1,"tested_by",id);
    g.links.find(e=>e.relation==="implemented_in").weight=2;
  });
  const right=ok(run(imp(a,changed,meta,"a",[],"v1.1.0")));
  const c=ok(run(compareArgs(a,baseline,right,["--limit","1"])));
  assert.deepEqual(c.counts.feature,{added:1,removed:0,changed:1});
  assert.deepEqual(c.counts.relationship,{added:1,removed:0,changed:1});assert.equal(c.pagination.total,4);
  const all=ok(run(compareArgs(a,baseline,right)));
  assert.deepEqual(all.changes.find(x=>x.category==="relationship"&&x.change==="changed").fields,["weight"]);
  assert.deepEqual(ok(run(compareArgs(a,right,baseline))).counts.feature,{added:0,removed:1,changed:1});
  const malformed=modifiedEvidence(root,f,"malformed",g=>extraEdge(g,100));
  const badPin=ok(run(imp(a,malformed,meta,"a",[],"v1.2.0")));
  assert.equal(ok(run(snap("navigate",a,[...pins(badPin),"--feature",feature,"--limit","1"],"v1.2.0"))).pagination.total,2);
  bad(run(snap("navigate",a,[...pins(badPin),"--feature",feature,"--limit","1","--offset","1"],"v1.2.0")),/outside the pinned source/);
  bad(run(compareArgs(a,baseline,badPin,["--limit","1"])),/outside the pinned source/);
  const malformedType=modifiedEvidence(root,f,"malformed-type",g=>{extraEdge(g,1);g.nodes.find(n=>n.id==="tested_by:"+fixturePath+":L1").file_type={bad:"object"};});
  const invalidType=ok(run(imp(a,malformedType,meta,"a",[],"v1.6.0")));
  bad(run(compareArgs(a,invalidType,invalidType)),/Invalid comparison relationship file type/);
  const collision=modifiedEvidence(root,f,"collision",g=>{extraEdge(g,1);extraEdge(g,2);});
  const dup=ok(run(imp(a,collision,meta,"a",[],"v1.3.0")));bad(run(compareArgs(a,baseline,dup)),/Ambiguous normalized/);
  const incompatible=modifiedEvidence(root,f,"template",(g,receipt)=>{g.graph.template_version="other";receipt.template_version="other";});
  const different=ok(run(imp(a,incompatible,meta,"a",[],"v1.4.0")));bad(run(compareArgs(a,baseline,different)),/Incompatible/);
  const assoc=makeMeta(root,"record",local,{repository:project,version:"v1.5.0",source:f.first,record_sha256:"a".repeat(64)});
  assert.equal(ok(run(imp(a,f,assoc,"a",[],"v1.5.0"))).association.record_sha256,"a".repeat(64));
  const path=file(a,f.first),raw=readFileSync(path),e=JSON.parse(raw);
  const noncanonical=Buffer.from(JSON.stringify(e,null,2));writeFileSync(path,noncanonical);
  bad(run(snap("verify",a,["--source",f.first,"--snapshot-sha256",hash(noncanonical)])),/Noncanonical/);
  const dupKey=Buffer.from(raw.toString().replace('"snapshot_schema":1','"snapshot_schema":1,"snapshot_schema":1'));
  writeFileSync(path,dupKey);bad(run(snap("verify",a,["--source",f.first,"--snapshot-sha256",hash(dupKey)])),/Duplicate JSON key/);
  writeFileSync(path,raw);
  assert.equal(ok(run(snap("verify",a,pins(baseline)))).snapshot_sha256,baseline.snapshot_sha256);
});
test("G3 G5: directory boundaries and bounded discovery fail closed",t=>{
  const root=mkdtempSync(join(tmpdir(),"snapshot-bounds-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const f=fixture(root),a=join(root,"archive"),meta=makeMeta(root),s=ok(run(imp(a,f,meta)));
  bad(run(snap("list",a,["--limit","201"])),/Invalid --limit/);
  bad(run(snap("list",a,["--offset","9007199254740992"])),/Invalid --offset/);
  bad(run(snap("list",a,["--query","HEAD"])),/prefix/);
  const p=file(a,s.source),raw=readFileSync(p);
  truncateSync(p,40*1024*1024+1);bad(run(snap("verify",a,pins(s))),/byte budget/);writeFileSync(p,raw);
  const other=join(root,"ordinary");mkdirSync(other);
  const fake=join(root,"fake");mkdirSync(fake);symlinkSync(other,join(fake,"development-v1"),process.platform==="win32"?"junction":"dir");
  bad(run(imp(fake,f,meta)),/ordinary directory/);
  const big=join(root,"big");mkdirSync(big);mkdirSync(join(big,"development-v1"));mkdirSync(bucket(big));
  for(let i=0;i<1001;i++)writeFileSync(file(big,i.toString(16).padStart(40,"0")),"");
  bad(run(snap("list",big,["--limit","1"])),/entry budget/);
});

test("G6: source inventory additions and removals are evidence scope, not repository deletions",t=>{
  const root=mkdtempSync(join(tmpdir(),"snapshot-inventory-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const f=fixture(root),a=join(root,"archive"),meta=makeMeta(root),baseline=ok(run(imp(a,f,meta)));
  const extra="notes.md",contents=Buffer.from("# Selected notes\n");writeFileSync(join(f.checkout,extra),contents);
  git(f.checkout,"add",extra);git(f.checkout,"-c","commit.gpgsign=false","commit","-qm","Additional source");
  const source=git(f.checkout,"rev-parse","HEAD");
  const changed=modifiedEvidence(root,f,"added-inventory",(g,r)=>{
    g.built_at_commit=source;r.source_commit=source;
    g.nodes.find(n=>n.id==="source:"+f.first).id="source:"+source;
    for(const e of g.links)if(e.source==="source:"+f.first)e.source="source:"+source;
    g.nodes.push({id:"file:"+extra,label:"Notes",source_file:extra});
    g.links.push({source:"source:"+source,target:"file:"+extra,relation:"contains_source",confidence:"EXTRACTED",confidence_score:1,weight:1,source_file:extra});
    r.source_files.push(extra);r.source_sha256[extra]=hash(contents);
  });
  const right=ok(run(imp(a,{...changed,first:source},meta,"a",[],"v1.1.0")));
  const forward=ok(run(compareArgs(a,baseline,right)));
  assert.equal(forward.counts.file.added,1);assert.equal(forward.changes.find(x=>x.category==="file"&&x.change==="added").after.path,extra);
  const reverse=ok(run(compareArgs(a,right,baseline)));
  assert.equal(reverse.counts.file.removed,1);assert.equal(reverse.scope,"selected_feature_evidence_not_repository_diff");
  assert.equal(reverse.changes.find(x=>x.category==="file"&&x.change==="removed").before.path,extra);
});
