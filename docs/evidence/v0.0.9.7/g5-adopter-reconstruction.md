# G5 adopter evidence and reconstruction record

**Public run:** [49936080884, attempt 1](https://github.com/vixttha/Veraphify/actions/runs/49936080884)  
**Candidate:** **bfec5bf68ebc7f5cccfb89a096a11b24cf9eefae**  
**Artifact:** **17063581540**, veraphify-real-adopters-49936080884-1, 792,662 bytes  
**Artifact ZIP SHA-256:** **0410215515c675560d125623ea711dbc4dea9b9a1b712b302f88ef265774b2b0**  
**External pins.json SHA-256:** **b9f46e4cf449e47c75c63b3e15aa88a295ebc8b383a809309d00a8f047a9c899** (also retained outside the packet in issue #96).

## Verified source and evidence pins

| Evidence | Exact source | SHA-256 |
| --- | --- | --- |
| Provenistem v0.0.2.32 Full archive | **9e0308b01b1276869eeb3021b748da3677ff4ce5** | **9a07c7df43a544e894e72cf7be23ed72a545db080cebbaafb2dfdd8b14a977b3** |
| A.R.C.H v0.0.1.7 archive | **bb83501c4519a69084a02c4f88edb57e5949c197** | **cda52e1891cac1b697efb269bb772dfc76e2007646f8a1734268f3448ec523fd** |
| A.R.C.H v0.0.1.8 snapshot | **8b517ca44a832cd4eb683dbb113ddf39999d95f3** | **a2202045670c11e1cdafc1b99e96157cb7c162ac005aef61791b9b8035af34f8** |

Graph and receipt digests, source blob digests, Graphify producer identity, release asset hashes, workspace observation and branch ancestry are preserved in the handoff's pins and reports. The issue comment is the independent trust channel for the pins file digest.

## Run outcomes

- Linux producer/real-adopter qualification: job **153911791183** passed.
- Independent Ubuntu archive replay: job **153916339530** passed.
- Windows PowerShell and same-attempt adopter replay: job **153916339554** passed.
- Provenistem Full release asset SHA-256: **41ecebb911c94e024a997eef5dc385641888781dab3704ee42f197fe79fcb3b8**.
- Provenistem distribution manifest: 34 files; Full package: 35 files; read-only adoption plan: 35 entries; package tests: passed.
- A.R.C.H main remained .1.7. The pinned .1.8 source is an ancestor of the observed development branch head and is not on main.
- Saved workspace observation: live inventory remains unverified; unresolved memberships remain 31; pending operations remain zero.
- Archive immutability: the original Provenistem and A.R.C.H .1.7 archive bytes remained unchanged after later imports and the .1.8 snapshot.

## Reproducibility and license boundary

The artifact contains source blobs and the Provenistem Full ZIP. They are intentionally not copied into the MIT-licensed Veraphify repository. This record retains hashes and exact source/producer pins; the real-adopter producer can regenerate the bytes from the pinned public source commits and compare them with the recorded digests.

The handoff artifact is a temporary transfer packet, not the permanent evidence archive. The independently recorded pins digest and this reconstruction record remain durable. No external adopter repository was modified.
