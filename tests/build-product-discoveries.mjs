import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { obs,record,trust,save,hash,ID1,ID2 } from "./discovery-fixture.mjs";
const dir=process.argv[2],f=JSON.parse(readFileSync(join(dir,"product-fixture.json"))),p=f.project,archive=join(dir,"archive"),library=join(dir,"library"),tp=join(dir,"trust.json"),input=join(dir,"input.json"),cli=fileURLToPath(new URL("../veraphifiy.mjs",import.meta.url));
const observations=f.pins.map(x=>{const raw=readFileSync(join(dir,x.path));assert.equal(hash(raw),x.entry_sha256);return obs(raw,x.version,"version");});const t=trust(p,observations.map(x=>x.selector));
const flags=()=>["--archive",archive,"--trusted-pins",tp,"--trusted-pins-sha256",save(tp,t)];
const cmd=(c,...a)=>JSON.parse(execFileSync(process.execPath,[cli,"discovery",c,"--project",p,"--library",library,...a],{encoding:"utf8"}));
const findings=[];
for(const [i,o] of observations.entries()){
 const id=i?ID2:ID1,r=record(p,id,o,i?"Development snapshot implementation evidence":"Agent discovery/navigation implementation evidence");
 r.category="historical_change";r.significance="Selected archived implementation citation in a retained public Veraphify checkpoint; not an inferred call path or defect.";
 save(input,r);const v=cmd("add","--input",input,...flags());t.revisions.push(v.revision_sha256);findings.push({id,revision:v.revision_sha256,version:o.selector.version,citation:o.citations[0],edge:o.edges[0]});
}
const idx=cmd("index"),root=save(join(dir,"root.json"),idx.manifest);assert.equal(idx.pagination.total,2);
for(const row of findings){const v=cmd("verify","--id",row.id,"--revision",row.revision,...flags(),"--root-manifest",join(dir,"root.json"),"--root-sha256",root);assert.equal(v.focused.length,1);assert.deepEqual(v.focused[0].citations[0],row.citation);}
save(join(dir,"product-handoff.json"),{project:p,product:f.product,run:f.run,attempt:f.attempt,history:f.history,root_sha256:root,trust_sha256:save(tp,t),findings});
