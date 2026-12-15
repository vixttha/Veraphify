"""Bounded .9.5 retention supplement; preserve previous inventories and bytes."""
import base64,hashlib,io,json,os,subprocess,sys,tempfile,time,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent
IDX=json.loads((ROOT/"v0.0.9.5-evidence.json").read_text(encoding="utf-8"))
REPO=IDX["repository"]; SOURCE=IDX["source"]; VERSION=IDX["version"]
def need(ok,msg):
    if not ok:raise RuntimeError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def api(p):return subprocess.check_output(["gh","api","repos/"+REPO+"/"+p],timeout=60)
def save(p,obj):p.write_bytes((json.dumps(obj,ensure_ascii=False,indent=2)+"\n").encode())
def run(args,cwd=None):return subprocess.check_output([str(x) for x in args],cwd=cwd,timeout=180)
def emit(path,b):
    need(len(b)<=1024*1024,"transfer budget")
    enc=base64.b64encode(b).decode();chunks=[enc[i:i+1800] for i in range(0,len(enc),1800)]
    for i,c in enumerate(chunks):print("V95_TRANSFER",path,i,len(chunks),c,flush=True)
def verify_zip(raw,row,kind,pin):
    need(len(raw)==pin["bytes"] and sha(raw)==pin["sha256"] and len(raw)<=1024*1024,"artifact digest")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        names=z.namelist();need(len(names)==len(set(names)) and len(names)<=100 and sum(i.file_size for i in z.infolist())<=16*1024*1024 and z.testzip() is None,"ZIP integrity")
        if kind=="vault":
            c=json.loads(z.read("evidence-context.json"));receipt=json.loads(z.read("receipt.json"))
            need(all(c[k]==v for k,v in {"product_sha":SOURCE,"github_workflow_sha":SOURCE,"github_run_id":str(row["id"]),"github_run_attempt":str(row["attempt"]),"github_ref":"refs/heads/"+row["branch"],"github_event_name":"push","checkout_sha":IDX["adapter_sha"]}.items()),"Vault context")
            need(receipt["repository"]=="example/graphify-fixture" and sha(z.read("graph.json"))==receipt["graph_sha256"],"Vault graph")
            for p,d in receipt["source_sha256"].items():need(sha(z.read("source-blobs/"+p))==d,"Vault source")
            need(sha(z.read("case-plan.json"))=="11d5f1945176a76a2d71abe93d4c6d31181d8cefffb33fd471d95558498d62c7","frozen case plan")
            detail={"graph_sha256":receipt["graph_sha256"],"source_files":len(receipt["source_sha256"])}
        else:
            pbytes=z.read("pins.json");p=json.loads(pbytes)
            need(p["product_sha"]==SOURCE and p["run_id"]==str(row["id"]) and p["attempt"]==str(row["attempt"]) and len(p["pins"])==2,"snapshot context")
            need(p["producer"]["commit"]==IDX["producer_sha"],"producer pin")
            for s in p["pins"]:
                b=z.read(s["path"]);e=json.loads(b);a=e["evidence"];rec=json.loads(base64.b64decode(a["receipt"]));g=base64.b64decode(a["graph"])
                need(sha(b)==s["snapshot_sha256"] and e["source_tree"]==s["tree"] and a["source"]==s["source"] and e["status"]=="development_only" and a["project"]=="example/veraphify-snapshot-fixture","snapshot identity")
                need(e["capture"]["run_id"]==str(row["id"]) and e["capture"]["attempt"]==str(row["attempt"]) and e["capture"]["run_source"]==SOURCE and e["capture"]["workflow_sha"]==SOURCE,"capture context")
                need(sha(g)==rec["graph_sha256"] and sha(base64.b64decode(a["receipt"]))==a["receipt_sha256"],"snapshot graph/receipt")
                for path,data in a["blobs"]:need(sha(base64.b64decode(data))==rec["source_sha256"][path],"snapshot source")
            c=json.loads(z.read("comparison.json"))
            need(c["counts"]=={"feature":{"added":0,"removed":0,"changed":0},"file":{"added":0,"removed":0,"changed":2},"relationship":{"added":2,"removed":2,"changed":0}} and len(c["changes"])==6,"comparison counts")
            detail={"pins_sha256":sha(pbytes),"pins":p["pins"],"comparison_sha256":sha(z.read("comparison.json"))}
    return {**pin,"git_blob":blob(raw),"detail":detail}
def transfer():
    need(not IDX["materialized"],"transfer already complete")
    for row in IDX["runs"]:
        deadline=time.monotonic()+360
        while True:
            r=json.loads(api("actions/runs/"+str(row["id"])))
            need(r["head_sha"]==SOURCE and r["head_branch"]==row["branch"] and r["event"]=="push" and r["run_attempt"]==row["attempt"],"run identity")
            if r["status"]=="completed":need(r["conclusion"]=="success","run failed");break
            need(time.monotonic()<deadline,"run incomplete");time.sleep(5)
        j=json.loads(api("actions/runs/"+str(row["id"])+"/jobs?per_page=100"))["jobs"]
        need(len(j)==3 and all(x["conclusion"]=="success" for x in j),"run jobs")
        arts=json.loads(api("actions/runs/"+str(row["id"])+"/artifacts"))["artifacts"]
        need(len(arts)==2,"artifact inventory")
        for kind,prefix in (("vault","graphify-vault-handoff"),("snapshots","veraphify-snapshots")):
            name=f"{prefix}-{row['id']}-{row['attempt']}"
            a=next(x for x in arts if x["name"]==name);need(not a["expired"],"artifact expired")
            pin={"id":a["id"],"sha256":a["digest"].split(":",1)[1],"bytes":a["size_in_bytes"]}
            raw=api("actions/artifacts/"+str(pin["id"])+"/zip");result=verify_zip(raw,row,kind,pin)
            rel=f"verification/v0.0.9.5-{row['scope']}-{row['id']}-attempt-1-{kind}.zip"
            emit(rel,raw);print("V95_ARTIFACT",json.dumps({"path":rel,"run":row["id"],"kind":kind,**result},sort_keys=True),flush=True)
        print("V95_RUN",json.dumps({"id":row["id"],"jobs":[{"id":x["id"],"name":x["name"],"conclusion":x["conclusion"]} for x in j]}),flush=True)
def self_map(kit,reader,work):
    d=ROOT/"graphs"/VERSION; manifest=d/"manifest.json";m=json.loads(manifest.read_text(encoding="utf-8"))
    need(m["source_commit"]==SOURCE and m["repository"]==REPO,"self map source")
    source=work/"source";source.mkdir()
    run(["git","init","-q",source]);run(["git","-C",source,"fetch","-q","--no-tags","--depth=1","https://github.com/"+REPO+".git",SOURCE])
    need(run(["git","-C",source,"rev-parse","FETCH_HEAD"]).decode().strip()==SOURCE,"source pin")
    need(run(["git","-C",reader,"rev-parse","HEAD"]).decode().strip()==SOURCE,"reader pin")
    evidence=work/"evidence";evidence.mkdir()
    if IDX["materialized"]:
        import shutil
        for n in ("manifest.json","graph.json","receipt.json"):shutil.copyfile(d/n,evidence/n)
    else:
        import shutil
        shutil.copyfile(manifest,evidence/"manifest.json")
        os.environ.update(GRAPHIFY_QUERY_LOG_DISABLE="1",PYTHONHASHSEED="0")
        for feature in m["features"]:
            for rel in ("implemented_in","tested_by","documented_in","changed_in"):
                for a in feature[rel]:
                    raw=run(["git","-C",source,"show",SOURCE+":"+a["path"]]).decode()
                    need(sum(l.strip()==a["anchor"] for l in raw.splitlines())==1,"ambiguous anchor")
        run([sys.executable,kit/"evidence_map.py",evidence/"manifest.json",evidence],cwd=source)
        run([sys.executable,kit/"evidence_map.py",evidence/"manifest.json",evidence,"--check"],cwd=source)
    args=["--archive",work/"archive","--project",REPO,"--version",VERSION,"--source",SOURCE]
    def cli(cmd,more):return json.loads(run(["node",reader/"veraphifiy.mjs",cmd,*args,*more]))
    a=cli("import",["--checkout",source,"--evidence",evidence]);b=cli("verify",["--archive-sha256",a["archive_sha256"]])
    need(b["verification"]=="source_and_archive_pinned","self archive verification")
    pin={k:b[k] for k in ("source","format","archive_sha256","graph_sha256","receipt_sha256")};pin.update(reader_sha=SOURCE,producer_sha=IDX["producer_sha"],reconstructed=True)
    save(evidence/"pin.json",pin)
    if IDX["materialized"]:
        for n in ("graph.json","receipt.json","pin.json"):need((d/n).read_bytes()==(evidence/n).read_bytes(),"self map retained drift")
    else:
        for n in ("graph.json","receipt.json","pin.json"):emit("graphs/"+VERSION+"/"+n,(evidence/n).read_bytes())
    print("V95_SELF_MAP",json.dumps(pin,sort_keys=True),flush=True)
def offline(reader):
    need(IDX["materialized"] and len(IDX["artifacts"])==4,"retained inventory")
    for a in IDX["artifacts"]:
        row=next(x for x in IDX["runs"] if x["id"]==a["run"])
        raw=(ROOT/a["path"]).read_bytes();verified=verify_zip(raw,row,a["kind"],{k:a[k] for k in ("id","sha256","bytes")})
        need(all(a[k]==v for k,v in verified.items()),"retained evidence mismatch")
        if a["kind"]=="snapshots":
            with tempfile.TemporaryDirectory() as t:
                d=Path(t)
                with zipfile.ZipFile(io.BytesIO(raw)) as z:
                    for name in z.namelist():
                        if name.endswith("/"):continue
                        p=d/name;need(p.resolve().is_relative_to(d.resolve()),"unsafe ZIP member")
                        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(z.read(name))
                env={**os.environ,"GITHUB_RUN_ID":str(row["id"]),"GITHUB_RUN_ATTEMPT":str(row["attempt"]),"GITHUB_SHA":SOURCE,"GITHUB_WORKFLOW_SHA":SOURCE,"GITHUB_REPOSITORY":REPO}
                subprocess.run(["node",str(reader/"tests/replay-snapshot-handoff.mjs"),str(d),a["detail"]["pins_sha256"]],env=env,check=True)
    print("V95_OFFLINE_PASS",len(IDX["artifacts"]),flush=True)
if __name__=="__main__":
    mode=sys.argv[1];reader=Path(sys.argv[2]).resolve()
    with tempfile.TemporaryDirectory() as t:
        if mode=="transfer":transfer();self_map(Path(sys.argv[3]).resolve(),reader,Path(t))
        else:offline(reader);self_map(None,reader,Path(t))
