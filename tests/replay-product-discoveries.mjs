import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { hash } from "./discovery-fixture.mjs";
const dir=process.argv[2],raw=readFileSync(join(dir,"product-handoff.json"));assert.equal(hash(raw),process.argv[3]);const h=JSON.parse(raw);
assert.equal(h.product,process.env.GITHUB_SHA);assert.equal(h.run,process.env.GITHUB_RUN_ID);assert.equal(h.attempt,process.env.GITHUB_RUN_ATTEMPT);assert.equal(h.history,"24e1009801aaeb42c680f33370d45f863cf17451");
const cli=fileURLToPath(new URL("../veraphifiy.mjs",import.meta.url));assert.deepEqual(h.findings.map(x=>x.version),["v0.0.9.4","v0.0.9.5"]);
for(const r of h.findings){const v=JSON.parse(execFileSync(process.execPath,[cli,"discovery","verify","--project",h.project,"--library",join(dir,"library"),"--archive",join(dir,"archive"),"--trusted-pins",join(dir,"trust.json"),"--trusted-pins-sha256",h.trust_sha256,"--id",r.id,"--revision",r.revision,"--root-manifest",join(dir,"root.json"),"--root-sha256",h.root_sha256],{encoding:"utf8"}));assert.deepEqual(v.focused[0].citations[0],r.citation);assert.equal(v.recorded_disposition,"unreviewed");}
console.log("RDL INDEPENDENT PINNED PRODUCT EXAMPLES PASS",h.root_sha256);
