"""Read-only, exact historical Veraphify self-map examples. No external adopter changes."""
import hashlib,json,os,subprocess,sys,tempfile
from pathlib import Path
CLI=Path(__file__).resolve().parents[1]/"veraphifiy.mjs"
REPO="https://github.com/vixttha/Veraphify.git"
HISTORY="24e1009801aaeb42c680f33370d45f863cf17451"
EXPECTED=[("v0.0.9.4","b7f5c0d74fdf238a3c6d3cc4a2dcce51e568e9ad","e9e7ae3e7b567285890f8e8ff7f768db8f61243b40e23cf2b484f37293aeb365"),("v0.0.9.5","befb043e8b0859e76b6eeae20b1178c1900f6d6e","7f29d396c31fd160d35602ca477ce3b018943f195524964a7966314b8a2a541a")]
def git(cwd,*a):return subprocess.check_output(["git","-C",str(cwd),*a])
def fetch(d,sha):
    d.mkdir();git(d,"init","-q");git(d,"fetch","-q","--no-tags","--depth=1",REPO,sha)
    assert git(d,"rev-parse","FETCH_HEAD").decode().strip()==sha
def main(out):
    out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory() as t:
        tmp=Path(t);hist=tmp/"history";fetch(hist,HISTORY);pins=[]
        for i,(v,s,digest) in enumerate(EXPECTED):
            src=tmp/f"src{i}";fetch(src,s);evidence=tmp/f"evidence{i}";evidence.mkdir()
            for name in ("graph.json","receipt.json","pin.json"):
                (evidence/name).write_bytes(git(hist,"show",HISTORY+f":history/checkpoints/graphs/{v}/{name}"))
            pin=json.loads((evidence/"pin.json").read_bytes());assert pin["source"]==s and pin["archive_sha256"]==digest
            result=json.loads(subprocess.check_output(["node",str(CLI),"import","--archive",str(out/"archive"),"--project","vixttha/Veraphify","--version",v,"--source",s,"--checkout",str(src),"--evidence",str(evidence)]))
            assert result["archive_sha256"]==digest
            key=hashlib.sha256(json.dumps(["vixttha/veraphify",v],separators=(",",":")).encode()).hexdigest()+".json"
            pins.append({"version":v,"source":s,"path":"archive/"+key,"entry_sha256":digest})
        (out/"product-fixture.json").write_text(json.dumps({"project":"vixttha/veraphify","pins":pins,"history":HISTORY,"run":os.environ["GITHUB_RUN_ID"],"attempt":os.environ["GITHUB_RUN_ATTEMPT"],"product":os.environ["GITHUB_SHA"]},indent=2)+"\n")
        subprocess.run(["node",str(CLI.parent/"tests/build-product-discoveries.mjs"),str(out)],check=True)
        git(out,"init","-q");git(out,"config","core.autocrlf","false");git(out,"add",".");git(out,"-c","user.name=Fixture","-c","user.email=fixture@example.invalid","-c","commit.gpgsign=false","commit","-qm","Retain exact read-only product examples")
        for p in out.rglob("*"):
            if p.is_file() and ".git" not in p.parts:assert git(out,"show","HEAD:"+p.relative_to(out).as_posix())==p.read_bytes()
        import shutil
        shutil.rmtree(out/".git")
        with open(os.environ["GITHUB_OUTPUT"],"a") as h:h.write("product-pins-sha256="+hashlib.sha256((out/"product-handoff.json").read_bytes()).hexdigest()+"\n")
        print("RDL PINNED SELF MAP DISCOVERIES AND GIT READBACK PASS",flush=True)
if __name__=="__main__":main(Path(sys.argv[1]).resolve())
