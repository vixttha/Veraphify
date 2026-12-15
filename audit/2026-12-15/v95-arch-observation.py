"""One-time owner-authorized adoption. No automatic lifecycle decisions or schedule."""
import base64, json, os, subprocess, sys, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
PIN=json.loads((Path(__file__).parent/"v95-arch-observation-request.json").read_text(encoding="utf-8"))
REPO=PIN["repository"]; URL="https://github.com/"+REPO+".git"
def check(ok,msg):
    if not ok:raise RuntimeError(msg)
def git(*args,cwd=None,env=None):
    return subprocess.check_output(["git",*args],cwd=cwd,env=env,timeout=300)
def remote_refs():
    lines=git("ls-remote","--heads",URL).decode().splitlines()
    refs={}
    for line in lines:
        tip,name=line.split("\t");check(name.startswith("refs/heads/") and name[11:] not in refs,"remote inventory")
        refs[name[11:]]=tip
    return refs
def api(path):
    return json.loads(subprocess.check_output(["gh","api",path],timeout=60))
def emit(stage,**data):
    print("ARCH_ADOPTION "+json.dumps({"stage":stage,**data},sort_keys=True),flush=True)
def publish(store,prior,expected,commit):
    check(remote_refs()==expected,"live inventory changed before publication")
    if prior is None:
        check("A.R.C.H" not in expected and not any(n.casefold()=="a.r.c.h" or n.casefold().startswith("a.r.c.h/") for n in expected),"canonical collision")
        # Empty expected value is a create-only lease, not permission to overwrite a ref.
        lease="--force-with-lease=refs/heads/A.R.C.H:"
    else:
        check(expected.get("A.R.C.H")==prior,"stale canonical parent")
        check(store.git("rev-list","--parents","-n","1",commit).decode().split()==[commit,prior],"non-fast-forward candidate")
        lease="--force-with-lease=refs/heads/A.R.C.H:"+prior
    # Lease cannot authorize history replacement: the exact single-parent check above
    # and absence check constrain the only two permitted writes.
    token=os.environ["GH_TOKEN"]
    auth=base64.b64encode(("x-access-token:"+token).encode()).decode()
    env={**os.environ,"GIT_CONFIG_COUNT":"1","GIT_CONFIG_KEY_0":"http.https://github.com/.extraheader","GIT_CONFIG_VALUE_0":"AUTHORIZATION: basic "+auth,"GIT_TERMINAL_PROMPT":"0"}
    git("--git-dir="+str(store.directory),"push","--porcelain",lease,URL,commit+":refs/heads/A.R.C.H",env=env)
    observed={**expected,"A.R.C.H":commit}
    check(remote_refs()==observed,"live ref readback unresolved; do not retry")
    return observed
def main():
    check(os.environ["GITHUB_REPOSITORY"]==REPO and os.environ["GITHUB_REF"]=="refs/heads/Provenistem","wrong runner scope")
    check(os.environ["EXPECTED_BEFORE"]==PIN["prior_catalog"],"one-time observation mismatch")
    check(git("rev-parse","HEAD",cwd=ROOT).decode().strip()==os.environ["GITHUB_SHA"],"checkout drift")
    live=api("repos/"+REPO)
    check(live["id"]==PIN["provider_id"] and live["owner"]["id"]==PIN["owner_id"] and live["default_branch"]=="main" and not live["private"],"repository identity")
    # Wait only within this explicitly authorized one-time public verification job.
    import time
    for id,branch,sha in [(PIN["main_run"],"main",PIN["main"]),(PIN["history_run"],"Veraphify",PIN["archive"])]:
        deadline=time.monotonic()+480
        while True:
            r=api("repos/"+REPO+"/actions/runs/"+str(id))
            check(r["head_branch"]==branch and r["head_sha"]==sha and r["event"]=="push","upstream verification identity")
            if r["status"]=="completed":check(r["conclusion"]=="success","required verification failed");break
            check(time.monotonic()<deadline,"required verification incomplete");time.sleep(5)
    before={**PIN["before_refs"],"Provenistem":os.environ["GITHUB_SHA"]}
    check(remote_refs()==before and before["main"]==PIN["main"] and before["Veraphify"]==PIN["archive"] and before["A.R.C.H"]==PIN["expected_arch"],"inventory drift")
    with tempfile.TemporaryDirectory() as d:
        root=Path(d);dest=root/"consumer.git"
        git("clone","--bare","--no-tags","--quiet",URL,str(dest));git("--git-dir="+str(dest),"remote","remove","origin")
        old=PIN["expected_arch"];package={};pkg=root/"package"
        for path,blob in PIN["source_blobs"].items():
            check(git("--git-dir="+str(dest),"rev-parse",old+":"+path).decode().strip()==blob,"installed package drift")
            raw=git("--git-dir="+str(dest),"show",old+":"+path);file=pkg/path;file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(raw);package[path]=raw.decode("utf-8")
        sys.path.insert(0,str(pkg/"tools"))
        import arch_core as core
        import arch_storage as storage
        digest=storage.verify_distribution(package,PIN["source_blobs"],PIN["source_revision"])
        store=storage.BareGitStore(dest);inventory=storage.inventory_heads(store)
        check(inventory=={"default_branch":"main","refs":before} and store.head()==old,"isolated inventory")
        state=storage.load_tree(store.tree(old));policy=state["config/policy.json"]
        check(policy["observation_mode"]=="manual" and not policy["automatic_membership"],"unexpected observation policy")
        when=core.now();actor="owner-authorized engineering agent";authorization=PIN["authorization"]
        snapshot=core.observation_provenance(source="git:ls-remote",refs=before,pages=1,coverage="complete",limitations=[],started_at=when,completed_at=when,permission_scope="authorized_visible",reference="Complete public GitHub ls-remote heads after verified .9.5 integration, archive and catalog reconciliation")
        payload={"snapshot":snapshot,"inventory":inventory,"policy":policy}
        def grant(q):
            allowed=(q["operation"]=="manual_observation" and q["required_role"]=="Operator" and q["repository"]==REPO and q["provider_id"]==PIN["provider_id"] and q["expected_head"]==old and q["expected_tip"]==old and q["actor"]==actor and q["authorization"]==authorization and q["recorded_at"]==when and q["payload_digest"]==core.library_digest(payload))
            return {"request":q,"allowed":allowed,"reference":"Owner-authorized .9.5 reconciliation; exact old canonical head and complete live inventory"}
        result=storage.refresh_observation(store,expected_head=old,provider_id=PIN["provider_id"],repository=REPO,snapshot=snapshot,recorded_at=when,actor=actor,authorization=authorization,verifier=grant)
        check(result["status"]=="verified","native observation")
        final=result["candidate"];final_refs=publish(store,old,before,final)
        readback=root/"readback.git";git("clone","--bare","--no-tags","--quiet",URL,str(readback));git("--git-dir="+str(readback),"remote","remove","origin")
        actual=storage.BareGitStore(readback);inv=storage.inventory_heads(actual)
        check(inv=={"default_branch":"main","refs":final_refs} and actual.head()==final and actual.tree(final)==store.tree(final),"fresh readback")
        verified=storage.verify_consumer(actual,provider_id=PIN["provider_id"],repository=REPO,expected_head=final,expected_inventory=inv,source_revision=PIN["source_revision"],package=package,blobs=PIN["source_blobs"],as_of=core.now())
        new=storage.load_tree(actual.tree(final));records=[v for _,v in core.entries(new,"branches/records/")];obs=list(core.entries(new,"observations/runs/"))
        check(verified["status"]=="verified" and not verified["observation_required"] and len(records)==len(final_refs) and len(obs)==len(list(core.entries(state,"observations/runs/")))+1,"observation integrity")
        check({x["name"]:x["tip"] for x in records if x["name"]!="A.R.C.H"}=={k:v for k,v in before.items() if k!="A.R.C.H"},"branch facts")
        check(new["config/policy.json"]==policy and not core.pending_metadata_requests(new) and not core.pending_rename_requests(new),"policy or pending operations")
        check(all(new.get(k)==v for k,v in state.items() if not k.startswith("branches/records/")),"historical record drift")
        check(remote_refs()==final_refs,"post-readback drift")
        emit("v95_live_verified",head=final,prior=old,source=PIN["source_revision"],package_digest=digest,branch_records=len(records),observations=len(obs),library=verified["library"],workspace=verified["workspace"],operational_health=verified["operational_health"],other_refs_unchanged=True,manual_mode=True)
if __name__=="__main__":main()
