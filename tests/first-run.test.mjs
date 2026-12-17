import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = resolve(root, "veraphifiy.mjs");
const run = args => spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8", timeout: 15000 });

test("first-run runtime and complete command orientation", () => {
  assert.equal(process.versions.node.split(".")[0], "24", "first-run qualification requires Node.js 24");
  const git = spawnSync("git", ["--version"], { cwd: root, encoding: "utf8", timeout: 15000 });
  assert.equal(git.status, 0, git.stderr);
  const version = run(["--version"]);
  assert.equal(version.status, 0, version.stderr);
  assert.equal(version.stdout.trim(), "v0.0.9.7");
  const help = run(["--help"]);
  assert.equal(help.status, 0, help.stderr);
  for (const command of ["preflight", "import", "verify", "lookup", "discover", "navigate", "brief", "snapshot", "compare", "discovery"]) {
    assert.ok(help.stdout.includes(command), `--help omits ${command}`);
  }
  assert.ok(help.stdout.includes("format 1 remains readable"));
  assert.ok(help.stdout.includes("docs/agent-navigation.md"));
});

test("first-run guides are complete, internally linked and honest about candidate status", () => {
  const required = [
    "README.md",
    "docs/getting-started.md",
    "docs/agent-navigation.md",
    "docs/troubleshooting.md",
    "docs/transfer-and-replay.md",
    "docs/evidence/v0.0.9.7/readme-hq-application.md",
    "docs/evidence/v0.0.9.7/g5-adopter-reconstruction.md",
    "docs/evidence/v0.0.9.7/g6-portable-replay.md",
    "docs/evidence/v0.0.9.7/g7-cross-platform-qualification.md",
    "docs/verification.md",
    "docs/evidence/v0.0.9.7/baseline-preservation.json",
    "docs/evidence/v0.0.9.7/g3-first-run.md",
    "docs/evidence/v0.0.9.7/g4-preflight.md",
  ];
  for (const path of required) assert.ok(existsSync(resolve(root, path)), `missing first-run resource: ${path}`);
  const files = required.filter(path => path.endsWith(".md"));
  for (const file of files) {
    const content = readFileSync(resolve(root, file), "utf8");
    const base = dirname(resolve(root, file));
    for (const match of content.matchAll(/\]\(([^)]+)\)/g)) {
      const target = match[1].split("#", 1)[0];
      if (!target || /^(?:https?:|mailto:|#)/i.test(target)) continue;
      assert.ok(existsSync(resolve(base, target)), `${file} has a broken local link: ${target}`);
    }
  }
  const workflow = readFileSync(resolve(root, ".github/workflows/test-vault.yml"), "utf8");
  assert.ok(workflow.includes("VERAPHIFY_PRODUCT_REPOSITORY"));
  assert.ok(workflow.includes('git -C "$fresh" fetch --quiet --no-tags origin "$VERAPHIFY_PRODUCT_SHA"'));
  assert.ok(workflow.includes('git -C "$fresh" checkout --quiet --detach "$VERAPHIFY_PRODUCT_SHA"'));
  assert.ok(workflow.includes('git clone --no-checkout "https://github.com/$env:VERAPHIFY_PRODUCT_REPOSITORY.git" $fresh'));
  assert.ok(workflow.includes('git -C $fresh fetch --no-tags origin $env:VERAPHIFY_PRODUCT_SHA'));
  assert.ok(workflow.includes('git -C $fresh checkout --quiet --detach $env:VERAPHIFY_PRODUCT_SHA'));
  assert.ok(workflow.includes("if: env.VERAPHIFY_EXPECTED_VERSION == 'v0.0.9.7'"));
  assert.ok(workflow.includes("github.ref == 'refs/heads/work/veraphify-v0.0.9.6'"));
  assert.ok(workflow.includes("$handoffRoot = Join-Path $env:RUNNER_TEMP 'adopter-handoff'"));
  assert.ok(workflow.includes("$cliPath = Join-Path $env:VERAPHIFY_PRODUCT_ROOT 'veraphifiy.mjs'"));
  assert.ok(workflow.includes("$verifierPath = Join-Path $env:VERAPHIFY_PRODUCT_ROOT 'tests/adopters/verify-handoff.ps1'"));
  assert.ok(workflow.includes("id: windows-adopter-replay"));
  assert.ok(workflow.includes("id: windows-handoff-replay"));
  assert.ok(workflow.includes("steps.windows-adopter-replay.outcome == 'success'"));
  assert.ok(workflow.includes("steps.windows-handoff-replay.outcome == 'success'"));
  assert.ok(workflow.includes("id: windows-offline-adopter-replay"));
  assert.ok(workflow.includes("replay-offline.mjs"));
  assert.ok(workflow.includes("node --check tests/adopters/replay-offline.mjs"));
  for (const step of ["Download same-attempt snapshot fixture", "Independently verify snapshot bytes and comparison without producer", "Download same-attempt discovery evidence", "Independently replay relationship discovery exports"]) {
    const start = workflow.indexOf("- name: " + step);
    const next = workflow.indexOf("\n      - name: ", start + 1);
    const block = workflow.slice(start, next < 0 ? undefined : next);
    assert.ok(block.includes("needs.graph-consumers.result == 'success'"), step);
  }
  assert.ok(workflow.includes("Independently replay real adopter packet offline on Ubuntu"));
  assert.ok(workflow.includes("Review README with pinned README HQ v0.0.7.9"));
  assert.ok(workflow.includes("--profile application"));
  assert.ok(workflow.includes("--require-smoke"));
  assert.ok(workflow.includes("README_HQ_SHA: f2f5f66e02b71a5549727be0a013072f8aa51ca2"));
  assert.ok(workflow.includes("VERAPHIFY_BASELINE_SHA: 2ec33af2ed07168793f8ccd3f341596ae9260d54"));

  const readme = readFileSync(resolve(root, "README.md"), "utf8");
  const quickstart = readme.split("## Quickstart")[1]?.split("## What Veraphify does")[0] ?? "";
  assert.ok(quickstart.length > 0);
  assert.ok(!quickstart.includes("66e822b56528c5f3e7b7730709d4b472ae2d5f1e"), "quickstart must not direct users to the historical preview");
  assert.ok(readme.includes("There are no Basic/Tools/Full Veraphify installation profiles."));
  assert.ok(readme.includes("Provenistem's Basic, Tools and Full labels are its own distribution profiles"));
  assert.ok(readme.includes("The Full package is a read-only adopter test input"));
  const targets = JSON.parse(readFileSync(resolve(root, "tests/fixtures/adopters/targets.json"), "utf8"));
  assert.equal(targets.schema, "veraphify-adopter-targets/v2");
  assert.equal(targets.arch.integrated.source_branch, "development/v0.0.1.7");
  assert.equal(targets.arch.development.status, "unreleased_candidate");
  assert.equal(targets.arch.main_candidate.branch, "main");
  assert.equal(targets.arch.main_candidate.status, "unreleased_candidate");
  const adopterRunner = readFileSync(resolve(root, "tests/adopters/run-real-adopters.sh"), "utf8");
  assert.ok(adopterRunner.includes("ARCH_MAIN_VERSION_EXPECTED"));
  assert.ok(adopterRunner.includes("main_readme_marks_unreleased"));
  assert.ok(adopterRunner.includes("observed_workspace_branch_head"));
  assert.ok(adopterRunner.includes("verify_arch_workspace_current.py"));
  assert.ok(adopterRunner.includes("arch-current-workspace-state.json"));
  const pinsBuilder = readFileSync(resolve(root, "tests/adopters/create-handoff-pins.mjs"), "utf8");
  assert.ok(pinsBuilder.includes("veraphify-adopter-handoff/v3"));
  const handoffVerifier = readFileSync(resolve(root, "tests/adopters/verify-handoff.ps1"), "utf8");
  assert.ok(handoffVerifier.includes("veraphify-adopter-handoff/v2"));
  assert.ok(handoffVerifier.includes("development_branch_version"));
  const offlineReplay = readFileSync(resolve(root, "tests/adopters/replay-offline.mjs"), "utf8");
  assert.ok(offlineReplay.includes("veraphify-adopter-handoff/v2"));
  assert.ok(offlineReplay.includes("veraphify-offline-adopter-replay/v3"));
  assert.ok(handoffVerifier.includes("ReparsePoint"));
  assert.ok(handoffVerifier.includes("main_readme_marks_unreleased"));
  assert.ok(offlineReplay.includes("assertRejectsSymlinkEscape"));
  assert.ok(offlineReplay.includes("lstatSync"));
  assert.ok(offlineReplay.includes("pinned_snapshot_source_is_ancestor_of_main"));
  assert.ok(offlineReplay.includes("arch-current-workspace-state"));
  assert.ok(offlineReplay.includes("current workspace Git blob mismatch"));
  assert.ok(handoffVerifier.includes("arch-current-workspace-state"));
  const gettingStarted = readFileSync(resolve(root, "docs/getting-started.md"), "utf8");
  assert.ok(gettingStarted.includes("### Windows PowerShell"));
  assert.ok(gettingStarted.includes("### Linux/macOS Bash"));
  assert.ok(gettingStarted.includes("Set-Location .\\Veraphify"));
  assert.ok(gettingStarted.includes("node .\\veraphifiy.mjs --version"));
  assert.ok(gettingStarted.includes("git clone https://github.com/vixttha/Veraphify.git"));
  assert.ok(gettingStarted.includes("preflight --checkout"));
  assert.ok(readFileSync(resolve(root, "docs/agent-navigation.md"), "utf8").includes("## Source inventory preflight"));
  const verification = readFileSync(resolve(root, "docs/verification.md"), "utf8");
  assert.ok(verification.includes("G1–G7 passed"));
  assert.ok(verification.includes("Complete .9.7 qualification is not yet claimed until G8 closes."));
  const transfer = readFileSync(resolve(root, "docs/transfer-and-replay.md"), "utf8");
  assert.ok(transfer.includes("G6 and G7 then passed"));
});
