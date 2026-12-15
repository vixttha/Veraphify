# v0.0.9.1–v0.0.9.4 checkpoint recovery

Existing 52 historical maps, pins and original build/replay pipeline remain unchanged. This separate supplement uses the same pinned Graphify producer and exact v0.0.9.4 reader to reconstruct selected source-backed graphs from four immutable product commits. These are reconstructed observations, not original release artifacts, not exhaustive dependency analysis, and not integration or publication claims. The original GitHub CI ZIPs for .9.2–.9.4 are synthetic test-fixture evidence, not product self-maps; they are independently verified and stored separately after recovery. .9.1 is integrated ancestry, .9.2 is current main at recovery, .9.3 and .9.4 are unmerged candidates. No historical runtime or archive format is rewritten.

The public recovery job has contents/actions read only. It compares committed bytes when present and otherwise transfers generated files for explicit agent review and commit. No automatic push, release, external writes, advanced qualification or new Vault cases. `inventory.json` pins the source commits, original run IDs, original artifact digests, selected feature anchors, producer and reconstruction reader. `graphs/` and `verification/` are populated only after successful reconstruction and byte checks.

Current candidate reviews: [#92](https://github.com/vixttha/Veraphify/pull/92), [#93](https://github.com/vixttha/Veraphify/pull/93).

## Materialized recovery evidence

The [public reconstruction job](https://github.com/vixttha/Veraphify/actions/runs/49478420988/job/152315612757) passed all four exact source reconstructions. The committed [recovery receipt](recovery-receipt.json) records SHA-256 and size for all 19 transferred files. The original three fixture ZIPs are now durable Git blobs and do not depend on GitHub Actions retention. The recovery job checks all retained bytes; independent Ubuntu/Windows replay reconstructs the four format-2 entries from committed graph/receipt bytes and exact source commits without using the producer or expired artifacts. Original 52 maps and format-1 pin inventory remain separate.

| Checkpoint | Graph evidence | Original CI fixture ZIP |
| --- | --- | --- |
| v0.0.9.1 | [manifest](graphs/v0.0.9.1/manifest.json) · [graph](graphs/v0.0.9.1/graph.json) · [receipt](graphs/v0.0.9.1/receipt.json) · [pins](graphs/v0.0.9.1/pin.json) | Not part of expiring three-artifact recovery |
| v0.0.9.2 | [manifest](graphs/v0.0.9.2/manifest.json) · [graph](graphs/v0.0.9.2/graph.json) · [receipt](graphs/v0.0.9.2/receipt.json) · [pins](graphs/v0.0.9.2/pin.json) | [original ZIP](verification/v0.0.9.2.zip) |
| v0.0.9.3 | [manifest](graphs/v0.0.9.3/manifest.json) · [graph](graphs/v0.0.9.3/graph.json) · [receipt](graphs/v0.0.9.3/receipt.json) · [pins](graphs/v0.0.9.3/pin.json) | [original ZIP](verification/v0.0.9.3.zip) |
| v0.0.9.4 | [manifest](graphs/v0.0.9.4/manifest.json) · [graph](graphs/v0.0.9.4/graph.json) · [receipt](graphs/v0.0.9.4/receipt.json) · [pins](graphs/v0.0.9.4/pin.json) | [original ZIP](verification/v0.0.9.4.zip) |

## Subsequent integration — v0.0.9.3

PR [#92](https://github.com/vixttha/Veraphify/pull/92) was fast-forward integrated at the exact original candidate SHA. The [actual main push run](https://github.com/vixttha/Veraphify/actions/runs/49480340353) passed all three public jobs. The [integration receipt](integrations/v0.0.9.3.json) binds the new main CI and separately downloaded, checksum-verified main fixture ZIP. The previous recovery-time inventory, original candidate ZIP, maps and pins remain unchanged. v0.0.9.4 is unmerged; no release is asserted.

## Main-run evidence retention

The integration receipt and actual main-run fixture ZIP are distinct from the original candidate evidence. The [main evidence inventory](main-evidence.json) and verification script retain both .9.3 and .9.4 main-run artifacts. During the bounded recovery stage, a read-only public runner obtains and verifies the exact public fixture ZIPs; the reviewed bytes are committed separately. Once materialized, replay uses committed bytes only and requires no Actions artifact download. This does not change any of the 56 maps or the earlier candidate artifacts.

## Subsequent integration — v0.0.9.4

[PR #93](https://github.com/vixttha/Veraphify/pull/93) integrated the exact candidate by non-forced fast-forward. [Actual main run 49486141757](https://github.com/vixttha/Veraphify/actions/runs/49486141757) passed all three jobs. [Integration receipt](integrations/v0.0.9.4.json) and [main evidence inventory](main-evidence.json) now pin the retained main-run ZIPs for .9.3 and .9.4. Both exact ZIPs were independently downloaded and SHA-256/CRC/context/graph/source verified; their committed Git blob identities match. This supplements, rather than rewrites, the earlier .9.3 integration receipt and recovery-time candidate inventory. All original 56 maps and three candidate ZIPs remain unchanged. No release or .9.5 implementation.

- [v0.0.9.3 main ZIP](verification/v0.0.9.3-main-49480340353-attempt-1.zip)
- [v0.0.9.4 main ZIP](verification/v0.0.9.4-main-49486141757-attempt-1.zip)
