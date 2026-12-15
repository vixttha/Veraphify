import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { hash } from "./discovery-fixture.mjs";
const dir=process.argv[2],raw=readFileSync(join(dir,"handoff.json"));assert.equal(hash(raw),process.argv[3]);const h=JSON.parse(raw),cli=fileURLToPath(new URL("../veraphifiy.mjs",import.meta.url));
assert.equal(h.run,process.env.GITHUB_RUN_ID);assert.equal(h.attempt,process.env.GITHUB_RUN_ATTEMPT);assert.equal(h.product,process.env.GITHUB_SHA);
for(const [name,digest] of [["trust.json",h.trust_sha256],["root.json",h.root_sha256],["fixture.json",h.fixture_sha256]])assert.equal(hash(readFileSync(join(dir,name))),digest);
const t=JSON.parse(readFileSync(join(dir,"trust.json"))),f=JSON.parse(readFileSync(join(dir,"fixture.json")));assert.equal(f.pins[0].exit,1);assert.equal(f.pins[0].actual,"1");assert.equal(f.pins[1].exit,0);assert.equal(f.pins[1].actual,"2");assert.equal(t.receipts.length,2);
const flags=["--trusted-pins",join(dir,"trust.json"),"--trusted-pins-sha256",h.trust_sha256],cmd=(c,...args)=>JSON.parse(execFileSync(process.execPath,[cli,"discovery",c,"--project",h.project,...args],{encoding:"utf8"}));
for(const e of h.exports){const v=cmd("verify-export","--input",join(dir,e.path),"--export-sha256",e.sha256,"--root-sha256",e.root_sha256,...flags);assert.equal(v.revision,e.revision);const r=cmd("verify","--library",join(dir,"library"),"--archive",join(dir,"archive"),"--id",e.id,"--revision",e.revision,...flags,"--root-manifest",join(dir,"root.json"),"--root-sha256",h.root_sha256);assert.equal(r.recorded_disposition,e.status);assert.equal(r.review_receipts_checked,e.status==="repair_verified"?2:0);}
console.log("RDL INDEPENDENT REPLAY PASS",h.root_sha256);
