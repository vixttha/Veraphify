import { COMMIT,DIGEST,requireIdentity,loadVersion } from "./archive.mjs";
import { loadSnapshot,strictOptions } from "./snapshots.mjs";
import { mapSourceLines,matchedLocation,parseEvidenceObject,sha256 } from "./inspect-evidence.mjs";
import { coordinates,pageOptions } from "./navigation.mjs";
const kinds=["implemented_in","tested_by","documented_in","changed_in"], MAX=100000;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function require(ok,msg){if(!ok)throw Error(msg);}
function side(o,prefix){
  const kind=o[prefix+"-kind"],version=o[prefix+"-version"],source=o[prefix+"-source"],digest=o[prefix+"-sha256"];
  require(["version","snapshot"].includes(kind)&&typeof source==="string"&&COMMIT.test(source)&&typeof digest==="string"&&DIGEST.test(digest),"Comparison requires two exact kind/version/source/digest selectors");
  requireIdentity(o.project,version);
  const s={archive:o.archive,project:o.project,version,source};
  const v=kind==="version"?loadVersion({...s,"archive-sha256":digest}):loadSnapshot({...s,"snapshot-sha256":digest});
  const receipt=parseEvidenceObject(Buffer.from(v.entry.receipt,"base64"),"receipt");
  return {...v,kind,template:receipt.template_version,scope:receipt.scope};
}
function inventory(v){
  const features=new Map(),files=new Map(),edges=new Map(),requests=new Map(),locations=[];
  const modes=new Map(v.summary.source_modes??[]);
  for(const [id,n] of v.evidence.nodes)if(id.startsWith("feature:"))features.set(id,{feature:id,label:n.label});
  for(const [path,bytes] of v.sourceBlobs)files.set(path,{path,sha256:sha256(bytes),mode:modes.get(path)??null});
  for(const edge of v.evidence.links){
    if(!kinds.includes(edge.relation))continue;
    const node=v.evidence.nodes.get(edge.target),loc=matchedLocation(edge,node);
    require(loc&&files.has(loc.path),"Invalid comparison relationship location");
    require(node.file_type===undefined||node.file_type===null||typeof node.file_type==="string","Invalid comparison relationship file type");
    if(!requests.has(loc.path))requests.set(loc.path,new Set());
    requests.get(loc.path).add(loc.line);locations.push({edge,node,loc});
  }
  require(features.size+files.size+locations.length<=MAX,"Comparison inventory exceeds row budget");
  const physical=new Map([...requests].map(([p,lines])=>[p,mapSourceLines(v.sourceBlobs.get(p),p,lines)]));
  for(const {edge,node,loc} of locations){
    const line=physical.get(loc.path).get(loc.line),key=JSON.stringify([edge.source,edge.relation,loc.path,line]);
    require(!edges.has(key),"Ambiguous normalized relationship identity");
    edges.set(key,{feature:edge.source,relation:edge.relation,path:loc.path,line,producer_line:loc.line,target:edge.target,source_sha256:files.get(loc.path).sha256,confidence:edge.confidence,confidence_score:edge.confidence_score,weight:edge.weight,label:node.label,file_type:node.file_type??null});
  }
  return {feature:features,file:files,relationship:edges};
}
export function compareCommand(args){
  const o=strictOptions(args,["archive","project","left-kind","left-version","left-source","left-sha256","right-kind","right-version","right-source","right-sha256","limit","offset"]);
  const page=pageOptions(o.limit,o.offset),left=side(o,"left"),right=side(o,"right");
  require(left.scope===right.scope&&left.template===right.template&&left.summary.producer===right.summary.producer,"Incompatible evidence scope or producer/template");
  const a=inventory(left),b=inventory(right),rows=[],counts={};
  for(const category of ["feature","file","relationship"]){
    counts[category]={added:0,removed:0,changed:0};
    for(const id of new Set([...a[category].keys(),...b[category].keys()])){
      const before=a[category].get(id)??null,after=b[category].get(id)??null;
      let fields=[];
      if(before&&after)fields=Object.keys(before).filter(k=>!(category==="file"&&k==="mode"&&(before.mode===null||after.mode===null))&&before[k]!==after[k]);
      const change=!before?"added":!after?"removed":fields.length?"changed":null;
      if(change){require(rows.length<MAX,"Comparison exceeds change row budget");counts[category][change]++;rows.push({category,identity:id,change,fields,before,after});}
    }
  }
  rows.sort((a,b)=>{const x=a.before??a.after,y=b.before??b.after;return cmp(a.category,b.category)||cmp(x.feature??"",y.feature??"")||cmp(x.relation??"",y.relation??"")||cmp(x.path??"",y.path??"")||(x.line??0)-(y.line??0)||cmp(a.identity,b.identity);});
  const selected=rows.slice(page.offset,page.offset+page.limit);
  return {comparison_schema:1,left:{kind:left.kind,...left.result},right:{kind:right.kind,...right.result},scope:"selected_feature_evidence_not_repository_diff",citation_coordinates:coordinates,content_trust:"untrusted_archive_data",evidence_kind:"extracted_relationships_not_test_results",counts,changes:selected,pagination:{total:rows.length,...page,next_offset:page.offset+selected.length<rows.length?page.offset+selected.length:null}};
}
