"""One-time owner-authorized adoption. No automatic lifecycle decisions or schedule."""
import base64, json, os, subprocess, sys, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
PIN=json.loads((Path(__file__).parent/"arch-adoption-request.json").read_text(encoding="utf-8"))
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
    check(os.environ["EXPECTED_BEFORE"]==PIN["prior_catalog"],"one-time authorization mismatch")
    check(git("rev-parse","HEAD",cwd=ROOT).decode().strip()==os.environ["GITHUB_SHA"],"checkout drift")
    live=api("repos/"+REPO);source=api("repos/"+PIN["source_repository"])
    check(live["id"]==PIN["provider_id"] and source["id"]==PIN["source_provider_id"] and live["owner"]["id"]==source["owner"]["id"]==PIN["owner_id"] and live["default_branch"]=="main" and not live["private"],"owner/repository mismatch")
    check(api("repos/"+PIN["source_repository"]+"/branches/main")["commit"]["sha"]==PIN["source_revision"],"upstream main changed")
    run=api("repos/"+PIN["source_repository"]+"/actions/runs/"+str(PIN["source_main_run"]))
    check(run["head_sha"]==PIN["source_revision"] and run["conclusion"]=="success","upstream CI unavailable")
    before={**PIN["before_refs"],"Provenistem":os.environ["GITHUB_SHA"]}
    check(remote_refs()==before and before["main"]==PIN["main"],"live inventory mismatch")
    with tempfile.TemporaryDirectory() as d:
        root=Path(d);source_dir=root/"source";source_dir.mkdir()
        git("init","-q",cwd=source_dir);git("fetch","-q","--no-tags","--depth=1","https://github.com/"+PIN["source_repository"]+".git",PIN["source_revision"],cwd=source_dir)
        git("checkout","-q","--detach","FETCH_HEAD",cwd=source_dir)
        check(git("rev-parse","HEAD",cwd=source_dir).decode().strip()==PIN["source_revision"] and (source_dir/"VERSION").read_text().strip()==PIN["source_version"],"source revision/version")
        package={};package_root=root/"package"
        for path,blob in PIN["source_blobs"].items():
            src=path if path=="LICENSE" else "distribution/"+path
            check(git("rev-parse",PIN["source_revision"]+":"+src,cwd=source_dir).decode().strip()==blob,"source blob drift")
            raw=git("show",PIN["source_revision"]+":"+src,cwd=source_dir)
            file=package_root/path;file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(raw);package[path]=raw.decode("utf-8")
        sys.path.insert(0,str(package_root/"tools"))
        import arch_core as core
        import arch_storage as storage
        check(set(package)==core.PACKAGE_PATHS and len(core.SCHEMA_PATHS)==9,"package allowlist")
        digest=storage.verify_distribution(package,PIN["source_blobs"],PIN["source_revision"])
        dest=root/"consumer.git";git("clone","--bare","--no-tags","--quiet",URL,str(dest));git("--git-dir="+str(dest),"remote","remove","origin")
        store=storage.BareGitStore(dest)
        inventory=storage.inventory_heads(store)
        check(inventory=={"default_branch":"main","refs":before},"isolated host drift")
        actor="owner-authorized engineering agent";authorization=PIN["authorization"];recorded=core.now()
        expected={"operation":"install","repository":REPO,"provider_id":PIN["provider_id"],"actor":actor,"authorization":authorization,"rights_reference":PIN["rights_reference"],"source_repository":PIN["source_repository"],"source_revision":PIN["source_revision"],"previous_source":None,"package_digest":digest,"expected_head":PIN["main"],"inventory_digest":core.library_digest(inventory),"recorded_at":recorded}
        def install_grant(q):
            return {"request":q,"allowed":q==expected,"reference":"Owner-scoped one-time adoption request; exact source, package, inventory and target verified"}
        boot=storage.install_consumer(store,provider_id=PIN["provider_id"],repository=REPO,expected_default_head=PIN["main"],expected_inventory=inventory,source_revision=PIN["source_revision"],package=package,blobs=PIN["source_blobs"],actor=actor,authorization=authorization,rights_reference=PIN["rights_reference"],recorded_at=recorded,verifier=install_grant)
        check(boot["status"]=="bootstrap_verified" and boot["observation_required"],"bootstrap verification")
        bh=boot["candidate"]
        check(store.git("rev-list","--parents","-n","1",bh).decode().split()==[bh,PIN["main"]],"bootstrap ancestry")
        after=publish(store,None,before,bh)
        emit("bootstrap",head=bh,package_digest=digest,package_files=len(package),schemas=len(core.SCHEMA_PATHS),observation_required=True)
        # Manual observation after real canonical creation; do not infer lifecycle or participation.
        snapshot={"refs":after,"pages":1,"coverage":"complete","limitations":[]}
        when=core.now()
        snapshot=core.observation_provenance(source="git:ls-remote",refs=after,pages=1,coverage="complete",limitations=[],started_at=when,completed_at=when,permission_scope="authorized_visible",reference="Complete public GitHub ls-remote heads and exact isolated mirror")
        def observation_grant(q):
            allowed=(q["operation"]=="manual_observation" and q["required_role"]=="Operator" and q["repository"]==REPO and q["provider_id"]==PIN["provider_id"] and q["expected_head"]==bh and q["expected_tip"]==bh and q["actor"]==actor and q["authorization"]==authorization and q["recorded_at"]==when and q["payload_digest"]==core.library_digest({"snapshot":snapshot,"inventory":{"default_branch":"main","refs":after},"policy":storage.load_tree(store.tree(bh))["config/policy.json"]}))
            return {"request":q,"allowed":allowed,"reference":"Owner-scoped initial manual observation; exact canonical head and complete live ref inventory"}
        observed=storage.refresh_observation(store,expected_head=bh,provider_id=PIN["provider_id"],repository=REPO,snapshot=snapshot,recorded_at=when,actor=actor,authorization=authorization,verifier=observation_grant)
        check(observed["status"]=="verified","manual observation candidate failed")
        final=observed["candidate"];final_refs=publish(store,bh,after,final)
        # Independent fresh remote clone for actual live verification.
        readback=root/"readback.git";git("clone","--bare","--no-tags","--quiet",URL,str(readback));git("--git-dir="+str(readback),"remote","remove","origin")
        live_store=storage.BareGitStore(readback);live_inventory=storage.inventory_heads(live_store)
        check(live_inventory=={"default_branch":"main","refs":final_refs} and live_store.head()==final and live_store.tree(final)==store.tree(final),"live tree/readback")
        verified=storage.verify_consumer(live_store,provider_id=PIN["provider_id"],repository=REPO,expected_head=final,expected_inventory=live_inventory,source_revision=PIN["source_revision"],package=package,blobs=PIN["source_blobs"],as_of=core.now())
        state=storage.load_tree(live_store.tree(final));records=[v for _,v in core.entries(state,"branches/records/")];obs=[v for _,v in core.entries(state,"observations/runs/")]
        check(verified["status"]=="verified" and not verified["observation_required"] and len(records)==len(final_refs) and len(obs)==1 and state["config/policy.json"]["observation_mode"]=="manual" and not core.pending_metadata_requests(state) and not core.pending_rename_requests(state),"live installation integrity")
        check({x["name"]:x["tip"] for x in records if x["name"]!="A.R.C.H"}==before,"branch fact mismatch")
        check(remote_refs()==final_refs,"post-readback drift")
        emit("live_verified",head=final,bootstrap=bh,source=PIN["source_revision"],version=PIN["source_version"],provider_id=PIN["provider_id"],package_digest=digest,branch_records=len(records),observations=len(obs),library=verified["library"],workspace=verified["workspace"],operational_health=verified["operational_health"],other_refs_unchanged=True,manual_mode=True,scope="installation and initial observation only; no classifications, lifecycle changes, membership or scheduling")
if __name__=="__main__":main()
