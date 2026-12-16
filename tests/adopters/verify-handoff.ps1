param(
  [Parameter(Mandatory = $true)][string]$HandoffRoot,
  [Parameter(Mandatory = $true)][string]$CliPath
)

$ErrorActionPreference = "Stop"
$HandoffRoot = (Resolve-Path $HandoffRoot).Path
$CliPath = (Resolve-Path $CliPath).Path
$PinsPath = Join-Path $HandoffRoot "pins.json"
$Pins = Get-Content -LiteralPath $PinsPath -Raw | ConvertFrom-Json
$ArchiveRoot = Join-Path $HandoffRoot $Pins.archive_root
$Results = [System.Collections.Generic.List[object]]::new()

function Invoke-JsonCli {
  param([string[]]$Arguments)
  $Output = & node $CliPath @Arguments
  if ($LASTEXITCODE -ne 0) { throw "Veraphify command failed: $($Arguments -join ' ')" }
  return (($Output -join [Environment]::NewLine) | ConvertFrom-Json)
}

foreach ($Entry in $Pins.version_archives) {
  $ArchiveFile = Join-Path $HandoffRoot $Entry.archive_file
  $ActualHash = (Get-FileHash -LiteralPath $ArchiveFile -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($ActualHash -ne $Entry.archive_sha256) {
    throw "Independent archive digest mismatch for $($Entry.id)"
  }
  $Verification = Invoke-JsonCli -Arguments @(
    "verify", "--archive", $ArchiveRoot, "--project", $Entry.project,
    "--version", $Entry.version, "--source", $Entry.source,
    "--archive-sha256", $Entry.archive_sha256
  )
  if ($Verification.verification -ne "source_and_archive_pinned") {
    throw "Unexpected verification level for $($Entry.id): $($Verification.verification)"
  }
  $Results.Add([pscustomobject]@{
    id = $Entry.id
    archive_sha256 = $ActualHash
    verification = $Verification.verification
    result = "passed"
  })
}

foreach ($Entry in $Pins.snapshots) {
  $SnapshotFile = Join-Path $HandoffRoot $Entry.snapshot_file
  $ActualHash = (Get-FileHash -LiteralPath $SnapshotFile -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($ActualHash -ne $Entry.snapshot_sha256) {
    throw "Independent snapshot digest mismatch for $($Entry.id)"
  }
  $Verification = Invoke-JsonCli -Arguments @(
    "snapshot", "verify", "--archive", $ArchiveRoot, "--project", $Entry.project,
    "--version", $Entry.version, "--source", $Entry.source,
    "--snapshot-sha256", $Entry.snapshot_sha256
  )
  if ($Verification.verification -ne "source_and_snapshot_pinned") { throw "Snapshot source and digest pins did not both verify" }
  if ($Verification.status -ne "development_only") { throw "A.R.C.H .1.8 lost development-only status" }
  if ($Verification.provenance -ne "caller_supplied_capture_not_ci_attestation") { throw "Snapshot provenance was overstated" }
  $Results.Add([pscustomobject]@{
    id = $Entry.id
    snapshot_sha256 = $ActualHash
    verification = $Verification.verification
    status = $Verification.status
    provenance = $Verification.provenance
    result = "passed"
  })
}

$Arch17 = $Pins.version_archives | Where-Object { $_.id -eq "arch-v0.0.1.7" }
$Arch18 = $Pins.snapshots | Where-Object { $_.id -eq "arch-v0.0.1.8" }
$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256,
  "--output", "json"
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object { $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation" })) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Join-Path $HandoffRoot $Pins.workspace_observation.record_file
$WorkspaceHash = (Get-FileHash -LiteralPath $WorkspaceRecordPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($WorkspaceHash -ne $Pins.workspace_observation.record_sha256) { throw "Workspace observation record digest mismatch" }
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31) { throw "Unresolved workspace membership count changed" }
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$Prov = $Pins.version_archives | Where-Object { $_.id -eq "provenistem" }
$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not $ProvLookup.citations) { throw "Windows Provenistem lookup returned no citations" }
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not $ArchLookup.citations) { throw "Windows A.R.C.H lookup returned no citations" }

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  archive_verifications = $Results
  provenance_note = "Pins were supplied separately from the archive entries; this test does not claim the packet authenticates its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)
