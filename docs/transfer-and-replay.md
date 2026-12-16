# Portable evidence transfer and replay — v0.0.9.7

**Status:** approved work package; implementation and qualification are in progress. This page is a contract outline, not a claim that the full .9.7 handoff has passed.

## Purpose

Move existing Veraphify archive entries between clean environments without changing their serialized bytes, losing their identity or trusting a digest that travels only inside the packet it is meant to verify.

## Required handoff contents

The completed .9.7 handoff will preserve the original archive JSON entry bytes and record, for each selected entry:

- project and version identity;
- full source commit;
- archive format;
- archive SHA-256;
- graph and receipt digests;
- source inventory and blob digests;
- Veraphify runtime version and pinned Graphify producer identity;
- available workflow run and attempt provenance.

Existing archive formats 1 and 2 remain unchanged. No third archive format is introduced.

## Independent trust

The expected source and archive digests must be retained outside the untrusted transfer packet. A digest copied only from the packet cannot independently authenticate that packet. The destination must receive the expected pins from a separately trusted record or channel.

## Destination procedure

The qualified procedure will copy the packet into a clean destination, verify exact entry bytes and identity using Node.js 24, then replay verification offline without downloading the original GitHub Actions artifact or contacting the original producer. It will also test wrong pins, tampering, missing entries and preservation of prior versions.

## Qualification boundary

The final guide will include the exact candidate commit, handoff file list, independently retained trust-pin file, digest values, offline commands and Ubuntu/Windows run receipts after WP05–WP07 pass. Until then, do not claim portable replay is qualified.
