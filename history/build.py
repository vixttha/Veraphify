"""Build deterministic historical Graphify maps and import via the pinned v0.0.9 runtime."""
import hashlib, json, os, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
H = ROOT / "history"
INDEX = json.loads((H / "inventory.json").read_text(encoding="utf-8"))
PROJECT = INDEX["repository"]

def run(args, cwd=None):
    return subprocess.check_output([str(x) for x in args], cwd=cwd)

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def load(p):
    return json.loads(p.read_text(encoding="utf-8"))

def save(p, data):
    p.write_bytes((json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))

def require(ok, msg):
    if not ok:
        raise RuntimeError(msg)

def records(batch):
    return INDEX["records"][batch*9:(batch+1)*9]

def cli(action, options, reject=None):
    p = subprocess.run(["node", str(ROOT/"veraphifiy.mjs"), action, *options],
                       capture_output=True, text=True, encoding="utf-8", timeout=60)
    if reject:
        require(p.returncode != 0 and reject in p.stderr, "negative control: "+p.stderr)
        return
    require(p.returncode == 0, p.stderr)
    return json.loads(p.stdout)

def build(batch, kit, out, source):
    out.mkdir(parents=True, exist_ok=False)
    archive = out/"archive"
    source.mkdir(parents=True, exist_ok=False)
    run(["git","init","-q",source])
    os.environ["GRAPHIFY_QUERY_LOG_DISABLE"]="1"
    os.environ["PYTHONHASHSEED"]="0"
    for row in records(batch):
        v, sha = row["version"], row["source"]
        run(["git","-C",source,"fetch","-q","--no-tags","--depth=1","https://github.com/"+PROJECT+".git",sha])
        require(run(["git","-C",source,"rev-parse","FETCH_HEAD"]).decode().strip()==sha, v+": source drift")
        tree = run(["git","-C",source,"ls-tree","-r","-z","-l",sha]).decode("utf-8")
        available = {}
        for item in tree.split("\0"):
            if not item: continue
            meta,path=item.split("\t",1)
            mode,kind,blob,size=meta.split()
            if kind=="blob" and mode in ("100644","100755") and 0<int(size)<=1000000:
                available[path]=int(size)
        cache={}
        def lines(path):
            if path not in available: return []
            if path not in cache:
                try: cache[path]=run(["git","-C",source,"show",sha+":"+path]).decode("utf-8").splitlines()
                except UnicodeDecodeError: cache[path]=[]
            return cache[path]
        def anchor(path, needle):
            data=lines(path)
            choices=[x.strip() for x in data if needle.casefold() in x.casefold() and 0<len(x.strip())<=500 and x.strip().isprintable() and data.count(x)==1]
            choices=[x for x in choices if sum(y.strip()==x for y in data)==1]
            return {"path":path,"anchor":choices[0]} if choices else None
        paths=sorted({p for p in row["focus_paths"]+row["issue_paths"] if lines(p)})
        require(any(p in paths for p in row["focus_paths"]),v+": no focus file at pinned source")
        features=[]
        test_paths=[p for p in available if re.search(r"(^|/)(test_[^/]+\.py|[^/]+\.test\.(?:mjs|ts)|[^/]+\.tests\.ps1|[^/]+_test\.go)$",p)]
        def unique_line(path, predicate):
            data=lines(path)
            matches=[x.strip() for x in data if predicate(x.strip()) and 0<len(x.strip())<=500 and x.strip().isprintable()]
            if len(matches)!=1 or sum(x.strip()==matches[0] for x in data)!=1: return None
            return {"path":path,"anchor":matches[0]}
        def case_doc(case):
            return unique_line("test-vault/cases.md",lambda x:x.startswith("| "+case+" |"))
        def case_test(case):
            prefix=case.replace("-","_")
            matches=[]
            for path in sorted(test_paths):
                ref=unique_line(path,lambda x: (
                    x.startswith("def test_"+prefix+"_") or
                    x.startswith('test("'+case+" ") or
                    x.startswith("test('"+case+" ") or
                    x.startswith("Test-Case '"+case+" ") or
                    x.startswith('Test-Case "'+case+" ")
                ))
                if ref: matches.append(ref)
            return matches[0] if len(matches)==1 else None
        def make_feature(identity,label,cases,spec):
            docs,tests=[],[]
            for case in cases:
                doc,test=case_doc(case),case_test(case)
                if doc and test:
                    docs.append(doc)
                    tests.append(test)
            if not docs: return
            feature={"id":identity,"label":label[:120],"documented_in":docs,"tested_by":tests}
            implementation=unique_line(spec[0],lambda x:x.startswith(spec[1])) if spec else None
            if implementation:
                feature["changed_in"]=[implementation]
                feature["implemented_in"]=[implementation]
            else:
                feature["changed_in"]=tests
            features.append(feature)
        if v=="v0.0.9":
            make_feature("checkpoint","Version archive import and selected Git checkout",["GHQ-PY-100","GHQ-PY-105","GHQ-PY-106"],["veraphifiy.mjs","function importVersion("])
            make_feature("verify-archive","Verify exact archived version and source integrity",["GHQ-PY-100","GHQ-PY-109"],["veraphifiy.mjs","function verifyEntry("])
            make_feature("lookup-feature","Resolve implementation citations for selected version",["GHQ-PY-100","GHQ-PY-109"],["veraphifiy.mjs","function readVersion("])
            # Include all ordinary readable source files in the mechanical product snapshot.
            paths.extend(p for p in available if lines(p))
        elif row["cases"]:
            make_feature("checkpoint",row["title"],row["cases"],row["implementation_anchor"])
        for feature in features:
            for relation in ("documented_in","changed_in","tested_by","implemented_in"):
                paths.extend(ref["path"] for ref in feature.get(relation,[]))
        if row["cases"] and lines("test-vault/cases.md"):
            paths.append("test-vault/cases.md")
        # A named test definition is evidence of coverage intent, not a test execution.
        paths=sorted(set(paths))
        require(len(paths)<=64 and sum(available[p] for p in paths)<8*1024*1024,v+": source budget")
        evidence=out/v
        evidence.mkdir()
        manifest={"repository":PROJECT,"source_commit":sha,"title":v+" "+row["title"][:90],"source_files":paths,"features":features}
        save(evidence/"manifest.json",manifest)
        subprocess.run([sys.executable,str(kit/"evidence_map.py"),str(evidence/"manifest.json"),str(evidence)],cwd=source,check=True)
        subprocess.run([sys.executable,str(kit/"evidence_map.py"),str(evidence/"manifest.json"),str(evidence),"--check"],cwd=source,check=True)
        previous={p.name:digest(p) for p in archive.glob("*.json")}
        base=["--archive",str(archive),"--project",PROJECT,"--version",v,"--source",sha]
        imported=cli("import",base+["--checkout",str(source),"--evidence",str(evidence)])
        pin={k:imported[k] for k in ("source","archive_sha256","graph_sha256","receipt_sha256")}
        lookups={}
        for feature in features:
            if "implemented_in" not in feature: continue
            expected=[]
            for ref in feature["implemented_in"]:
                raw=run(["git","-C",source,"show",sha+":"+ref["path"]]).decode("utf-8")
                physical=[n for n,line in enumerate(raw.split("\n"),1) if line.strip()==ref["anchor"]]
                require(len(physical)==1,v+": physical line is ambiguous")
                expected.append({"path":ref["path"],"line":physical[0]})
            lookups["feature:"+feature["id"]]=expected
        pin["lookup_citations"]=lookups
        save(evidence/"pin.json",pin)
        require(all(digest(archive/name)==d for name,d in previous.items()),"prior archive mutation")
        print("BUILT "+v+" "+sha,flush=True)
    replay(batch,out,collect=True)

def replay(batch,out,collect=False):
    archive=out/"archive"
    before={p.name:digest(p) for p in archive.glob("*.json")}
    require(len(before)==len(records(batch)),"archive count")
    for row in records(batch):
        v=row["version"]
        folder=out/v
        pin=load(folder/"pin.json")
        manifest=load(folder/"manifest.json")
        require(pin["source"]==row["source"]==manifest["source_commit"],v+": source pin")
        require(all(digest(folder/(k+".json"))==pin[k+"_sha256"] for k in ("graph","receipt")),v+": graph/receipt hash")
        base=["--archive",str(archive),"--project",PROJECT,"--version",v]
        opts=base+["--source",row["source"],"--archive-sha256",pin["archive_sha256"]]
        check=cli("verify",opts)
        require(all(check[k]==pin[k] for k in ("source","archive_sha256","graph_sha256","receipt_sha256")),v+": replay pin")
        for feature,expected in pin["lookup_citations"].items():
            result=cli("lookup",opts+["--feature",feature])
            require(result["citations"]==expected and result["source"]==row["source"],v+": exact feature lookup")
        cli("verify",base+["--source",row["source"],"--archive-sha256","0"*64],reject="Archive SHA-256 mismatch")
        cli("verify",base+["--source","0"*40,"--archive-sha256",pin["archive_sha256"]],reject="Archive source commit mismatch")
        if collect:
            print("ARCHIVE_PIN "+json.dumps({"version":v,**pin}),flush=True)
            for name in ("graph","receipt","manifest","pin"):
                data=(folder/(name+".json")).read_bytes().decode("utf-8")
                for offset in range(0,len(data),1000):
                    print("MAP_CHUNK "+json.dumps({"version":v,"name":name,"offset":offset,"text":data[offset:offset+1000]},ensure_ascii=True),flush=True)
        else:
            # Strict mode becomes mandatory after generated files are retained.
            checked=H/"graphs"/v
            if checked.exists():
                for name in ("graph","receipt","manifest","pin"):
                    require((checked/(name+".json")).read_bytes()==(folder/(name+".json")).read_bytes(),v+": committed bytes differ")
    require(before=={p.name:digest(p) for p in archive.glob("*.json")},"archive changed")
    print("REPLAY PASS",batch,len(records(batch)),flush=True)

if __name__=="__main__":
    mode,batch,out=sys.argv[1:4]
    if mode=="build": build(int(batch),Path(sys.argv[4]).resolve(),Path(out).resolve(),Path(sys.argv[5]).resolve())
    elif mode=="replay": replay(int(batch),Path(out).resolve())
    else: raise SystemExit("unknown mode")
