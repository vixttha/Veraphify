"""Real pinned producer and controlled failing/passing regression, no external adopter writes."""
import hashlib,json,os,subprocess,sys,tempfile,shutil
from pathlib import Path
CLI=Path(__file__).resolve().parents[1]/"veraphifiy.mjs"
PROJECT="example/rdl-fixture"
PRODUCER="6af3c2025be3f51e02dca4e4502088c526aae6d1"
def git(cwd,*a):return subprocess.check_output(["git","-C",str(cwd),*a])
def save(p,x):p.write_text(json.dumps(x,sort_keys=True,indent=2)+"\n",encoding="utf-8")
def main(kit,out):
    assert git(kit,"rev-parse","HEAD").decode().strip()==PRODUCER
    out.mkdir(parents=True,exist_ok=False)
    archive=out/"archive";pins=[]
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp);project=root/"project";project.mkdir();git(project,"init","-q");git(project,"config","user.name","Fixture");git(project,"config","user.email","fixture@example.invalid");git(project,"config","core.autocrlf","false");(project/"src").mkdir()
        test=b"from src.feature import export\nactual=export()\nprint(actual)\nassert actual == 2\n"
        (project/"test_feature.py").write_bytes(test)
        (project/"notes.md").write_bytes(b"# Export\nExpected result is 2.\n")
        for i in (1,2):
            (project/"src/feature.py").write_bytes(f"def export():\n    return {i}\n".encode())
            git(project,"add",".");git(project,"-c","commit.gpgsign=false","commit","-qm",str(i))
            source=git(project,"rev-parse","HEAD").decode().strip();version=f"v1.{i-1}.0"
            actual=subprocess.run([sys.executable,"-B","test_feature.py"],cwd=project,capture_output=True,text=True)
            assert actual.stdout.strip()==str(i) and actual.returncode==(1 if i==1 else 0)
            if i==1:assert "AssertionError" in actual.stderr
            manifest=root/f"manifest-{i}.json";evidence=root/f"evidence-{i}"
            save(manifest,{"repository":PROJECT,"source_commit":source,"title":"Controlled RDL fixture","source_files":["src/feature.py"],"features":[{"id":"export","label":"Export result","implemented_in":[{"path":"src/feature.py","anchor":f"return {i}"}],"tested_by":[{"path":"test_feature.py","anchor":"assert actual == 2"}],"documented_in":[{"path":"notes.md","anchor":"# Export"}],"changed_in":[{"path":"notes.md","anchor":"Expected result is 2."}]}]})
            subprocess.run([sys.executable,str(kit/"versions/v0.0.8/evidence_map.py"),str(manifest),str(evidence)],cwd=project,env={**os.environ,"GRAPHIFY_QUERY_LOG_DISABLE":"1","PYTHONHASHSEED":"0"},check=True)
            v=json.loads(subprocess.check_output(["node",str(CLI),"import","--archive",str(archive),"--project",PROJECT,"--version",version,"--source",source,"--checkout",str(project),"--evidence",str(evidence)]))
            key=hashlib.sha256(json.dumps([PROJECT,version],separators=(",",":")).encode()).hexdigest()+".json";raw=(archive/key).read_bytes();assert hashlib.sha256(raw).hexdigest()==v["archive_sha256"]
            pins.append({"version":version,"source":source,"path":"archive/"+key,"entry_sha256":v["archive_sha256"],"expected":"2","actual":actual.stdout.strip(),"exit":actual.returncode,"test_sha256":hashlib.sha256(test).hexdigest()})
        save(out/"fixture.json",{"project":PROJECT,"pins":pins,"producer":PRODUCER,"run":os.environ["GITHUB_RUN_ID"],"attempt":os.environ["GITHUB_RUN_ATTEMPT"],"product":os.environ["GITHUB_SHA"]})
        subprocess.run(["node",str(CLI.parent/"tests/build-discovery-records.mjs"),str(out)],check=True)
        git(out,"init","-q");git(out,"config","core.autocrlf","false");git(out,"add",".");git(out,"-c","user.name=Fixture","-c","user.email=fixture@example.invalid","-c","commit.gpgsign=false","commit","-qm","Retain exact fixture")
        for p in out.rglob("*"):
            if p.is_file() and ".git" not in p.parts:assert git(out,"show","HEAD:"+p.relative_to(out).as_posix())==p.read_bytes()
        shutil.rmtree(out/".git")
        with open(os.environ["GITHUB_OUTPUT"],"a") as h:h.write("pins-sha256="+hashlib.sha256((out/"handoff.json").read_bytes()).hexdigest()+"\n")
        print("RDL REAL FAIL PASS AND GIT READBACK",json.dumps(pins),flush=True)
if __name__=="__main__":main(Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve())
