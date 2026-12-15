import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
const dir=process.argv[2],pin=process.argv[3],cli=fileURLToPath(new URL("../veraphifiy.mjs",import.meta.url)),hash=b=>createHash("sha256").update(b).digest("hex");
const raw=readFileSync(join(dir,"pins.json"));assert.equal(hash(raw),pin);
const p=JSON.parse(raw);assert.equal(p.run_id,process.env.GITHUB_RUN_ID);assert.equal(p.attempt,process.env.GITHUB_RUN_ATTEMPT);assert.equal(p.product_sha,process.env.GITHUB_SHA);
const cmd=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args,"--archive",join(dir,"archive"),"--project","example/veraphify-snapshot-fixture"],{encoding:"utf8"}));
const args=["compare"];
for(const [i,s] of p.pins.entries()){
  assert.equal(hash(readFileSync(join(dir,s.path))),s.snapshot_sha256);
  const result=cmd("snapshot","verify","--version","v1.0.0","--source",s.source,"--snapshot-sha256",s.snapshot_sha256);
  assert.equal(result.source_tree,s.tree);assert.equal(result.capture.run_id,p.run_id);assert.equal(result.capture.attempt,p.attempt);assert.deepEqual(result.producer_pin,p.producer);assert.equal(result.capture.run_source,process.env.GITHUB_SHA);assert.equal(result.capture.workflow_sha,process.env.GITHUB_WORKFLOW_SHA);assert.equal(result.capture.repository,process.env.GITHUB_REPOSITORY.toLowerCase());assert.equal(result.capture.artifact_id,null);
  const side=i?"right":"left";args.push("--"+side+"-kind","snapshot","--"+side+"-version","v1.0.0","--"+side+"-source",s.source,"--"+side+"-sha256",s.snapshot_sha256);
}
const result=cmd(...args);assert.deepEqual(result,JSON.parse(readFileSync(join(dir,"comparison.json"))));
assert.deepEqual(result.counts,{feature:{added:0,removed:0,changed:0},file:{added:0,removed:0,changed:2},relationship:{added:2,removed:2,changed:0}});
assert.equal(result.changes.length,6);console.log("INDEPENDENT SNAPSHOT REPLAY PASS",p.pins.map(x=>x.snapshot_sha256).join(" "));
