import { linkSync, lstatSync, mkdirSync, mkdtempSync, opendirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { COMMIT, DIGEST, ENTRY_BYTES, projectKey, requireIdentity, buildEntry, verifyEntry, readArchiveFile, sourceTree } from "./archive.mjs";
import { parseEvidenceObject, readBytes, sha256 } from "./inspect-evidence.mjs";
import { discoverFeatures, navigateFeature, coordinates, pageOptions } from "./navigation.mjs";

export const PRODUCER = Object.freeze({ repository:"vixttha/Blender-Agent-Refinement-Toolkit", commit:"6af3c2025be3f51e02dca4e4502088c526aae6d1", path:"versions/v0.0.8", version:"0.9.109" });
const META_BYTES = 32768, LIST_BYTES = 80*1024*1024, MAX_ENTRIES = 1000;
const localCapture = {kind:"local", repository:null, run_id:null, attempt:null, artifact_id:null, workflow_sha:null, run_source:null};
function require(ok, message) { if (!ok) throw new Error(message); }
function fields(obj, keys) { return obj && typeof obj==="object" && !Array.isArray(obj) && Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k)); }
const decimal = s => typeof s==="string" && /^[1-9][0-9]{0,19}$/.test(s);
const full = s => typeof s==="string" && COMMIT.test(s);
function metadata(m, project, version, source) {
  require(fields(m,["producer","capture","association"]), "Invalid snapshot metadata fields");
  require(fields(m.producer,Object.keys(PRODUCER)) && Object.keys(PRODUCER).every(k=>m.producer[k]===PRODUCER[k]),"Unsupported producer mapping");
  const c=m.capture;
  require(fields(c,Object.keys(localCapture)),"Invalid capture fields");
  if(c.kind==="local") require(Object.keys(localCapture).every(k=>c[k]===localCapture[k]),"Local capture cannot claim CI fields");
  else require(c.kind==="github_actions" && projectKey(c.repository) && decimal(c.run_id) && decimal(c.attempt) && (c.artifact_id===null||decimal(c.artifact_id)) && full(c.workflow_sha) && full(c.run_source),"Invalid CI capture provenance");
  const a=m.association;
  let association=null;
  if(a!==null) {
    const common=a&&projectKey(a.repository)===projectKey(project)&&a.version===version&&a.source===source;
    if(common&&fields(a,["repository","version","source","issue"])&&decimal(a.issue))
      association={repository:projectKey(a.repository),version:a.version,source:a.source,issue:a.issue};
    else if(common&&fields(a,["repository","version","source","record_sha256"])&&typeof a.record_sha256==="string"&&DIGEST.test(a.record_sha256))
      association={repository:projectKey(a.repository),version:a.version,source:a.source,record_sha256:a.record_sha256};
    else throw new Error("Conflicting or invalid association");
  }
  return {producer:{...PRODUCER},capture:Object.fromEntries(Object.keys(localCapture).map(k=>[k,k==="repository"&&c[k]!==null?projectKey(c[k]):c[k]])),association};
}
function readMeta(path){ return parseEvidenceObject(readBytes(path,META_BYTES,Infinity,{noFollow:true}),"metadata"); }
function directory(path, create){
  if(create) {try{mkdirSync(path,{mode:0o700});}catch(e){if(e.code!=="EEXIST")throw e;}}
  require(lstatSync(path).isDirectory(),"Snapshot namespace must be an ordinary directory");
}
function bucket(o, create=false){
  if(create)mkdirSync(o.archive,{recursive:true,mode:0o700});
  directory(o.archive,false);
  const ns=join(o.archive,"development-v1");directory(ns,create);
  const p=join(ns,sha256(JSON.stringify([projectKey(o.project),o.version])));directory(p,create);return p;
}
function file(o,create=false){return join(bucket(o,create),o.source+".json");}
function checked(raw,o){
  // Validate exact envelope and nested metadata without changing legacy validation.
  const e=parseEvidenceObject(raw,"snapshot entry");
  require(fields(e,["snapshot_schema","status","evidence","source_tree","producer","capture","association"])&&e.snapshot_schema===1&&e.status==="development_only"&&full(e.source_tree),"Invalid snapshot envelope");
  require(fields(e.evidence,["format","project","version","source","graph","receipt","receipt_sha256","blobs","source_modes"])&&e.evidence.format===2&&e.evidence.source===o.source,"Snapshot source or format mismatch");
  const m=metadata({producer:e.producer,capture:e.capture,association:e.association},o.project,o.version,o.source);
  require(Buffer.byteLength(JSON.stringify(m))<=META_BYTES,"Snapshot metadata exceeds budget");
  const v=verifyEntry(e.evidence,o.project,o.version);
  // Require the writer's canonical representation for the new envelope only.
  const canonicalEntry={format:2,project:e.evidence.project,version:e.evidence.version,source:e.evidence.source,graph:e.evidence.graph,receipt:e.evidence.receipt,receipt_sha256:e.evidence.receipt_sha256,blobs:[...e.evidence.blobs].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),source_modes:[...e.evidence.source_modes].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)};
  require(raw.equals(Buffer.from(JSON.stringify({snapshot_schema:1,status:"development_only",evidence:canonicalEntry,source_tree:e.source_tree,...m})+"\n")),"Noncanonical snapshot encoding");
  return {...v,entry:e.evidence,result:{...v.summary,kind:"snapshot",snapshot_schema:1,status:e.status,source_tree:e.source_tree,producer_pin:m.producer,capture:m.capture,association:m.association,snapshot_sha256:sha256(raw),provenance:"caller_supplied_capture_not_ci_attestation",tree_verification:"recorded_only",verification:"source_and_snapshot_pinned"}};
}
export function loadSnapshot(o){
  requireIdentity(o.project,o.version);
  require(full(o.source)&&typeof o["snapshot-sha256"]==="string"&&DIGEST.test(o["snapshot-sha256"]),"Snapshot requires exact source and snapshot SHA-256");
  let raw;try{raw=readArchiveFile(file(o));}catch(e){if(e.code==="ENOENT")throw new Error("Development snapshot not found");throw e;}
  require(sha256(raw)===o["snapshot-sha256"],"Snapshot SHA-256 mismatch");
  return checked(raw,o);
}
function importSnapshot(o){
  require(full(o.source)&&o.checkout&&o.evidence&&o.metadata,"Snapshot import requires exact source, checkout, evidence and metadata");
  const m=metadata(readMeta(o.metadata),o.project,o.version,o.source);
  const tree=sourceTree(o.checkout,o.source);
  require(o["source-tree"]===undefined||o["source-tree"]===tree,"Source tree mismatch");
  const entry=buildEntry(o);
  const raw=Buffer.from(JSON.stringify({snapshot_schema:1,status:"development_only",evidence:entry,source_tree:tree,...m})+"\n");
  require(raw.length<=ENTRY_BYTES,"Snapshot exceeds total byte budget");
  const v=checked(raw,o),destination=file(o,true),dir=bucket(o);
  const staged=mkdtempSync(join(dir,".import-"));
  try{
    const p=join(staged,"entry.json");writeFileSync(p,raw,{flag:"wx",flush:true,mode:0o600});
    try{linkSync(p,destination);}catch(e){if(e.code!=="EEXIST")throw e;require(readArchiveFile(destination).equals(raw),"Existing development snapshot cannot be replaced");}
  }finally{rmSync(staged,{recursive:true,force:true});}
  return {...v.result,verification:"checkout_validated",tree_verification:"checkout_validated"};
}
function listSnapshots(o){
  const page=pageOptions(o.limit,o.offset);
  require(o.query===undefined||/^[a-f0-9]{1,40}$/.test(o.query),"Discovery query must be a lowercase source prefix");
  let dir;try{dir=bucket(o);}catch(e){if(e.code!=="ENOENT")throw e;}
  const names=[];let scanned=0;
  if(dir){
    const d=opendirSync(dir);
    try{for(let e;(e=d.readSync())!==null;){
      require(++scanned<=MAX_ENTRIES*2,"Snapshot directory scan budget exceeded");
      if(/^\.import-[A-Za-z0-9]+$/.test(e.name)&&e.isDirectory())continue;
      require(/^[a-f0-9]{40}\.json$/.test(e.name)&&e.isFile(),"Malformed completed snapshot entry");
      require(names.push(e.name.slice(0,40))<=MAX_ENTRIES,"Snapshot discovery entry budget exceeded");
    }}finally{d.closeSync();}
  }
  names.sort();const filtered=names.filter(s=>o.query===undefined||s.startsWith(o.query));
  const selected=filtered.slice(page.offset,page.offset+page.limit);
  let bytes=0;const snapshots=selected.map(source=>{
    const p=join(dir,source+".json"), size=lstatSync(p).size;
    require(size<=ENTRY_BYTES&&bytes+size<=LIST_BYTES,"Snapshot discovery byte budget exceeded");
    const raw=readArchiveFile(p);bytes+=raw.length;require(bytes<=LIST_BYTES,"Snapshot discovery byte budget exceeded");
    const v=checked(raw,{...o,source});
    return {source,snapshot_sha256:v.result.snapshot_sha256,source_tree:v.result.source_tree,status:"development_only",verification:"observed_digest_not_independent_pin"};
  });
  let observation=null;
  if(o["ref-observation"]!==undefined){
    const x=readMeta(o["ref-observation"]);
    require(fields(x,["repository","ref","source","provenance"])&&projectKey(x.repository)===projectKey(o.project)&&typeof x.ref==="string"&&x.ref.startsWith("refs/heads/")&&x.ref.length<=512&&!/[\x00-\x20\x7f]/.test(x.ref)&&full(x.source)&&typeof x.provenance==="string"&&x.provenance.trim()&&x.provenance.length<=2048,"Invalid ref observation");
    observation={...x,match:names.includes(x.source)?"recorded_source_name_present":"no_snapshot_for_observed_source",trust:"caller_supplied_observation_not_live_ref"};
  }
  return {project:projectKey(o.project),version:o.version,snapshots,pagination:{total:filtered.length,...page,next_offset:page.offset+selected.length<filtered.length?page.offset+selected.length:null},coverage:"current_local_names_selected_page_validated",observation,content_trust:"untrusted_archive_data"};
}
export function strictOptions(args,names){
  const {values,tokens}=parseArgs({args,options:Object.fromEntries(names.map(n=>[n,{type:"string"}])),tokens:true});
  const seen=new Set();for(const t of tokens){if(t.kind!=="option")continue;require(!seen.has(t.name),"Option --"+t.name+" may only be specified once");seen.add(t.name);}
  require(values.archive,"Specify an archive directory");return values;
}
export function snapshotCommand(args){
  const [command,...rest]=args;
  const extra={import:["source","checkout","evidence","metadata","source-tree"],list:["query","limit","offset","ref-observation"],verify:["source","snapshot-sha256"],discover:["source","snapshot-sha256","query","limit","offset"],navigate:["source","snapshot-sha256","feature","limit","offset"]};
  require(Object.hasOwn(extra,command),"Unknown snapshot command");
  const o=strictOptions(rest,["archive","project","version",...extra[command]]);requireIdentity(o.project,o.version);
  if(command==="import")return importSnapshot(o);
  if(command==="list")return listSnapshots(o);
  const v=loadSnapshot(o);
  if(command==="verify")return v.result;
  if(command==="discover")return {...v.result,...discoverFeatures(v.evidence,o.query,pageOptions(o.limit,o.offset))};
  require(o.feature?.startsWith("feature:")&&v.evidence.nodes.has(o.feature),"Feature is not present in selected snapshot");
  return {...v.result,feature:o.feature,citation_coordinates:coordinates,evidence_kind:"extracted_relationships_not_test_results",...navigateFeature(v.evidence,v.sourceBlobs,o.feature,pageOptions(o.limit,o.offset))};
}
