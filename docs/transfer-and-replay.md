# Portable evidence transfer and replay — v0.0.9.7

**Status:** G5 real-adopter qualification passed; G6 portable offline replay is being completed. The existing archive formats 1 and 2 remain unchanged. This page distinguishes the temporary transfer packet from the local files required for replay.

## What the handoff contains

The same-attempt handoff produced by the public Linux job contains:

- **pins.json**, whose SHA-256 must be supplied independently;
- the original Veraphify archive JSON entry bytes for Provenistem v0.0.2.32 and A.R.C.H v0.0.1.7;
- the A.R.C.H v0.0.1.8 development-only snapshot;
- the target manifest, release-verification report, workspace observation, branch-ancestry observation and archive-immutability report;
- the official Provenistem Full ZIP, checksum list, preparation receipt and distribution manifest used for the real package qualification.

The Full ZIP and source blobs are qualification inputs. They are not required by the offline archive replay after the packet has been received.

## Independent trust boundary

The expected SHA-256 of pins.json must come from outside the packet. A digest stored only inside the packet cannot authenticate that packet.

For the first complete G5 run, the external pins digest is recorded in [issue #96](https://github.com/vixttha/Veraphify/issues/96): **b9f46e4cf449e47c75c63b3e15aa88a295ebc8b383a809309d00a8f047a9c899**. That digest belongs to run 49936080884, attempt 1, candidate bfec5bf68ebc7f5cccfb89a096a11b24cf9eefae; it must not be reused for a later packet or run.

The same issue comment records the artifact ZIP digest and the individual archive/snapshot digests. GitHub's artifact download action also checks its own artifact digest before replay begins.

## Offline replay

Once the handoff directory has been obtained, replay it locally:

~~~bash
node tests/adopters/replay-offline.mjs ./adopter-handoff <trusted-pins-sha256> ./offline-replay.json
~~~

The replay script copies only pins.json, archive/, manifests/ and reports/ into a clean temporary directory. It deliberately omits source-assets/ and evidence/, then:

1. verifies the external pins digest and packet paths;
2. verifies original archive bytes, graph/receipt digests and every source blob digest;
3. verifies both version archives and the development-only snapshot with the local Veraphify CLI;
4. checks the exact .1.7-to-.1.8 feature comparison and the saved workspace/branch-boundary records;
5. checks Provenistem and A.R.C.H .1.7 citations against the source blobs embedded in their archive entries, and the .1.8 snapshot citation paths against its pinned feature manifest;
6. exercises negative cases for a wrong external pins digest, altered pins, a tampered archive and a missing archive entry.

The replay process does not call GitHub APIs, download an Actions artifact, fetch source repositories or download the Provenistem Full ZIP. Git access is restricted to the local file protocol and HTTP proxy variables point to a closed loopback port. The original artifact is only the initial transfer mechanism; the replay itself operates on the local packet copy.

## Platform qualification

G5 passed in public run [49936080884, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49936080884):

- Linux producer job 153911791183 qualified the real Provenistem and A.R.C.H adopters and created the handoff.
- Ubuntu archive replay job 153916339530 independently replayed the same-attempt snapshot, discovery and selected version archive evidence.
- Windows job 153916339554 passed native PowerShell tests, independently verified the real adopter handoff, replayed the bundle and completed catalog reconciliation.

The next G6 run adds the minimal offline adopter replay and negative tamper/missing-entry checks on both Ubuntu and Windows. G6 is not marked passed until those checks succeed.

## Durable reconstruction and licensing

The temporary Actions artifact is not the permanent evidence archive. Veraphify is MIT-licensed, while the adopter packets contain source blobs and the Provenistem Full package. Those bytes are therefore not copied into the Veraphify repository.

The durable reconstruction record retains the exact public source commits, Graphify producer commit/version, archive format, archive/graph/receipt/source-blob digests, independent pins digest, release-asset checksums, workspace observation and exact regeneration procedure. A later run can regenerate the packet from the pinned public sources and compare the resulting bytes with the recorded hashes. The temporary artifact is retained only for the bounded transfer window.

## Provenance limits

The A.R.C.H .1.8 record is a caller-supplied development snapshot, not a CI attestation and not a repository diff. Its pinned source is 8b517ca44a832cd4eb683dbb113ddf39999d95f3; the moving development branch head is observed separately. A.R.C.H main remains at the integrated .1.7 baseline. The saved workspace record explicitly reports live inventory as unverified; 31 unresolved memberships are not treated as active, retired, excluded or permission to act.
