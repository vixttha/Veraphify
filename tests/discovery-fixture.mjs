import { readFileSync,writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
export const hash=b=>createHash("sha256").update(b).digest("hex");
const sort=x=>Array.isArray(x)?x.map(sort):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])])):x;
export const bytes=x=>Buffer.from(JSON.stringify(sort(x))+"\n");
export const ordered=x=>x.sort((a,b)=>JSON.stringify(sort(a))<JSON.stringify(sort(b))?-1:JSON.stringify(sort(a))>JSON.stringify(sort(b))?1:0);
export const save=(path,x)=>{const b=bytes(x);writeFileSync(path,b);return hash(b);};
export const ID1="RD-"+"1".repeat(32),ID2="RD-"+"2".repeat(32);
export function obs(raw,version,kind,prior=null){
  const envelope=JSON.parse(raw),a=kind==="snapshot"?envelope.evidence:envelope,g=JSON.parse(Buffer.from(a.graph,"base64")),rec=JSON.parse(Buffer.from(a.receipt,"base64"));
  const edge=g.links.find(e=>e.relation==="implemented_in"),path=edge.source_file,source=Buffer.from(a.blobs.find(x=>x[0]===path)[1],"base64"),producer=Number(edge.source_location.slice(1));
  // Independent coordinate oracle for fixture UTF-8: splitlines separators, count LF before selected segment.
  const segments=source.toString("utf8").split(/(\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029])/u);const prefix=segments.slice(0,(producer-1)*2).join("");const line=prefix.split("\n").length;
  const cite={path,line,producer_line:line===producer?null:producer,source_sha256:hash(source),line_sha256:hash(Buffer.from(source.toString("utf8").split("\n")[line-1]))};
  return {selector:{kind,project:a.project.toLowerCase(),version,source:a.source,entry_sha256:hash(raw),graph_sha256:rec.graph_sha256,receipt_sha256:a.receipt_sha256,scope:rec.scope,producer:rec.graphify_version,template:rec.template_version,tree:kind==="snapshot"?envelope.source_tree:null},nodes:ordered([edge.source,edge.target]),edges:[[edge.source,edge.relation,edge.target]],citations:[cite],coverage:"selected_feature_evidence",prior,continuity:prior?"Explicit continuation of fixture investigation":null};
}
export const oid=o=>hash(bytes({selector:o.selector,nodes:o.nodes,edges:o.edges,citations:o.citations,coverage:o.coverage}));
export function record(project,id,o,title="Investigation",prior=null,seq=1){
  return {schema_version:1,project,discovery_id:id,sequence:seq,parent_sha256:prior,operation:seq===1?"create":"observe",title,category:"suspected_defect",significance:"Inspect exact source evidence",observation:o,observation_ref:null,interpretation:{provenance:"extracted_member",kind:"observation",confidence:"medium",explanation:"Selected evidence, not runtime proof"},review:null,links:[],recorded_at:"2026-12-15T00:00:00.000Z",actor:"fixture-author"};
}
export function review(r,parent,o,disposition,receipt=null,repair=null){return {...r,sequence:r.sequence+1,parent_sha256:parent,operation:"review",observation:null,observation_ref:oid(o),review:{disposition,reviewer:"fixture-reviewer",rationale:"Explicit independent review decision",receipt_sha256:receipt,repair_of:repair},actor:"fixture-recorder"};}
export function grant(t,r,o,testPath,testHash,expected,actual,exit,run=null,attempt=null){const receipt={schema_version:1,project:r.project,discovery_id:r.discovery_id,observation_sha256:oid(o),source:o.selector.source,entry_sha256:o.selector.entry_sha256,reviewer:"fixture-reviewer",decision:exit===0?"repair_verified":"confirmed_runtime_defect",expected,actual,test_path:testPath,test_sha256:testHash,command:"python -B test_feature.py (inert reference)",exit_code:exit,verdict:exit===0?"pass":"fail",run_id:run,attempt,artifact_id:null};const h=hash(bytes(receipt));t.receipts.push(receipt);t.authority.push({reviewer:receipt.reviewer,decision:receipt.decision,receipt_sha256:h,observation_sha256:receipt.observation_sha256,source:receipt.source});return h;}
export function trust(project,entries){return {schema_version:1,project,entries,revisions:[],receipts:[],authority:[]};}
