# Portable evidence transfer and replay — v0.0.9.7

**Status:** G5 real-adopter qualification and G6 portable offline replay passed. The exact .9.7 candidate also passed G7 cross-platform/Vault qualification. The existing archive formats 1 and 2 remain unchanged. This page distinguishes the temporary transfer packet from the local files required for replay.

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

The latest complete G6/G7 qualification uses candidate **a8f855631b84218d1c8956e74423a476fb48ffa9**, run **49939789057**, attempt 1. Its adopter artifact ZIP digest is **a871e921782a44c38cd4c7e3eee3eb8d7b603480d508b340bd41be27721f87ae** and its independent pins.json digest is **a46bdcb7d92527096636b612433d2f064e55ce6fa6b8b42089baf9e667215200**. Both values are recorded outside the packet in issue #96 and the G6 evidence file. These values are specific to this exact run and must not be reused for a later packet.

GitHub's artifact download action checked the ZIP digest before replay began. The replay then verified pins.json using the independent digest supplied separately from the artifact.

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

G5 first passed in public run [49936080884, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49936080884), with successful Linux producer, Ubuntu replay and Windows PowerShell/adopter replay jobs.

G6 and G7 then passed for the exact candidate **a8f855631b84218d1c8956e74423a476fb48ffa9** in public run [49939789057, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49939789057):

- Linux graph/consumer/Bash producer and real-adopter qualification — job **153924523010**.
- Independent version archive replay on Ubuntu — job **153927642812**.
- Windows PowerShell receipt verifier, same-attempt adopter replay, offline replay and frozen-Vault reconciliation — job **153927642766**.

All three jobs passed. The offline adopter replay passed on Ubuntu and Windows without GitHub API or artifact downloads during replay. Tampered archive and missing archive-entry cases were rejected. The Windows job independently verified the transferred Provenistem/A.R.C.H packet, reverified the Graphify handoff, completed the PowerShell Vault and matched the run to the frozen case catalog. See [the G6 evidence](evidence/v0.0.9.7/g6-portable-replay.md) and [the G7 evidence](evidence/v0.0.9.7/g7-cross-platform-qualification.md).

## Durable reconstruction and licensing

The temporary Actions artifact is not the permanent evidence archive. Veraphify is MIT-licensed, while the adopter packets contain source blobs and the Provenistem Full package. Those bytes are therefore not copied into the Veraphify repository.

The durable reconstruction record retains the exact public source commits, Graphify producer commit/version, archive format, archive/graph/receipt/source-blob digests, independent pins digest, release-asset checksums, workspace observation and exact regeneration procedure. A later run can regenerate the packet from the pinned public sources and compare the resulting bytes with the recorded hashes. The temporary artifact is retained only for the bounded transfer window.

## Provenance limits

The A.R.C.H .1.8 record is a caller-supplied development snapshot, not a CI attestation and not a repository diff. Its pinned source is 8b517ca44a832cd4eb683dbb113ddf39999d95f3; the moving development branch head is observed separately. A.R.C.H main remains at the integrated .1.7 baseline. The saved workspace record explicitly reports live inventory as unverified; 31 unresolved memberships are not treated as active, retired, excluded or permission to act.
