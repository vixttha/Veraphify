import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { obs,oid,record,review,grant,trust,save,bytes,hash,ID1,ID2 } from "./discovery-fixture.mjs";
const dir=process.argv[2],f=JSON.parse(readFileSync(join(dir,"fixture.json"))),project=f.project,library=join(dir,"library"),archive=join(dir,"archive"),tp=join(dir,"trust.json"),input=join(dir,"input.json"),cli=fileURLToPath(new URL("../veraphifiy.mjs",import.meta.url));
const [a,b]=f.pins.map((p,i)=>obs(readFileSync(join(dir,p.path)),p.version,"version"));b.prior=oid(a);b.continuity="Same explicit fixture feature after repair";
const t=trust(project,[a.selector,b.selector]);
function flags(){return ["--archive",archive,"--trusted-pins",tp,"--trusted-pins-sha256",save(tp,t)];}
function cmd(c,...args){return JSON.parse(execFileSync(process.execPath,[cli,"discovery",c,"--project",project,"--library",library,...args],{encoding:"utf8"}));}
function put(r){save(input,r);const v=cmd(r.sequence===1?"add":"append","--input",input,...flags(),...(r.sequence===1?[]:["--id",r.discovery_id,"--sequence",String(r.sequence),"--expected-parent",r.parent_sha256]));t.revisions.push(v.revision_sha256);return v.revision_sha256;}
let r=record(project,ID1,a,"Incorrect fixture export"),h=put(r);
r=review(r,h,a,"needs_investigation");h=put(r);
const fail=f.pins[0],pass=f.pins[1];assert.equal(fail.exit,1);assert.equal(pass.exit,0);
r=review(r,h,a,"confirmed_runtime_defect",grant(t,r,a,"test_feature.py",fail.test_sha256,fail.expected,fail.actual,fail.exit,f.run,f.attempt));h=put(r);const confirmed=h;
r=record(project,ID1,b,"Fixture export repaired",h,4);h=put(r);
r=review(r,h,b,"repair_verified",grant(t,r,b,"test_feature.py",pass.test_sha256,pass.expected,pass.actual,pass.exit,f.run,f.attempt),confirmed);h=put(r);
const first=h;let other=record(project,ID2,b,"Hypothesis: test expects 3");other.interpretation={provenance:"hypothesis_about_members",kind:"hypothesis",confidence:"low",explanation:"Hypothesis contradicted by actual archived test and observed result"};other.observation={...b,prior:null,continuity:null};const ob=other.observation;let q=put(other);other=review(other,q,ob,"rejected");q=put(other);
const idx=cmd("index");assert.equal(idx.pagination.total,2);const root=save(join(dir,"root.json"),idx.manifest),exports=[];
for(const [id,rev,status] of [[ID1,first,"repair_verified"],[ID2,q,"rejected"]]){const out=join(dir,id+".json"),v=cmd("verify","--id",id,"--revision",rev,...flags(),"--root-manifest",join(dir,"root.json"),"--root-sha256",root);assert.equal(v.recorded_disposition,status);const e=cmd("export","--id",id,"--revision",rev,...flags(),"--output",out,"--include-evidence","yes");exports.push({id,revision:rev,status,path:id+".json",sha256:e.export_sha256,root_sha256:e.selected_root_sha256});}
const trustSha=save(tp,t);save(join(dir,"handoff.json"),{project,run:f.run,attempt:f.attempt,product:f.product,fixture_sha256:hash(readFileSync(join(dir,"fixture.json"))),root_sha256:root,trust_sha256:trustSha,exports});console.log("RDL CONTROLLED DISCOVERIES PASS",first,q);
