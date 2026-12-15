"""Public synthetic source, real pinned Graphify builder; no remote writes."""
import hashlib,json,os,subprocess,sys,tempfile
from pathlib import Path
CLI=Path(__file__).resolve().parents[1]/"veraphifiy.mjs"
PROJECT="example/veraphify-snapshot-fixture"
VERSION="v1.0.0"
PRODUCER={"repository":"vixttha/Blender-Agent-Refinement-Toolkit","commit":"6af3c2025be3f51e02dca4e4502088c526aae6d1","path":"versions/v0.0.8","version":"0.9.109"}
def git(cwd,*args):
    return subprocess.check_output(["git","-C",str(cwd),*args]).decode().strip()
def rawgit(cwd,*args):
    return subprocess.check_output(["git","-C",str(cwd),*args])
def save(p,v):p.write_text(json.dumps(v,sort_keys=True,indent=2)+"\n",encoding="utf-8")
def sha(b):return hashlib.sha256(b).hexdigest()
def cmd(archive,*args):
    return json.loads(subprocess.check_output(["node",str(CLI),*args,"--archive",str(archive),"--project",PROJECT]))
def compare(archive,pins):
    args=["compare"]
    for side,p in zip(("left","right"),pins):
        args.extend(["--"+side+"-kind","snapshot","--"+side+"-version",VERSION,"--"+side+"-source",p["source"],"--"+side+"-sha256",p["snapshot_sha256"]])
    return cmd(archive,*args)
def expect(result):
    assert result["counts"]=={"feature":{"added":0,"removed":0,"changed":0},"file":{"added":0,"removed":0,"changed":2},"relationship":{"added":2,"removed":2,"changed":0}},result
    rows=result["changes"]
    assert len(rows)==6 and result["pagination"]["total"]==6
    assert {(r["change"],(r["before"] or r["after"])["relation"],(r["before"] or r["after"])["line"]) for r in rows if r["category"]=="relationship"}=={("removed","implemented_in",3),("added","implemented_in",4),("removed","tested_by",2),("added","tested_by",3)}
    assert {r["before"]["path"] for r in rows if r["category"]=="file"}=={"src/feature.py","test_feature.py"}
    assert all(r["fields"]==["sha256"] for r in rows if r["category"]=="file")
def build(kit,out):
    assert git(kit,"rev-parse","HEAD")==PRODUCER["commit"]
    out.mkdir(parents=True,exist_ok=False);archive=out/"archive"
    with tempfile.TemporaryDirectory() as d:
        root=Path(d);project=root/"project";project.mkdir();git(project,"init","-q")
        git(project,"config","user.name","Fixture");git(project,"config","user.email","fixture@example.invalid");git(project,"config","core.autocrlf","false")
        (project/"src").mkdir();(project/"notes.md").write_bytes(b"# Export\nExports a status.\n")
        pins=[]
        for i,value in enumerate(("ready","updated")):
            (project/"src/feature.py").write_bytes(("# Export implementation\n"+("# Revised status\n" if i else "")+"def export():\n    return "+repr(value)+"\n").encode())
            (project/"test_feature.py").write_bytes(("from src.feature import export\n"+("# Revised status test\n" if i else "")+"def test_export():\n    assert export() == "+repr(value)+"\n").encode())
            git(project,"add",".");git(project,"-c","commit.gpgsign=false","commit","-qm",value)
            source=git(project,"rev-parse","HEAD");tree=git(project,"rev-parse",source+"^{tree}")
            manifest=root/f"manifest-{i}.json";evidence=root/f"evidence-{i}"
            save(manifest,{"repository":PROJECT,"source_commit":source,"title":"Snapshot fixture","source_files":["src/feature.py"],"features":[{"id":"export","label":"Export status","documented_in":[{"path":"notes.md","anchor":"# Export"}],"changed_in":[{"path":"notes.md","anchor":"Exports a status."}],"tested_by":[{"path":"test_feature.py","anchor":"def test_export():"}],"implemented_in":[{"path":"src/feature.py","anchor":"return "+repr(value)}]}]})
            env={**os.environ,"GRAPHIFY_QUERY_LOG_DISABLE":"1","PYTHONHASHSEED":"0"}
            subprocess.run([sys.executable,str(kit/PRODUCER["path"]/"evidence_map.py"),str(manifest),str(evidence)],cwd=project,env=env,check=True)
            meta=root/f"meta-{i}.json"
            save(meta,{"producer":PRODUCER,"capture":{"kind":"github_actions","repository":os.environ["GITHUB_REPOSITORY"],"run_id":os.environ["GITHUB_RUN_ID"],"attempt":os.environ["GITHUB_RUN_ATTEMPT"],"artifact_id":None,"workflow_sha":os.environ["GITHUB_WORKFLOW_SHA"],"run_source":os.environ["GITHUB_SHA"]},"association":None})
            result=cmd(archive,"snapshot","import","--version",VERSION,"--source",source,"--source-tree",tree,"--checkout",str(project),"--evidence",str(evidence),"--metadata",str(meta))
            assert result["source_tree"]==tree and result["verification"]=="checkout_validated"
            path=next(archive.rglob(source+".json"));data=path.read_bytes()
            assert sha(data)==result["snapshot_sha256"]
            e=json.loads(data)["evidence"]
            for p,b in e["blobs"]:
                import base64
                assert base64.b64decode(b)==rawgit(project,"show",source+":"+p)
            pins.append({"source":source,"tree":tree,"snapshot_sha256":sha(data),"path":path.relative_to(out).as_posix()})
        result=compare(archive,pins);expect(result)
        save(out/"pins.json",{"pins":pins,"producer":PRODUCER,"run_id":os.environ["GITHUB_RUN_ID"],"attempt":os.environ["GITHUB_RUN_ATTEMPT"],"product_sha":os.environ["GITHUB_SHA"]})
        save(out/"comparison.json",result)
        # Retain exact fixture and receipt blobs in an isolated Git commit and verify readback.
        git(out,"init","-q");git(out,"config","core.autocrlf","false");git(out,"add","archive","pins.json","comparison.json")
        git(out,"-c","user.name=Fixture","-c","user.email=fixture@example.invalid","-c","commit.gpgsign=false","commit","-qm","Retained snapshot fixture")
        for p in [x["path"] for x in pins]+["pins.json","comparison.json"]:
            assert rawgit(out,"show","HEAD:"+p)==(out/p).read_bytes()
        import shutil
        shutil.rmtree(out/".git")
        # The independently supplied pin is passed through the workflow output, not inferred by readers.
        with open(os.environ["GITHUB_OUTPUT"],"a") as h:h.write("pins-sha256="+sha((out/"pins.json").read_bytes())+"\n")
        print("REAL SNAPSHOT BUILD AND GIT READBACK PASS",json.dumps(pins),flush=True)
if __name__=="__main__":build(Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve())
