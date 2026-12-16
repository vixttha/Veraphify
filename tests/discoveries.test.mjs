import assert from "node:assert/strict";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, readdirSync, rmSync, existsSync, statSync, symlinkSync, truncateSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { PINNED_PRODUCER } from "../lib/inspect-evidence.mjs";
import { checkCapacity,inventory as storeInventory,load as storeLoad,revisionCharge } from "../lib/discovery-store.mjs";
import { SCAN_BYTES } from "../lib/discovery-schema.mjs";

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
      nodes: [{ id: rootId, label: "root" }, { id: feature, label: "export", file_type: "concept", source_file: "", source_location: null }, { id: fileId, label: "source", source_file: fixturePath }, { id: anchor, label: "return", file_type: "code", source_file: fixturePath, source_location: "L4" }],
      links: [edge(rootId, feature, "contains_feature"), edge(rootId, fileId, "contains_source", { source_file: fixturePath }), edge(feature, anchor, "implemented_in", { source_file: fixturePath, source_location: "L4" }), edge(anchor, fileId, "located_in", { source_file: fixturePath })] };
    const graphBytes = Buffer.from(JSON.stringify(graph));
    const receipt = { schema_version: 1, source_commit: source, graph_sha256: hash(graphBytes), nodes: graph.nodes.length, edges: graph.links.length, mcp_verified: true, scope: "feature-evidence", repository: project, template_version: "fixture", graphify_version: PINNED_PRODUCER, source_files: [fixturePath], source_sha256: { [fixturePath]: hash(bytes) }, feature_links: { [feature]: { implemented_in: 1 } } };
    writeFileSync(join(directory, "graph.json"), graphBytes);
    writeFileSync(join(directory, "receipt.json"), JSON.stringify(receipt));
    return directory;
  }
  return { checkout, first, second, a: evidence(first, join(root,"evidence-a")), b: evidence(second, join(root,"evidence-b")) };
}

import { bytes,save,ordered,obs,oid,record,review,grant,trust,ID1,ID2 } from "./discovery-fixture.mjs";
import { test } from "node:test";
function run(args){return spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:30000});}
function ok(r){assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);}
function bad(r,p){assert.notEqual(r.status,0);assert.equal(r.stdout,"");assert.match(r.stderr,p);}
function setup(t){
 const root=mkdtempSync(join(tmpdir(),"rdl-"));t.after(()=>rmSync(root,{recursive:true,force:true}));const f=fixture(root),archive=join(root,"archive"),library=join(root,"library");
 const common=["--library",library,"--project",project],cmd=(c,...a)=>run(["discovery",c,...common,...a]);
 const paths=[];for(const [i,v] of ["v1.0.0","v1.1.0"].entries()){const result=ok(run(["import","--archive",archive,"--project",project,"--version",v,"--source",i?f.second:f.first,"--checkout",f.checkout,"--evidence",i?f.b:f.a]));paths.push(join(archive,hash(JSON.stringify([project,v]))+".json"));assert.equal(hash(readFileSync(paths[i])),result.archive_sha256);}
 const a=obs(readFileSync(paths[0]),"v1.0.0","version"),b=obs(readFileSync(paths[1]),"v1.1.0","version",oid(a)),trusted=trust(project,[a.selector,b.selector]),tp=join(root,"trust.json"),ip=join(root,"input.json");
 const flags=()=>["--archive",archive,"--trusted-pins",tp,"--trusted-pins-sha256",save(tp,trusted)];
 const write=(r)=>{save(ip,r);return r.sequence===1?["discovery","add",...common,"--input",ip,...flags()]:["discovery","append",...common,"--input",ip,...flags(),"--id",r.discovery_id,"--sequence",String(r.sequence),"--expected-parent",r.parent_sha256];};
 const put=r=>ok(run(write(r))),dir=id=>join(library,"v1",hash(project),"records",id);
 return {root,archive,library,a,b,trusted,tp,ip,flags,write,put,cmd,dir,common,paths};
}
test("G1 G2 G4 G5 G6 G7: immutable identity, pins, review, root, index and export",t=>{
 const s=setup(t),a=record(project,ID1,s.a,"<script>not executable</script>"),p=s.put(a),h=p.revision_sha256;s.trusted.revisions.push(h);assert.equal(p.focused[0].nodes.find(n=>n.id===feature).source_file,"");assert.equal(p.focused[0].citations[0].line,3);assert.equal(p.focused[0].citations[0].producer_line,4);
 const before=readFileSync(join(s.dir(ID1),"00000001.json"));assert.equal(s.put(a).revision_sha256,h);
 bad(run(s.write({...a,title:"conflict"})),/Conflicting immutable/);
 const rev=review(a,h,s.a,"needs_investigation"),r=s.put(rev);s.trusted.revisions.push(r.revision_sha256);
 const reject=review(rev,r.revision_sha256,s.a,"rejected"),rr=s.put(reject);s.trusted.revisions.push(rr.revision_sha256);
 const next=record(project,ID1,s.b,"Follow-up",rr.revision_sha256,4),n=s.put(next);s.trusted.revisions.push(n.revision_sha256);
 assert.deepEqual(readFileSync(join(s.dir(ID1),"00000001.json")),before);
 const one=record(project,ID2,s.a,"Second discovery"),q=s.put(one);s.trusted.revisions.push(q.revision_sha256);
 const link={...next,operation:"link",sequence:5,parent_sha256:n.revision_sha256,observation:null,observation_ref:oid(s.b),links:[{kind:"related",id:ID2,revision:q.revision_sha256,reference:null}]},l=s.put(link);s.trusted.revisions.push(l.revision_sha256);
 const idx=ok(s.cmd("index"));assert.equal(idx.pagination.total,2);const mp=join(s.root,"root.json");const root=save(mp,idx.manifest);assert.equal(root,idx.root_sha256);
 const sel=["--id",ID1,"--revision",l.revision_sha256],verify=ok(s.cmd("verify",...sel,...s.flags(),"--root-manifest",mp,"--root-sha256",root));assert.equal(verify.focused.length,2);assert.equal(verify.inventory_verification,"independently_pinned_current_inventory");
 assert.equal(ok(s.cmd("show","--id",ID1,"--revision",h)).history.length,1);assert.equal(ok(s.cmd("search","--version","v1.1.0","--limit","1")).pagination.total,1);
 assert.equal(ok(s.cmd("search","--query","second")).discoveries[0].id,ID2);
 const html=join(s.root,"index.html");ok(s.cmd("index","--format","html","--output",html));assert(!readFileSync(html,"utf8").includes("<script>"));
 const out=join(s.root,"export.json"),ex=ok(s.cmd("export",...sel,...s.flags(),"--output",out,"--include-evidence","yes"));
 const replay=()=>run(["discovery","verify-export","--project",project,"--input",out,"--export-sha256",ex.export_sha256,"--root-sha256",ex.selected_root_sha256,...s.flags().slice(2)]);
 assert.equal(ok(replay()).focused.length,2);const original=readFileSync(out);writeFileSync(out,Buffer.concat([original,Buffer.from(" ")]));bad(replay(),/Export digest mismatch/);writeFileSync(out,original);
 const ref=join(s.root,"ref.json"),e=ok(s.cmd("export",...sel,...s.flags(),"--output",ref));assert.equal(ok(run(["discovery","verify-export","--project",project,"--input",ref,"--export-sha256",e.export_sha256,"--root-sha256",e.selected_root_sha256,...s.flags().slice(2)])).verification,"reference_inventory_only");
 const slot=join(s.dir(ID1),"00000005.json"),raw=readFileSync(slot);rmSync(slot);bad(s.cmd("verify","--id",ID1,"--revision",h,...s.flags(),"--root-manifest",mp,"--root-sha256",root),/inventory root mismatch/);writeFileSync(slot,raw);
 const invalid=record(project,"RD-"+"3".repeat(32),{...s.a,edges:[s.a.edges[0].slice().reverse()]},"reverse");bad(run(s.write(invalid)),/Missing directed edge/);
 const wrong=structuredClone(invalid);wrong.observation=s.a;wrong.observation={...s.a,citations:[{...s.a.citations[0],line_sha256:"0".repeat(64)}]};bad(run(s.write(wrong)),/Citation digest mismatch/);
 const forged=review(a,h,s.a,"confirmed_runtime_defect","0".repeat(64));bad(run(s.write(forged)),/Invalid confirmation transition/);
 const self=review(a,h,s.a,"supported");self.review.reviewer=a.actor;bad(run(s.write(self)),/Self-attested/);
 const badSource=structuredClone(a);badSource.observation.selector.source="0".repeat(40);bad(run(s.write(badSource)),/Missing independent entry pin/);
 const other=structuredClone(a);other.observation.citations[0].path="CON.txt";bad(run(s.write(other)),/Unsafe source path/);
 bad(s.cmd("list","--limit","201"),/Invalid --limit/);bad(s.cmd("list","--category","missing"),/Unknown category/);
 writeFileSync(s.ip,'{"schema_version":1,"schema_version":1}');bad(s.cmd("add","--input",s.ip,...s.flags()),/Duplicate JSON key/);
 writeFileSync(s.ip,'{"x":'+"[".repeat(40)+"0"+"]".repeat(40)+"}");bad(s.cmd("add","--input",s.ip,...s.flags()),/nesting depth/);
 writeFileSync(s.ip,Buffer.from([255]));bad(s.cmd("add","--input",s.ip,...s.flags()),/UTF-8|encoded data/);
 writeFileSync(s.ip,Buffer.alloc(256*1024+1,32));bad(s.cmd("add","--input",s.ip,...s.flags()),/byte budget/);
 assert.equal(hash(readFileSync(s.paths[0])),s.a.selector.entry_sha256);
});
test("G3: simultaneous independent writers and interrupted staging", {timeout:90000},async t=>{
 const s=setup(t),a=record(project,ID1,s.a);const hook=join(s.root,"barrier.mjs");
 writeFileSync(hook,`import fs from "node:fs";import {syncBuiltinESMExports} from "node:module";
const old=fs.linkSync,oldMkdir=fs.mkdirSync,dir=process.env.BARRIER_ROOT,id=process.env.BARRIER_ID;
fs.mkdirSync=(p,...args)=>{if(String(p).endsWith(".publication-lock"))fs.writeFileSync(dir+"/attempt-"+id,"attempt");return oldMkdir(p,...args);};
function wait(p){const end=Date.now()+20000;while(!fs.existsSync(p)){if(Date.now()>end)throw Error("barrier timeout");Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10);}}
fs.linkSync=(...args)=>{fs.writeFileSync(dir+"/ready-"+id,"ready");wait(dir+"/publish");let error;try{old(...args);}catch(e){error=e;}fs.writeFileSync(dir+"/done-"+id,error?.code??"linked");wait(dir+"/finish");if(error)throw error;};syncBuiltinESMExports();`);
 async function wait(paths){const end=Date.now()+20000;while(!paths.every(existsSync)){if(Date.now()>end)throw Error("barrier timeout");await pause(20);}}
 for(const phase of [0,1,2]){
   const gate=join(s.root,"gate-"+phase);mkdirSync(gate);
   if(phase===2){const dir=join(s.library,"v1",hash(project),"records");for(let i=0;i<998;i++)mkdirSync(join(dir,"RD-"+(i+100).toString(16).padStart(32,"0")));}
   const a0=phase===0?a:phase===1?review(a,hash(bytes(a)),s.a,"supported"):record(project,ID2,s.a),a1=phase===0?a:phase===1?{...a0,title:"different"}:record(project,"RD-"+"3".repeat(32),s.a);
   const commands=[s.write(a0),s.write(a1)].map((cmd,i)=>{const path=join(gate,"input-"+i+".json");save(path,i?a1:a0);cmd[cmd.indexOf("--input")+1]=path;return cmd;});
   const children=[],runs=commands.map((cmd,i)=>new Promise((res,rej)=>{const c=spawn(process.execPath,["--import",pathToFileURL(hook).href,cli,...cmd],{env:{...process.env,BARRIER_ROOT:gate,BARRIER_ID:String(i)}});children.push(c);let out="",err="";c.stdout.on("data",b=>out+=b);c.stderr.on("data",b=>err+=b);c.on("error",rej);c.on("close",status=>res({status,stdout:out,stderr:err}));}));
   try{
     await wait([join(gate,"attempt-0"),join(gate,"attempt-1")]);
     const end=Date.now()+20000;while(![0,1].some(i=>existsSync(join(gate,"ready-"+i)))){assert(Date.now()<end,"publication barrier missing");await pause(20);}
     const winner=[0,1].find(i=>existsSync(join(gate,"ready-"+i))),loser=1-winner;
     assert(!existsSync(join(gate,"ready-"+loser)),"second writer reached publication while first held lock");
     assert.equal(ok(s.cmd("list")).pagination.total,phase?1:0);
     writeFileSync(join(gate,"publish"),"go");await wait([join(gate,"done-"+winner)]);
     assert.equal(ok(s.cmd("list")).pagination.total,phase===2?2:1);
     assert(!existsSync(join(gate,"ready-"+loser)));assert(children.every(c=>c.exitCode===null));
     writeFileSync(join(gate,"finish"),"go");const results=await Promise.all(runs);
     assert.equal(results.filter(x=>x.status===0).length,phase?1:2);
     if(phase)bad(results.find(x=>x.status!==0),phase===1?/Conflicting immutable/:/Discovery count budget/);
     console.log("RDL CONCURRENCY PASS",["genesis-identical","next-parent-conflict","aggregate-namespace-capacity"][phase]);
   }finally{for(const c of children)if(c.exitCode===null)c.kill();await Promise.allSettled(runs);}
 }
 const stage=join(s.dir(ID1),".stage-crash");mkdirSync(stage);writeFileSync(join(stage,"record"),"partial");assert.equal(ok(s.cmd("list")).pagination.total,2);assert(existsSync(stage));
 const empty="RD-"+(100).toString(16).padStart(32,"0");s.put(record(project,empty,s.a));assert.equal(ok(s.cmd("list")).pagination.total,3);bad(run(s.write(record(project,"RD-"+"4".repeat(32),s.a))),/Discovery count budget/);
});

test("G1/G2/G4: legacy entry, same-version snapshot, exact scope and evidence binding",t=>{
 const s=setup(t),f=fixture; // use the retained checkout from setup, not an external adopter
 const raw=JSON.parse(readFileSync(s.paths[0]));delete raw.source_modes;raw.format=1;
 const legacy=Buffer.from(JSON.stringify(raw)+"\n");writeFileSync(s.paths[0],legacy);
 const a=obs(legacy,"v1.0.0","version");s.trusted.entries=[a.selector,s.b.selector];
 const p=s.put(record(project,ID1,a));assert.equal(p.focused[0].citations[0].line,3);
 const checkout=join(s.root,"checkout"),meta=join(s.root,"meta.json");
 save(meta,{producer:{repository:"vixttha/Blender-Agent-Refinement-Toolkit",commit:"6af3c2025be3f51e02dca4e4502088c526aae6d1",path:"versions/v0.0.8",version:"0.9.109"},capture:{kind:"local",repository:null,run_id:null,attempt:null,artifact_id:null,workflow_sha:null,run_source:null},association:null});
 const version="v1.0.0",source=s.b.selector.source,snap=ok(run(["snapshot","import","--archive",s.archive,"--project",project,"--version",version,"--source",source,"--checkout",checkout,"--evidence",join(s.root,"evidence-b"),"--metadata",meta]));
 const path=join(s.archive,"development-v1",hash(JSON.stringify([project,version])),source+".json"),b=obs(readFileSync(path),version,"snapshot",oid(a));assert.equal(b.selector.entry_sha256,snap.snapshot_sha256);s.trusted.entries.push(b.selector);
 const next=record(project,ID1,b,"Same version, distinct source",p.revision_sha256,2),n=s.put(next);s.trusted.revisions.push(n.revision_sha256);
 assert.equal(ok(s.cmd("verify","--id",ID1,"--revision",n.revision_sha256,...s.flags())).focused.length,2);
 const out=join(s.root,"mixed.json"),e=ok(s.cmd("export","--id",ID1,"--revision",n.revision_sha256,...s.flags(),"--output",out,"--include-evidence","yes"));assert.equal(ok(run(["discovery","verify-export","--project",project,"--input",out,"--export-sha256",e.export_sha256,"--root-sha256",e.selected_root_sha256,...s.flags().slice(2)])).focused.length,2);
 assert.deepEqual(readFileSync(s.paths[0]),legacy);
 for(const [change,re] of [
  [o=>o.selector.project="example/other",/selector/],
  [o=>o.selector.producer="0.0.1",/selector/],
  [o=>o.selector.scope="code",/selector/],
  [o=>o.nodes=ordered([...o.nodes,"feature:renamed"]),/Missing selected node/],
  [o=>o.edges.push(o.edges[0]),/duplicate selection/],
  [o=>o.citations[0].line=1000,/coordinate mismatch|outside source/]
 ]){const q=structuredClone(b);q.prior=null;q.continuity=null;change(q);bad(run(s.write(record(project,ID2,q))),re);}
});
test("G3/G5/G6: whole discovery deletion, index escaping, gap, symlink and bounds",t=>{
 const s=setup(t),a=record(project,ID1,s.a,"<script>alert(1)</script>"),h=s.put(a).revision_sha256;
 const b=record(project,ID2,s.a,"Other");s.put(b);
 const root=ok(s.cmd("index")),mp=join(s.root,"root.json");save(mp,root.manifest);
 const html=join(s.root,"safe.html");ok(s.cmd("index","--format","html","--output",html));const markup=readFileSync(html,"utf8");assert(markup.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));assert(!markup.includes("<script>"));bad(s.cmd("index","--format","html","--output",html),/EEXIST/);
 rmSync(s.dir(ID2),{recursive:true});bad(s.cmd("list","--root-manifest",mp,"--root-sha256",root.root_sha256),/root mismatch/);
 const slot=join(s.dir(ID1),"00000001.json"),data=readFileSync(slot);rmSync(slot);writeFileSync(join(s.dir(ID1),"00000002.json"),data);bad(s.cmd("list"),/chain gap/);
 rmSync(join(s.dir(ID1),"00000002.json"));writeFileSync(slot,data);
 const target=join(s.root,"outside");mkdirSync(target);const alias=join(s.dir(ID1),"00000002.json");symlinkSync(target,alias,process.platform==="win32"?"junction":"dir");bad(s.cmd("list"),/Malformed discovery revision path/);rmSync(alias,{recursive:true,force:true});
 const dir=join(s.library,"v1",hash(project),"records");for(let i=0;i<1000;i++)mkdirSync(join(dir,"RD-"+(i+100).toString(16).padStart(32,"0")));bad(s.cmd("list"),/Directory scan budget/);
});
test("G4: explicit review receipts, stale bindings and per-observation transition",t=>{
 const s=setup(t),a=record(project,ID1,s.a),h=s.put(a).revision_sha256;
 const q=review(a,h,s.a,"supported"),qh=s.put(q).revision_sha256;
 const hashTest=s.a.citations[0].source_sha256;
 const receipt=grant(s.trusted,q,s.a,fixturePath,hashTest,"2","1",1);
 const c=review(q,qh,s.a,"confirmed_runtime_defect",receipt);
 const g=s.trusted.authority.pop();bad(run(s.write(c)),/Missing independent reviewer grant/);s.trusted.authority.push(g);
 const ch=s.put(c).revision_sha256;
 const n=record(project,ID1,s.b,"New observation",ch,4),nh=s.put(n).revision_sha256;
 const support=review(n,nh,s.b,"supported"),sh=s.put(support).revision_sha256;
 const stale=review(support,sh,s.b,"confirmed_runtime_defect",receipt);bad(run(s.write(stale)),/Review receipt binding mismatch/);
 const wrong=grant(s.trusted,support,s.b,fixturePath,hashTest,"3","3",0);
 const repair=review(support,sh,s.b,"repair_verified",wrong,ch);bad(run(s.write(repair)),/Repair regression must match/);
 const correct=grant(s.trusted,support,s.b,fixturePath,hashTest,"2","2",0);repair.review.receipt_sha256=correct;const done=s.put(repair).revision_sha256;s.trusted.revisions.push(done);assert.equal(ok(s.cmd("verify","--id",ID1,"--revision",done,...s.flags())).review_receipts_checked,2);
});

test("G3: actual terminated writer before and after publication, exact retry", {timeout:90000},async t=>{
 const s=setup(t),hook=join(s.root,"crash.mjs");
 writeFileSync(hook,`import fs from "node:fs";import {syncBuiltinESMExports} from "node:module";
const original=fs.linkSync,flag=process.env.CRASH_FLAG;
fs.linkSync=(...a)=>{if(process.env.CRASH_AFTER==="yes")original(...a);fs.writeFileSync(flag,"ready");const end=Date.now()+20000;while(Date.now()<end)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,20);throw Error("crash barrier timeout");};syncBuiltinESMExports();`);
 for(const [i,after] of [false,true].entries()){
  const id=i?ID2:ID1,r=record(project,id,s.a),args=s.write(r),flag=join(s.root,"flag-"+i);
  if(after){mkdirSync(s.dir(id),{recursive:true});for(let j=0;j<398;j++)mkdirSync(join(s.dir(id),".stage-"+j.toString(36)));}
  const c=spawn(process.execPath,["--import",pathToFileURL(hook).href,cli,...args],{env:{...process.env,CRASH_FLAG:flag,CRASH_AFTER:after?"yes":"no"},stdio:"ignore"});
  const stopped=new Promise((resolve,reject)=>{c.once("close",resolve);c.once("error",reject);});
  try{const end=Date.now()+20000;while(!existsSync(flag)){assert(Date.now()<end,"crash barrier missing");await pause(20);}
   const published=join(s.dir(id),"00000001.json");assert.equal(existsSync(published),after);if(after)assert.deepEqual(readFileSync(published),bytes(r));c.kill("SIGKILL");await stopped;
   assert.equal(ok(s.cmd("list")).discoveries.some(x=>x.id===id),after);
   const lock=join(s.library,"v1",hash(project),".publication-lock");assert(existsSync(lock));
   if(after){assert.equal(readdirSync(s.dir(id)).length,400);assert.equal(s.put(r).revision_sha256,hash(bytes(r)));assert(existsSync(lock),"exact retry must not steal interrupted lock");console.log("RDL AFTER-LINK CAPACITY BOUNDARY PASS");}
   else bad(run(s.write(r)),/Publication lock busy/);
   // The only writer is demonstrably stopped; explicitly remove the known empty lock.
   rmdirSync(lock);assert.equal(s.put(r).revision_sha256,hash(bytes(r)));assert.deepEqual(readFileSync(published),bytes(r));
   assert(readdirSync(s.dir(id)).some(n=>n.startsWith(".stage-")));
   console.log("RDL INTERRUPTED WRITER PASS",after?"after-link":"before-link");
  }finally{if(c.exitCode===null&&c.signalCode===null)c.kill();await stopped;}
 }
});
test("G2 G4 G6 G7: explicit identity links, stale observation, missing archive and export omissions",t=>{
 const s=setup(t),a=record(project,ID1,s.a),h=s.put(a).revision_sha256,b=record(project,ID2,s.b);
 b.observation={...s.b,prior:null,continuity:null};const bh=s.put(b).revision_sha256;s.trusted.revisions.push(h,bh);
 const link={...a,sequence:2,parent_sha256:h,operation:"link",observation:null,observation_ref:oid(s.a),links:[{kind:"merge",id:ID2,revision:bh,reference:null}]};
 const lh=s.put(link).revision_sha256;s.trusted.revisions.push(lh);
 const split={...link,sequence:3,parent_sha256:lh,links:[{kind:"split",id:ID2,revision:bh,reference:null}]};const sh=s.put(split).revision_sha256;s.trusted.revisions.push(sh);
 const sel=["--id",ID1,"--revision",sh],ref=join(s.root,"ref-observation.json");
 save(ref,{repository:project,ref:"refs/heads/example",source:s.b.selector.source,provenance:"controlled fixture observation"});const v=ok(s.cmd("show",...sel,"--ref-observation",ref));assert.equal(v.observations[0].freshness,"stale_relative_to_caller_observed_ref");assert.equal(ok(s.cmd("show",...sel)).observations[0].freshness,"unknown_no_ref_observation");
 const out=join(s.root,"x.json"),e=ok(s.cmd("export",...sel,...s.flags(),"--output",out,"--include-evidence","yes"));const original=readFileSync(out),x=JSON.parse(original);
 const replay=(ex,root=e.selected_root_sha256)=>run(["discovery","verify-export","--project",project,"--input",out,"--export-sha256",ex,"--root-sha256",root,...s.flags().slice(2)]);
 bad(replay(e.export_sha256,"0".repeat(64)),/Independent export root mismatch/);
 x.entries.pop();bad(replay(save(out,x)),/entry coverage/);
 const redacted=JSON.parse(original);redacted.focused=[];bad(replay(save(out,redacted)),/focused view mismatch/);
 writeFileSync(out,original);assert.equal(ok(replay(e.export_sha256)).focused.length,1);
 const raw=readFileSync(s.paths[0]);rmSync(s.paths[0]);bad(s.cmd("verify",...sel,...s.flags()),/not archived/);assert.equal(ok(s.cmd("show",...sel)).verification,"integrity_only");writeFileSync(s.paths[0],raw);
 const unknown={...a,discovery_id:"RD-"+"a".repeat(32),schema_version:2};bad(run(s.write(unknown)),/identity\/schema/);
 const sourceOnly=record(project,"RD-"+"b".repeat(32),{...s.a,edges:[]},"Source context");sourceOnly.interpretation.provenance="source_only_context";assert.equal(s.put(sourceOnly).focused[0].edges.length,0);
});
test("G6: bounded large synthetic chain and deterministic index rebuild",t=>{
 const s=setup(t),a=record(project,ID1,s.a),h=s.put(a).revision_sha256;let prior=h;
 for(let i=2;i<=200;i++){const r={...a,sequence:i,parent_sha256:prior,operation:"review",observation:null,observation_ref:oid(s.a),review:{disposition:"needs_investigation",reviewer:"fixture-reviewer",rationale:"Synthetic history "+i,receipt_sha256:null,repair_of:null},actor:"fixture-recorder"};const raw=bytes(r);writeFileSync(join(s.dir(ID1),String(i).padStart(8,"0")+".json"),raw);prior=hash(raw);}
 const idx=ok(s.cmd("index"));assert.equal(idx.manifest.records[0].revisions.length,200);assert.equal(ok(s.cmd("show","--id",ID1,"--revision",h)).history.length,1);
 const cache=join(s.root,"derived.json");ok(s.cmd("index","--output",cache));writeFileSync(cache,"corrupt cache");assert.equal(ok(s.cmd("index")).root_sha256,idx.root_sha256);const rebuilt=join(s.root,"rebuilt.json");ok(s.cmd("index","--output",rebuilt));assert.equal(JSON.parse(readFileSync(rebuilt)).root_sha256,idx.root_sha256);
 writeFileSync(join(s.dir(ID1),"00000201.json"),"{}");bad(s.cmd("index"),/Revision count budget/);
});

test("G3/G6: common framed byte boundary and physical staging admission",t=>{
 const s=setup(t),r=record(project,ID1,s.a),raw=bytes(r),charge=revisionCharge(raw.length);
 s.put(r);const o={project,library:s.library},current=storeInventory(o);
 assert.equal(current.bytes,charge);assert.equal(current.count,1);assert(current.namespaces.has(ID1));
 const budget={bytes:SCAN_BYTES-charge,count:0};assert.equal(storeLoad(o,ID1,budget).length,1);assert.equal(budget.bytes,SCAN_BYTES);
 assert.throws(()=>storeLoad(o,ID1,{bytes:SCAN_BYTES-charge+1,count:0}),/Remaining handoff byte budget/);
 assert.doesNotThrow(()=>checkCapacity({...current,bytes:SCAN_BYTES-charge,count:9999},r,raw));
 assert.throws(()=>checkCapacity({...current,bytes:SCAN_BYTES-charge+1},r,raw),/Inventory byte budget/);
 assert.throws(()=>checkCapacity({...current,count:10000},r,raw),/Inventory revision budget/);
 // Reserve two physical slots: staging plus the linked revision. At 399 entries reject.
 for(let i=0;i<398;i++)mkdirSync(join(s.dir(ID1),".stage-"+i.toString(36)));
 const next=review(r,hash(raw),s.a,"supported");bad(run(s.write(next)),/Directory scan budget/);
 assert.equal(ok(s.cmd("list")).pagination.total,1);assert.equal(s.put(r).revision_sha256,hash(raw));
});
