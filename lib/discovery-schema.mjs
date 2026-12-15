import { parseEvidenceObject, readBytes, sha256, repositoryPath } from "./inspect-evidence.mjs";
import { projectKey, requireIdentity, COMMIT, DIGEST } from "./archive.mjs";
export const REV_BYTES=256*1024, SCAN_BYTES=80*1024*1024, EXPORT_BYTES=128*1024*1024;
export const ID=/^RD-[a-f0-9]{32}$/;
export const categories=["cross_module_dependency","shared_function","unexpected_path","architectural_coupling","historical_change","suspected_defect","extraction_inaccuracy","other"];
export const statuses=["unreviewed","needs_investigation","supported","rejected","superseded","confirmed_runtime_defect","repair_verified"];
export function need(ok,msg){if(!ok)throw Error(msg);}
export const digest=x=>typeof x==="string"&&DIGEST.test(x);
export const commit=x=>typeof x==="string"&&COMMIT.test(x);
export function fields(x,keys){need(x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)),"Unknown or missing record fields");}
export function text(x,max=8192){need(typeof x==="string"&&x.trim()&&x.isWellFormed()&&Buffer.byteLength(x)<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(x),"Invalid bounded text");return x;}
export function integer(x,min,max){need(Number.isSafeInteger(x)&&x>=min&&x<=max,"Invalid bounded integer");return x;}
export function enumOf(x,values){need(values.includes(x),"Unknown enum value");return x;}
export function list(x,max){need(Array.isArray(x)&&x.length<=max,"Array count budget");return x;}
export function canonical(x){return Buffer.from(JSON.stringify(sort(x))+"\n");}
function sort(x){if(Array.isArray(x))return x.map(sort);if(x&&typeof x==="object")return Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])]));return x;}
export function parse(raw,name,max=REV_BYTES,strict=false){
  need(raw.length<=max,"Record byte budget");
  // Bound nesting before native parsing or recursive canonicalization.
  const str=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(raw);let depth=0,quoted=false,escape=false;
  for(const ch of str){if(quoted){if(escape)escape=false;else if(ch==="\\")escape=true;else if(ch==='"')quoted=false;}else if(ch==='"')quoted=true;else if(ch==="{"||ch==="["){need(++depth<=32,"JSON nesting depth budget");}else if(ch==="}"||ch==="]")depth--;}
  const v=parseEvidenceObject(raw,name);
  if(strict)need(raw.equals(canonical(v)),"Noncanonical discovery encoding");
  return v;
}
export function read(path,max=REV_BYTES,strict=false){return parse(readBytes(path,max,Infinity,{noFollow:true}),"discovery data",max,strict);}
export function ordered(x,max,check){list(x,max);const keys=x.map(v=>{check(v);return JSON.stringify(sort(v));});need(keys.every((k,i)=>i===0||keys[i-1]<k),"Unsorted or duplicate selection");}
export function timestamp(s){need(typeof s==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s,"Invalid UTC timestamp");}
export function pathSafe(p){need(repositoryPath(p)&&p.isWellFormed()&&p.split("/").every(x=>!/[<>:"|?*]/.test(x)&&!/[. ]$/.test(x)&&!/^\.git$/i.test(x)&&!/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(x)),"Unsafe source path");}
export function selector(s,project){fields(s,["kind","project","version","source","entry_sha256","graph_sha256","receipt_sha256","scope","producer","template","tree"]);requireIdentity(project,s.version);need(s.project===project&&projectKey(project)===project&&["version","snapshot"].includes(s.kind)&&commit(s.source)&&digest(s.entry_sha256)&&digest(s.graph_sha256)&&digest(s.receipt_sha256)&&s.scope==="feature-evidence"&&s.producer==="0.9.109"&&(s.kind==="version"?s.tree===null:commit(s.tree)),"Invalid exact evidence selector");text(s.template,256);}
export function observation(o,project){fields(o,["selector","nodes","edges","citations","coverage","prior","continuity"]);selector(o.selector,project);ordered(o.nodes,128,x=>text(x,2048));ordered(o.edges,256,x=>{need(Array.isArray(x)&&x.length===3,"Invalid directed edge");x.forEach(v=>text(v,2048));});ordered(o.citations,256,x=>{fields(x,["path","line","producer_line","source_sha256","line_sha256"]);pathSafe(x.path);integer(x.line,1,Number.MAX_SAFE_INTEGER);need(x.producer_line===null||Number.isSafeInteger(x.producer_line)&&x.producer_line>0,"Invalid producer line");need(digest(x.source_sha256)&&digest(x.line_sha256),"Invalid citation digest");});need(o.nodes.length>0&&o.citations.length>0&&o.coverage==="selected_feature_evidence","Empty or invalid selected evidence");need(o.prior===null&&o.continuity===null||digest(o.prior)&&typeof o.continuity==="string","Invalid continuity");if(o.continuity!==null)text(o.continuity);}
export const observationId=o=>sha256(canonical({selector:o.selector,nodes:o.nodes,edges:o.edges,citations:o.citations,coverage:o.coverage}));
export function revision(r,project,id){
  fields(r,["schema_version","project","discovery_id","sequence","parent_sha256","operation","title","category","significance","observation","observation_ref","interpretation","review","links","recorded_at","actor"]);
  need(r.schema_version===1&&r.project===project&&projectKey(project)===project&&typeof r.discovery_id==="string"&&ID.test(r.discovery_id)&&r.discovery_id===id,"Invalid discovery identity/schema");integer(r.sequence,1,200);need(r.sequence===1?r.parent_sha256===null:digest(r.parent_sha256),"Invalid parent digest");enumOf(r.operation,["create","observe","review","link"]);need((r.sequence===1)===(r.operation==="create"),"Invalid genesis operation");text(r.title,200);enumOf(r.category,categories);text(r.significance);timestamp(r.recorded_at);text(r.actor,256);
  if(["create","observe"].includes(r.operation)){observation(r.observation,project);need(r.observation_ref===null&&r.review===null,"Observation cannot promote review");}else{need(r.observation===null&&digest(r.observation_ref),"Missing observation reference");}
  fields(r.interpretation,["provenance","kind","confidence","explanation"]);enumOf(r.interpretation.provenance,["extracted_member","source_only_context","hypothesis_about_members"]);enumOf(r.interpretation.kind,["observation","hypothesis","source_supported_analysis","reproduction_claim","repair_claim"]);enumOf(r.interpretation.confidence,["low","medium","high","unknown"]);text(r.interpretation.explanation);
  if(r.operation==="review"){fields(r.review,["disposition","reviewer","rationale","receipt_sha256","repair_of"]);enumOf(r.review.disposition,statuses.filter(x=>x!=="unreviewed"));text(r.review.reviewer,256);text(r.review.rationale);need(r.review.receipt_sha256===null||digest(r.review.receipt_sha256),"Invalid review receipt pin");need(r.review.repair_of===null||digest(r.review.repair_of),"Invalid repair link");}else need(r.review===null,"Unexpected review");
  ordered(r.links,32,l=>{fields(l,["kind","id","revision","reference"]);enumOf(l.kind,["related","alias","merge","split","supersedes","issue","pr"]);if(["issue","pr"].includes(l.kind)){need(l.id===null&&l.revision===null,"Invalid external link");text(l.reference,2048);}else{need(typeof l.id==="string"&&ID.test(l.id)&&l.id!==id&&digest(l.revision)&&l.reference===null,"Invalid pinned discovery link");}});
  if(r.operation==="link")need(r.links.length>0,"Empty link decision");
  const identityLinks=r.links.filter(l=>["merge","split","alias","supersedes"].includes(l.kind));need(new Set(identityLinks.map(l=>l.id)).size===identityLinks.length,"Duplicate identity link target");
  return r;
}
export function chain(rows,project,id){
  const observations=new Map(),authors=new Map(),dispositions=new Map(),confirmations=new Map();let prev=null,active=null;
  for(const row of rows){const r=revision(row.value,project,id);need(r.sequence===(prev?.value.sequence??0)+1&&r.parent_sha256===(prev?.sha??null),"Revision chain gap or parent mismatch");
    if(r.observation){const o=r.observation,oid=observationId(o);need(!observations.has(oid),"Duplicate observation identity");need(r.operation==="create"?o.prior===null:o.prior!==null&&observations.has(o.prior),"Unknown prior observation");observations.set(oid,o);authors.set(oid,r.actor);dispositions.set(oid,"unreviewed");active=oid;
    }else{need(observations.has(r.observation_ref),"Unknown observation reference");active=r.observation_ref;}
    need(r.interpretation.provenance!=="extracted_member"||observations.get(active).edges.length>0,"Extracted claim lacks member edge");
    if(r.review){const d=r.review.disposition,old=dispositions.get(active);const advanced=["confirmed_runtime_defect","repair_verified"].includes(d);
      need(!advanced||r.review.receipt_sha256!==null,"Independent review receipt required");need(advanced||r.review.receipt_sha256===null,"Unexpected runtime receipt");need(r.review.reviewer!==authors.get(active)&&r.review.reviewer!==r.actor,"Self-attested review rejected");
      if(d==="confirmed_runtime_defect"){need(["supported","needs_investigation"].includes(old)&&r.review.repair_of===null,"Invalid confirmation transition");confirmations.set(row.sha,{revision:row.sha,observation:active,source:observations.get(active).selector.source,receipt:r.review.receipt_sha256});}
      else if(d==="repair_verified"){const confirmed=confirmations.get(r.review.repair_of);need(confirmed&&dispositions.get(confirmed.observation)==="confirmed_runtime_defect"&&["unreviewed","needs_investigation","supported"].includes(old)&&observations.get(active).selector.source!==confirmed.source&&observations.get(active).prior===confirmed.observation,"Repair requires new source and prior confirmed observation");}
      else {need(r.review.repair_of===null,"Unexpected repair link");need(d!=="supported"||old!=="confirmed_runtime_defect","Explicit disposition required after confirmation");}
      dispositions.set(active,d);
    }
    prev=row;
  }
  const disposition=dispositions.get(active)??"unreviewed";
  return {observations,authors,dispositions,active,disposition,confirmations,lifecycle:disposition==="superseded"?"superseded_by_review":["rejected","repair_verified"].includes(disposition)?"closed_by_review":"open"};
}
