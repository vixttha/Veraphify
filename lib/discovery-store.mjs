import { lstatSync,mkdirSync,mkdtempSync,opendirSync,linkSync,writeFileSync,rmSync,rmdirSync } from "node:fs";
import { dirname,join } from "node:path";
import { sha256,readBytes } from "./inspect-evidence.mjs";
import { REV_BYTES,SCAN_BYTES,ID,need,parse,canonical,chain } from "./discovery-schema.mjs";
export function directory(p,create=false){if(create){try{mkdirSync(p,{mode:0o700});}catch(e){if(e.code!=="EEXIST")throw e;}}need(lstatSync(p).isDirectory(),"Discovery namespace must be ordinary directory");}
export function root(o,create=false){if(create)mkdirSync(o.library,{recursive:true,mode:0o700});directory(o.library);const v=join(o.library,"v1");directory(v,create);const p=join(v,sha256(o.project));directory(p,create);const r=join(p,"records");directory(r,create);return r;}
export const slot=n=>String(n).padStart(8,"0")+".json";
// Match readBytes' framed-byte allowance, including the decimal size and separator.
export const revisionCharge=n=>n+String(n).length+1;
function entries(dir,max){const a=[];const d=opendirSync(dir);try{for(let e;(e=d.readSync())!==null;){need(a.length<max,"Directory scan budget");a.push(e);}}finally{d.closeSync();}return a.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);}
function names(dir){return entries(dir,400).filter(e=>{if(/^\.stage-[A-Za-z0-9]+$/.test(e.name)&&e.isDirectory())return false;need(/^[0-9]{8}\.json$/.test(e.name)&&e.isFile(),"Malformed discovery revision path");return true;});}
export function load(o,id,budget={bytes:0,count:0}){need(typeof id==="string"&&ID.test(id),"Invalid discovery ID");let dir;try{dir=join(root(o),id);directory(dir);}catch(e){if(e.code==="ENOENT")return [];throw e;}const ns=names(dir);need(ns.length<=200,"Revision count budget");const rows=ns.map((e,i)=>{need(e.name===slot(i+1),"Revision chain gap");need(++budget.count<=10000,"Inventory revision budget");const raw=readBytes(join(dir,e.name),REV_BYTES,SCAN_BYTES-budget.bytes,{noFollow:true});budget.bytes+=revisionCharge(raw.length);return {raw,sha:sha256(raw),value:parse(raw,"revision",REV_BYTES,true)};});need(JSON.stringify(ns.map(x=>x.name))===JSON.stringify(names(dir).map(x=>x.name)),"Concurrent inventory drift");chain(rows,o.project,id);return rows;}
export function inventory(o){let dir;try{dir=root(o);}catch(e){if(e.code==="ENOENT")return {histories:new Map(),namespaces:new Set(),bytes:0,count:0,manifest:{schema_version:1,project:o.project,coverage:"complete_local_inventory",records:[]}};throw e;}function ids(){return entries(dir,1000).map(e=>{need(ID.test(e.name)&&e.isDirectory(),"Malformed discovery ID path");return e.name;});}const all=ids(),budget={bytes:0,count:0},histories=new Map();for(const id of all){const rows=load(o,id,budget);if(rows.length)histories.set(id,rows);}
  need(JSON.stringify(all)===JSON.stringify(ids()),"Concurrent inventory drift");for(const id of all)need(JSON.stringify(names(join(dir,id)).map(x=>x.name))===JSON.stringify((histories.get(id)??[]).map((_,i)=>slot(i+1))),"Concurrent inventory drift");
  return {histories,namespaces:new Set(all),bytes:budget.bytes,count:budget.count,manifest:{schema_version:1,project:o.project,coverage:"complete_local_inventory",records:[...histories].map(([id,rows])=>({id,revisions:rows.map((r,i)=>({sequence:i+1,sha256:r.sha}))}))}};
}
// Only cooperating writers under the documented controlled-parent assumption may
// mutate the namespace. An interrupted lock is deliberately not stolen by time/PID.
function withPublication(records,fn){
  const lock=join(dirname(records),".publication-lock"),deadline=performance.now()+10000;
  for(;;){try{mkdirSync(lock,{mode:0o700});break;}catch(e){if(e.code!=="EEXIST")throw e;try{directory(lock);}catch(d){if(d.code==="ENOENT")continue;throw d;}need(performance.now()<deadline,"Publication lock busy; retry or recover only after all writers stop");Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,25);}}
  try{return fn();}finally{rmdirSync(lock);}
}
export function checkCapacity(current,r,raw){
  need(current.namespaces.has(r.discovery_id)||current.namespaces.size<1000,"Discovery count budget");
  need(current.count<10000,"Inventory revision budget");
  need(current.bytes+revisionCharge(raw.length)<=SCAN_BYTES,"Inventory byte budget");
}
function exactRetry(rows,r,raw){
  if(r.sequence>rows.length)return false;
  need(rows[r.sequence-1].raw.equals(raw),"Conflicting immutable revision");return true;
}
export function publish(o,r,raw){
  // A completed immutable slot can be retried even after its writer was killed.
  // This path never creates a directory, takes a reservation or mutates history.
  if(exactRetry(load(o,r.discovery_id),r,raw)){
    const current=inventory(o);need(exactRetry(current.histories.get(r.discovery_id)??[],r,raw),"Concurrent inventory drift");return sha256(raw);
  }
  const records=root(o,true);
  return withPublication(records,()=>{
    const current=inventory(o),rows=current.histories.get(r.discovery_id)??[];
    if(exactRetry(rows,r,raw))return sha256(raw);
    need(r.sequence===rows.length+1&&r.parent_sha256===(rows.at(-1)?.sha??null),"Stale expected parent or sequence");
    chain([...rows,{raw,sha:sha256(raw),value:r}],o.project,r.discovery_id);
    checkCapacity(current,r,raw);
    const dir=join(records,r.discovery_id);directory(dir,true);
    // Reserve both the staging directory and the final revision, including after-link termination.
    need(entries(dir,400).length<=398,"Directory scan budget; inspect stale staging before retry");
    atomic(join(dir,slot(r.sequence)),raw,dir,true);return sha256(raw);
  });
}
export function atomic(destination,raw,parent,idempotent=false){const stage=mkdtempSync(join(parent,".stage-"));try{const p=join(stage,"record");writeFileSync(p,raw,{flag:"wx",flush:true,mode:0o600});try{linkSync(p,destination);}catch(e){if(e.code!=="EEXIST"||!idempotent)throw e;need(readBytes(destination,REV_BYTES,Infinity,{noFollow:true}).equals(raw),"Conflicting immutable revision");}}finally{rmSync(stage,{recursive:true,force:true});}}
