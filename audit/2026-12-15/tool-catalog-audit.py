"""Ordinary read-only catalog audit, not release or advanced qualification."""
import collections, json, os, subprocess, urllib.request, urllib.error
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
REPO="vixttha/Veraphify"
UPSTREAM="vixttha/Provenistem"
SOURCE="9b8d94d744e54ee43d64a59becfa90a0459b2dd0"
ORIGINAL="9e0308b01b1276869eeb3021b748da3677ff4ce5"
def api(repo, route):
    req=urllib.request.Request("https://api.github.com/repos/"+repo+"/"+route,headers={"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Accept":"application/vnd.github+json","User-Agent":"Veraphify-read-only-catalog-audit"})
    with urllib.request.urlopen(req,timeout=30) as res:return json.load(res)
def require(ok,msg):
    if not ok:raise RuntimeError(msg)
def tree(repo,commit):
    result=api(repo,"git/trees/"+commit+"?recursive=1")
    require(not result.get("truncated"),"tree coverage truncated")
    return {x["path"]:x for x in result["tree"]}
def git(*args):
    return subprocess.check_output(["git",*args],cwd=ROOT).decode().strip()
def read(p):return json.loads(p.read_text(encoding="utf-8"))
require(git("rev-parse","HEAD")==os.environ["GITHUB_SHA"],"checkout drift")
u=tree(UPSTREAM,SOURCE);old=tree(UPSTREAM,ORIGINAL)
pkg={k.removeprefix("packages/provenistem/"):v["sha"] for k,v in u.items() if k.startswith("packages/provenistem/") and v["type"]=="blob"}
require(len(pkg)==35 and all(old["packages/provenistem/"+k]["sha"]==v for k,v in pkg.items()),"upstream distribution changed")
require(all(git("rev-parse","HEAD:"+k)==v for k,v in pkg.items() if k not in ("ideas/INDEX.md","features/INDEX.md")),"installed distribution mismatch")
manifest=read(ROOT/"DISTRIBUTION-MANIFEST.json")
require(manifest["version"]=="v0.0.2.32","wrong version")
import hashlib
for item in manifest["files"]:
    p=item["path"]
    if p in ("ideas/INDEX.md","features/INDEX.md"):continue
    raw=(ROOT/p).read_bytes()
    require(len(raw)==item["size_bytes"] and hashlib.sha256(raw).hexdigest()==item["sha256"],"manifest byte mismatch "+p)
historical_ledger=read(ROOT/"audit/2026-12-15/recovery.json")
current_ledger=read(ROOT/"audit/2026-12-16/reconciliation.json")
original_ledger=read(ROOT/"audit/2026-12-09/reconciliation.json")
rows={};refs=collections.defaultdict(set)
for section,count in (("ideas",41),("features",44)):
    records=[read(p) for p in sorted((ROOT/section/"records").glob("*.json"))]
    require(len(records)==count,"record count")
    for row in records:
        require(row["id"] not in rows,"duplicate ID")
        rows[row["id"]]=row
        for e in row["evidence"]:
            key=(e["repository"],e["commit"],e["path"]) if section=="ideas" else (REPO,e["source_sha"],e["source_path"])
            refs[key].add(row["id"])
require(set(rows)=={x["id"] for x in historical_ledger["ideas"]+historical_ledger["features"]},"current ledger coverage")
require(set(rows)=={x["id"] for x in original_ledger["ideas"]+original_ledger["features"]},"original ledger coverage")
for group in ("ideas","features"):
    assigned=[x for p in original_ledger["pipeline"] for x in p[group]]
    require(len(assigned)==len(set(assigned)) and set(assigned)=={x["id"] for x in original_ledger[group]},"pipeline coverage")
cache={};outcomes=collections.Counter();exceptions=[]
for (repo,sha,path),ids in sorted(refs.items()):
    key=(repo,sha)
    if key not in cache:
        try:cache[key]=(tree(repo,sha),None)
        except Exception as exc:cache[key]=({},getattr(exc,"code",type(exc).__name__))
    paths,err=cache[key];status="unavailable" if err is not None else "resolved" if path in paths else "missing_path"
    outcomes[status]+=1
    if status!="resolved":exceptions.append({"repository":repo,"sha":sha,"path":path,"records":sorted(ids),"status":status,"error":err})
current_inventory=current_ledger["current_inventory"]
actual=[x for x in api(REPO,"issues?state=all&per_page=100") if "pull_request" not in x]
issue_snapshot={x["number"]:x for x in current_ledger["issues"]}
issue_actual={x["number"]:x for x in actual}
require(len(actual)==current_inventory["issue_count"] and set(issue_actual)==set(issue_snapshot) and all(issue_actual[n]["title"]==issue_snapshot[n]["title"] and issue_actual[n]["state"]==issue_snapshot[n]["state"] for n in issue_snapshot),"issue metadata drift")
prs=api(REPO,"pulls?state=all&per_page=100")
pr_snapshot={x["number"]:x for x in current_inventory["pull_requests"]}
pr_actual={x["number"]:x for x in prs}
require(len(prs)==current_inventory["pr_count"] and len(prs)==len(pr_snapshot) and sum(x["merged_at"] is not None for x in prs)==current_inventory["merged_prs"] and sum(x["state"]=="open" for x in prs)==current_inventory["open_prs"],"PR inventory drift")
for n,p in pr_snapshot.items():
    y=pr_actual.get(n)
    require(y is not None and ("merged" if y["merged_at"] else y["state"])==p["state"] and y["head"]["ref"]==p["head"] and y["head"]["sha"]==p["head_sha"] and y["base"]["ref"]==p["base"] and y["base"]["sha"]==p["base_sha"],"PR inventory mismatch "+str(n))
print("CATALOG_TOOL_AUDIT "+json.dumps({"version":manifest["version"],"installed_exact_distribution_files":33,"generated_indexes":2,"ideas":41,"features":44,"issues":current_inventory["issue_count"],"open_issues":current_inventory["open_issues"],"merged_prs":current_inventory["merged_prs"],"open_prs":current_inventory["open_prs"],"branches":current_inventory["branch_count"],"releases":current_inventory["release_count"],"distinct_source_paths":len(refs),"reference_outcomes":dict(outcomes),"exceptions":exceptions,"scope":"source existence and structural/current metadata only; not semantic authentication of historical claims"},sort_keys=True),flush=True)
