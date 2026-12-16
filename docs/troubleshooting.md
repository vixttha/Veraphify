# Veraphify troubleshooting

## The CLI says an archive directory is required

Every version archive command requires `--archive DIR --project OWNER/REPOSITORY --version vX.Y.Z`. The product does not infer the archive or version from the current working directory.

## The project version is not archived

Check the archive directory, exact repository identity and exact version string. A renamed repository is a different selector; Veraphify does not silently infer aliases. Confirm that the archive entry exists before trying feature lookup.

## Source commit mismatch

The `--source` value must be the full 40-character commit SHA expected by the selected archive. Do not substitute a branch name, tag name, short SHA or current HEAD unless it is the independently trusted expected revision.

## Archive SHA-256 mismatch

Stop. Do not overwrite the archive or replace the pin with a digest read from the same untrusted packet. Re-obtain the expected digest from an independent trusted record and investigate whether the entry was changed or corrupted.

## Source inventory exceeds the 8 MiB limit

The limit applies to the combined bytes of distinct committed source blobs referenced by the evidence receipt. Reduce the selected Graphify manifest scope before generation. Do not auto-exclude files or rely on working-tree sizes. The .9.7 read-only preflight is being implemented; until its acceptance tests pass, use the exact importer error and manually scope the manifest.

## A source path is not an ordinary committed file

Check that the path exists at the selected commit and is a regular Git blob with a supported mode. Working-tree-only files, symlinks, submodules and unsupported objects are not valid source inventory entries.

## A feature cannot be found

Use `discover` on the selected project/version to list or search the feature IDs available in that archive. Discovery is literal and bounded, not semantic or cross-version search. If the requested feature is absent, do not substitute a similarly named feature from another version.

## A citation line differs from a producer line

The public citation line is the one-based physical Git LF line. `producer_line` is the producer's Python splitlines coordinate when it differs. Preserve both values and use the physical line to open the exact pinned source.

## A graph relationship looks like a test result

It is not one. A `tested_by` relationship is extracted graph evidence. It does not prove that the referenced test ran or passed. Check the exact workflow run, attempt, job and test output separately.

## Graphify MCP is unavailable

Graphify MCP is optional. It is not the Veraphify CLI, is not required to read archives and does not replace Veraphify's source/archive pin checks. Use the CLI for archive verification and citations.

## Windows or filesystem publication fails

Use an ordinary trusted archive directory with appropriate inherited ACLs. Do not place the archive on a different filesystem from the staging location when hard-link publication is required. Do not manually remove an unknown lock, staging directory or archive entry. Preserve the original bytes and report the exact error.

## Need to report a defect

Record the exact Veraphify version, full source commit, command, sanitized input shape, exit code, stderr and whether independently held pins were used. Do not attach private source, tokens, credentials or private project evidence to a public issue.
