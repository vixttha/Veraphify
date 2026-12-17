# v0.0.9.7 — G6 Portable Evidence Transfer & Offline Replay

**Disposition:** PASSED.  
**Candidate:** work/veraphify-v0.0.9.7  
**Exact candidate SHA:** a8f855631b84218d1c8956e74423a476fb48ffa9  
**Public run:** [49939789057, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49939789057)

## Public qualification jobs

| Job | Job ID | Result |
|---|---:|---|
| Linux graph/consumer/Bash producer and real-adopter qualification | 153924523010 | Passed |
| Independent version archive replay on Ubuntu | 153927642812 | Passed |
| PowerShell receipt verifier and independent Windows replay | 153927642766 | Passed |

All three jobs completed successfully for the same candidate and workflow attempt.

## Transfer packet identity and independent trust

- Real-adopter artifact: **17064502681**, veraphify-real-adopters-49939789057-1, **792,672 bytes**.
- Artifact ZIP SHA-256: **a871e921782a44c38cd4c7e3eee3eb8d7b603480d508b340bd41be27721f87ae**.
- Independently computed pins.json SHA-256: **a46bdcb7d92527096636b612433d2f064e55ce6fa6b8b42089baf9e667215200**.
- The artifact digest matches GitHub's artifact metadata. The pins digest was computed from the downloaded packet and is retained outside the packet in issue #96 and this evidence record.

The pins identify:
- Provenistem v0.0.2.32 Full, source 9e0308b01b1276869eeb3021b748da3677ff4ce5, archive SHA-256 **9a07c7df43a544e894e72cf7be23ed72a545db080cebbaafb2dfdd8b14a977b3**.
- A.R.C.H v0.0.1.7, source bb83501c4519a69084a02c4f88edb57e5949c197, archive SHA-256 **cda52e1891cac1b697efb269bb772dfc76e2007646f8a1734268f3448ec523fd**.
- A.R.C.H v0.0.1.8 development-only snapshot, source 8b517ca44a832cd4eb683dbb113ddf39999d95f3, snapshot SHA-256 **ce7d753e994c41f3d571e0703e0570571c8ff30b6b9dd329bafafe78fedf3683**.

The snapshot remains a caller-supplied development capture, not a CI attestation or an integrated release. A.R.C.H main remains at .1.7. The saved workspace observation still reports live inventory as unverified and 31 unresolved memberships; no lifecycle or authority is inferred.

## Independent replay results

- Snapshot transfer artifact **17063483180**, ZIP SHA-256 **f2466ac2555885e327002755773452c06acf5c117cfd09b5586b613ca383abe9**. Independent replay passed on Ubuntu and Windows.
- Relationship Discoveries artifact **17062619533**, ZIP SHA-256 **eb42e08b287e3f4ea410be4f1aeee93828b92c9b1a3bf7b2fd7b327431452069**. Independent replay passed; the pinned product examples also passed.
- Real-adopter packet **17064502681** was independently replayed on Ubuntu and Windows. The replay report was offline_adopter_replay_passed.
- Offline replay reported that GitHub APIs and artifact downloads were not used during replay. It copied only the pinned archives, manifest and reports into a clean temporary directory.
- Negative cases rejected an incorrect external pins digest, altered pins, a tampered archive and a missing archive entry.
- Windows independently verified the same Provenistem/A.R.C.H archive and snapshot packet and reverified the shared Graphify handoff.

The separate Graphify fixture handoff artifact was **17064457323**, ZIP SHA-256 **b3bcd616e522921633726fe1a877451921b4a8403aaf35027eb0b23bcf17e147**. Its Windows replay and the independent snapshot/discovery replay all passed.

## Preservation and boundaries

- Existing archive formats 1 and 2 and snapshot schema 1 remain unchanged.
- Original Provenistem and A.R.C.H .1.7 archive bytes retain their recorded digests after subsequent imports and snapshot creation.
- No source adopter repository, branch, issue, installation or record was modified.
- The transfer artifact is temporary; it is not represented as the permanent archive. Exact source pins, package checksums, archive digests, external pins digest and regeneration instructions are retained in durable records.
- No new archive format, mandatory dependency, runtime synchronization or automatic external write was introduced.

See [issue #96](https://github.com/vixttha/Veraphify/issues/96) for the external trust digest and the exact run record.
