import { join } from "node:path";
import { loadVersion,entryPath,readArchiveFile } from "./archive.mjs";
import { loadSnapshot } from "./snapshots.mjs";
import { sha256,parseEvidenceObject,mapSourceLines,matchedLocation } from "./inspect-evidence.mjs";
import { need,fields,list,digest,canonical,parse,text,pathSafe,observationId,chain,enumOf,integer,commit,selector } from "./discovery-schema.mjs";
const relations=["implemented_in","tested_by","documented_in","changed_in"];
export function trust(t,project){fields(t,["schema_version","project","entries","revisions","receipts","authority"]);need(t.schema_version===1&&t.project===project,"Wrong trust manifest project/schema");list(t.entries,200).forEach(s=>selector(s,project));list(t.revisions,1000).forEach(x=>need(digest(x),"Invalid trusted revision"));list(t.receipts,200);list(t.authority,200);return t;}
const equal=(a,b)=>canonical(a).equals(canonical(b));
export function rawEntry(archive,s){return readArchiveFile(s.kind==="version"?entryPath(archive,s.project,s.version):join(archive,"development-v1",sha256(JSON.stringify([s.project,s.version])),s.source+".json"));}
export function bind(o,s,t){
  need(t.entries.some(x=>equal(x,s)),"Missing independent entry pin");const opts={archive:o.archive,project:o.project,version:s.version,source:s.source};
  o._entries??=new Map();const cacheKey=sha256(canonical(s));if(o._entries.has(cacheKey))return o._entries.get(cacheKey);
  const v=s.kind==="version"?loadVersion({...opts,"archive-sha256":s.entry_sha256}):loadSnapshot({...opts,"snapshot-sha256":s.entry_sha256});
  const rec=parseEvidenceObject(Buffer.from(v.entry.receipt,"base64"),"receipt");
  need(v.summary.graph_sha256===s.graph_sha256&&v.summary.receipt_sha256===s.receipt_sha256&&rec.template_version===s.template&&rec.scope===s.scope&&rec.graphify_version===s.producer&&(v.result.source_tree??null)===s.tree,"Evidence selector mismatch");
  const paths=new Map();for(const p of v.sourceBlobs.keys()){pathSafe(p);const parts=p.split("/");for(let i=1;i<=parts.length;i++){const name=parts.slice(0,i).join("/"),key=name.toLowerCase();need(!paths.has(key)||paths.get(key)===name,"Case-colliding source paths");paths.set(key,name);}}
  o._entryBytes=(o._entryBytes??0)+Buffer.byteLength(v.entry.graph)+Buffer.byteLength(v.entry.receipt)+v.entry.blobs.reduce((n,x)=>n+Buffer.byteLength(x[1]),0);need(o._entryBytes<=80*1024*1024,"Aggregate evidence read budget");
  o._entries.set(cacheKey,v);return v;
}
function lineDigest(blob,line){let start=0;for(let i=1;i<line;i++){const end=blob.indexOf(10,start);need(end>=0,"Citation outside source");start=end+1;}need(start<blob.length,"Citation outside source");const end=blob.indexOf(10,start);return sha256(blob.subarray(start,end<0?blob.length:end));}
export function checkObservation(o,obs,t){
  const v=bind(o,obs.selector,t),selected=new Set(obs.nodes),members=[],edges=[];
  for(const id of selected){need(v.evidence.nodes.has(id),"Missing selected node");const n=v.evidence.nodes.get(id);text(n.label,8192);const view={id:n.id,label:n.label};for(const k of ["file_type","source_file","source_location"]){if(n[k]!==undefined&&n[k]!==null){if(k==="source_file"&&n[k]===""){view[k]="";continue;}text(n[k],2048);view[k]=n[k];}}members.push(view);}
  const citation=(p,line,producer)=>{const b=v.sourceBlobs.get(p);need(b,"Missing citation source");return {path:p,line,producer_line:producer,source_sha256:sha256(b),line_sha256:lineDigest(b,line)};};
  for(const c of obs.citations){const source=v.sourceBlobs.get(c.path);need(source,"Missing citation source");new TextDecoder("utf-8",{fatal:true}).decode(source);if(c.producer_line!==null)need(mapSourceLines(source,c.path,new Set([c.producer_line])).get(c.producer_line)===c.line,"Citation producer coordinate mismatch");need(equal(c,citation(c.path,c.line,c.producer_line)),"Citation digest mismatch");}
  for(const [source,relation,target] of obs.edges){need(selected.has(source)&&selected.has(target),"Unselected edge endpoint");const e=v.evidence.links.find(x=>x.source===source&&x.relation===relation&&x.target===target);need(e,"Missing directed edge");edges.push({source,relation,target,confidence:e.confidence,confidence_score:e.confidence_score,weight:e.weight,...(typeof e.source_file==="string"?{source_file:e.source_file}:{}),...(typeof e.source_location==="string"?{source_location:e.source_location}:{})});if(relations.includes(relation)){const loc=matchedLocation(e,v.evidence.nodes.get(target));need(loc,"Invalid edge citation");const line=mapSourceLines(v.sourceBlobs.get(loc.path),loc.path,new Set([loc.line])).get(loc.line);need(obs.citations.some(c=>equal(c,citation(loc.path,line,loc.line===line?null:loc.line))),"Missing exact edge citation");}}
  return {observation_sha256:observationId(obs),nodes:members,edges,citations:obs.citations,verification:"exact_entry_and_citations_verified"};
}
function receipt(o,r,obs,t){
  const h=r.review.receipt_sha256;const found=t.receipts.filter(x=>sha256(canonical(x))===h);need(found.length===1,"Missing independent review receipt");const x=found[0];
  fields(x,["schema_version","project","discovery_id","observation_sha256","source","entry_sha256","reviewer","decision","expected","actual","test_path","test_sha256","command","exit_code","verdict","run_id","attempt","artifact_id"]);
  need(x.schema_version===1&&x.project===o.project&&x.discovery_id===r.discovery_id&&x.observation_sha256===observationId(obs)&&x.source===obs.selector.source&&x.entry_sha256===obs.selector.entry_sha256&&x.reviewer===r.review.reviewer&&x.decision===r.review.disposition,"Review receipt binding mismatch");
  text(x.expected);text(x.actual);text(x.command);pathSafe(x.test_path);need(digest(x.test_sha256),"Invalid test pin");integer(x.exit_code,0,255);for(const k of ["run_id","attempt","artifact_id"])need(x[k]===null||typeof x[k]==="string"&&/^[1-9][0-9]{0,19}$/.test(x[k]),"Invalid receipt run identity");need((x.run_id===null)===(x.attempt===null)&&(x.artifact_id===null||x.run_id!==null),"Incomplete receipt run identity");
  const v=bind(o,obs.selector,t);need(v.sourceBlobs.has(x.test_path)&&sha256(v.sourceBlobs.get(x.test_path))===x.test_sha256,"Test source not independently pinned");
  need(x.decision==="confirmed_runtime_defect"?x.verdict==="fail"&&x.exit_code!==0&&x.expected!==x.actual:x.verdict==="pass"&&x.exit_code===0&&x.expected===x.actual,"Review outcome mismatch");
  const grants=t.authority.filter(g=>{fields(g,["reviewer","decision","receipt_sha256","observation_sha256","source"]);return g.reviewer===x.reviewer&&g.decision===x.decision&&g.receipt_sha256===h&&g.observation_sha256===x.observation_sha256&&g.source===x.source;});need(grants.length===1,"Missing independent reviewer grant");return x;
}
export function verifyHistory(o,rows,t){const id=rows[0].value.discovery_id,state=chain(rows,o.project,id);const focused=[],receipts=new Map();let reviewed=0,viewBytes=0;for(const row of rows){const r=row.value;if(r.observation){need(r.interpretation.provenance!=="extracted_member"||r.observation.edges.length>0,"Extracted claim lacks member edge");const view=checkObservation(o,r.observation,t);viewBytes+=canonical(view).length;need(viewBytes<=16*1024*1024,"Focused evidence view budget");focused.push(view);}
    if(r.review?.receipt_sha256){const x=receipt(o,r,state.observations.get(r.observation_ref),t);
      if(r.review.disposition==="repair_verified"){const prior=receipts.get(r.review.repair_of);need(prior&&prior.verdict==="fail"&&prior.expected===x.expected&&prior.test_path===x.test_path&&prior.test_sha256===x.test_sha256,"Repair regression must match independently pinned failing test");}receipts.set(row.sha,x);reviewed++;}
  }return {focused,review_receipts_checked:reviewed,verification:reviewed?"independently_pinned_review_receipt_checked":"exact_entry_and_citations_verified",trust:"external_manifest_is_caller_trusted_not_identity_authentication"};
}
