"""Reconstruct selected checkpoint evidence using the existing pinned Graphify producer.
No automatic repository writes; the agent commits reviewed output bytes separately.
"""
import base64, hashlib, json, os, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INDEX = json.loads((ROOT / "inventory.json").read_text(encoding="utf-8"))
PROJECT = INDEX["repository"]
def require(ok, message):
    if not ok:
        raise RuntimeError(message)
def run(args, cwd=None):
    return subprocess.check_output([str(a) for a in args], cwd=cwd)
def sha(data):
    return hashlib.sha256(data).hexdigest()
def save(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
def emit(rel, data):
    # Only approved public checkpoint maps and synthetic fixture ZIPs are transferred.
    existing = ROOT / rel
    if existing.exists():
        require(existing.read_bytes() == data, str(rel) + ": committed bytes differ")
        return
    require(not INDEX.get("materialized"), str(rel) + ": required committed recovery bytes missing")
    encoded = base64.b64encode(data).decode("ascii")
    chunks = [encoded[i:i+1800] for i in range(0, len(encoded), 1800)]
    for i, chunk in enumerate(chunks):
        print(f"CHECKPOINT_TRANSFER {rel.as_posix()} {i} {len(chunks)} {chunk}", flush=True)

def main():
    kit, reader, work = map(lambda x: Path(x).resolve(), sys.argv[1:4])
    require(run(["git","-C",reader,"rev-parse","HEAD"]).decode().strip()==INDEX["reconstruction_reader_sha"], "reader drift")
    require(run(["node",reader/"veraphifiy.mjs","--version"]).decode().strip()==INDEX["reconstruction_reader_version"], "reader version")
    work.mkdir(parents=True, exist_ok=False)
    source=work/"source"; source.mkdir()
    run(["git","init","-q",source])
    archive=work/"archive"
    os.environ["GRAPHIFY_QUERY_LOG_DISABLE"]="1"
    os.environ["PYTHONHASHSEED"]="0"
    for row in INDEX["records"]:
        version, commit = row["version"], row["source"]
        run(["git","-C",source,"fetch","-q","--no-tags","--depth=1","https://github.com/"+PROJECT+".git",commit])
        require(run(["git","-C",source,"rev-parse","FETCH_HEAD"]).decode().strip()==commit,version+": source drift")
        paths=sorted(set(row["source_files"]))
        manifest={"repository":PROJECT,"source_commit":commit,"title":version+" "+row["title"],"source_files":paths,"features":row["features"]}
        total=0
        for path in paths:
            raw=run(["git","-C",source,"show",commit+":"+path])
            raw.decode("utf-8"); total+=len(raw)
        require(total < 8*1024*1024, "source budget")
        for feature in row["features"]:
            for rel in ("implemented_in","tested_by","documented_in","changed_in"):
                for anchor in feature.get(rel,[]):
                    require(anchor["path"] in paths,"anchor path")
                    raw=run(["git","-C",source,"show",commit+":"+anchor["path"]]).decode("utf-8")
                    require(sum(line.strip()==anchor["anchor"] for line in raw.splitlines())==1,version+": ambiguous anchor "+anchor["anchor"])
        evidence=work/version; evidence.mkdir()
        save(evidence/"manifest.json",manifest)
        run([sys.executable,kit/"evidence_map.py",evidence/"manifest.json",evidence],cwd=source)
        run([sys.executable,kit/"evidence_map.py",evidence/"manifest.json",evidence,"--check"],cwd=source)
        prior={p.name:sha(p.read_bytes()) for p in archive.glob("*.json")}
        args=["--archive",archive,"--project",PROJECT,"--version",version,"--source",commit]
        def cli(command, more=()):
            return json.loads(run(["node",reader/"veraphifiy.mjs",command,*args,*more]))
        imported=cli("import",["--checkout",source,"--evidence",evidence])
        digest=imported["archive_sha256"]
        verified=cli("verify",["--archive-sha256",digest])
        require(verified["format"]==2 and verified["verification"]=="source_and_archive_pinned", "exact pin verification")
        pin={k:verified[k] for k in ("source","format","archive_sha256","graph_sha256","receipt_sha256")}
        require(sha((evidence/"graph.json").read_bytes())==pin["graph_sha256"],"graph pin")
        require(sha((evidence/"receipt.json").read_bytes())==pin["receipt_sha256"],"receipt pin")
        require(all(sha((archive/n).read_bytes())==d for n,d in prior.items()),"prior archive mutation")
        pin["reader_sha"]=INDEX["reconstruction_reader_sha"]
        pin["producer_sha"]=INDEX["producer_sha"]
        pin["reconstructed"]=True
        save(evidence/"pin.json",pin)
        for name in ("manifest.json","graph.json","receipt.json","pin.json"):
            emit(Path("graphs")/version/name,(evidence/name).read_bytes())
        artifact=row.get("artifact")
        if artifact:
            rel=Path("verification")/(version+".zip")
            stored=ROOT/rel
            local=work/(version+".zip")
            if stored.exists():
                raw=stored.read_bytes()
            else:
                with local.open("wb") as stream:
                    subprocess.run(["gh","api",f"repos/{PROJECT}/actions/artifacts/{artifact['id']}/zip"],stdout=stream,check=True)
                raw=local.read_bytes()
            require(sha(raw)==artifact["sha256"],"original artifact ZIP digest mismatch")
            local.write_bytes(raw)
            with zipfile.ZipFile(local) as z:
                require(z.testzip() is None,"artifact CRC")
                context=json.loads(z.read("evidence-context.json"))
                require(context["product_sha"]==commit and context["checkout_sha"]==artifact["adapter_sha"] and context["github_run_id"]==str(row["run_id"]) and context["github_run_attempt"]==str(row["attempt"]), "artifact context mismatch")
                receipt=json.loads(z.read("receipt.json"))
                require(receipt["repository"]=="example/graphify-fixture","fixture boundary")
                require(sha(z.read("graph.json"))==receipt["graph_sha256"],"fixture graph mismatch")
                for p,d in receipt["source_sha256"].items():
                    require(sha(z.read("source-blobs/"+p))==d,"fixture source mismatch")
            emit(rel,raw)
        print("CHECKPOINT VERIFIED",version,commit,digest,flush=True)
    print("CHECKPOINT RECOVERY PASS",len(INDEX["records"]),flush=True)

def replay():
    """Independent reconstruction from committed graph/receipt and exact Git source; no producer or artifact download."""
    reader, work = map(lambda x: Path(x).resolve(), sys.argv[2:4])
    require(INDEX.get("materialized"), "checkpoint evidence not materialized")
    require(run(["git","-C",reader,"rev-parse","HEAD"]).decode().strip()==INDEX["reconstruction_reader_sha"],"reader drift")
    require(run(["node",reader/"veraphifiy.mjs","--version"]).decode().strip()==INDEX["reconstruction_reader_version"],"reader version")
    work.mkdir(parents=True,exist_ok=False)
    source=work/"source"; source.mkdir()
    run(["git","init","-q",source])
    archive=work/"archive"
    proof=json.loads((ROOT/"recovery-receipt.json").read_text(encoding="utf-8"))
    expected={str(Path("graphs")/row["version"]/name).replace("\\","/") for row in INDEX["records"] for name in ("manifest.json","graph.json","receipt.json","pin.json")}
    expected.update("verification/"+row["version"]+".zip" for row in INDEX["records"] if row.get("artifact"))
    require({f["path"] for f in proof["files"]}==expected and len(proof["files"])==len(expected),"receipt file coverage")
    for f in proof["files"]:
        data=(ROOT/f["path"]).read_bytes()
        require(len(data)==f["bytes"] and sha(data)==f["sha256"],"retained file digest: "+f["path"])
    for row in INDEX["records"]:
        version,commit=row["version"],row["source"]
        evidence=ROOT/"graphs"/version
        manifest=json.loads((evidence/"manifest.json").read_text(encoding="utf-8"))
        pin=json.loads((evidence/"pin.json").read_text(encoding="utf-8"))
        require(manifest["source_commit"]==pin["source"]==commit and manifest["repository"]==PROJECT,"source identity")
        require(pin["reader_sha"]==INDEX["reconstruction_reader_sha"] and pin["producer_sha"]==INDEX["producer_sha"] and pin["reconstructed"] is True,"reconstruction provenance")
        require(sha((evidence/"graph.json").read_bytes())==pin["graph_sha256"] and sha((evidence/"receipt.json").read_bytes())==pin["receipt_sha256"],"graph and receipt pins")
        run(["git","-C",source,"fetch","-q","--no-tags","--depth=1","https://github.com/"+PROJECT+".git",commit])
        require(run(["git","-C",source,"rev-parse","FETCH_HEAD"]).decode().strip()==commit,"pinned source")
        before={p.name:sha(p.read_bytes()) for p in archive.glob("*.json")}
        args=["--archive",archive,"--project",PROJECT,"--version",version,"--source",commit]
        def cli(command,more=()):
            return json.loads(run(["node",reader/"veraphifiy.mjs",command,*args,*more]))
        created=cli("import",["--checkout",source,"--evidence",evidence])
        verified=cli("verify",["--archive-sha256",pin["archive_sha256"]])
        require(verified["verification"]=="source_and_archive_pinned" and all(created[k]==verified[k]==pin[k] for k in ("source","format","graph_sha256","receipt_sha256","archive_sha256")),"independent replay pin")
        require(all(sha((archive/name).read_bytes())==digest for name,digest in before.items()),"prior archive mutation")
        print("INDEPENDENT CHECKPOINT REPLAY PASS",version,commit,pin["archive_sha256"],flush=True)
    require(len(list(archive.glob("*.json")))==len(INDEX["records"]),"archive count")
    print("INDEPENDENT RECOVERY REPLAY PASS",len(INDEX["records"]),flush=True)

if __name__=="__main__":
    if len(sys.argv)>1 and sys.argv[1]=="--replay":
        replay()
    else:
        main()
