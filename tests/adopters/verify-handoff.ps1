param(
  [Parameter(Mandatory = $true)][string]$HandoffRoot,
  [Parameter(Mandatory = $true)][string]$CliPath,
  [Parameter(Mandatory = $true)][string]$ExpectedPinsSha256
)

$ErrorActionPreference = "Stop"
$RootItem = Get-Item -LiteralPath $HandoffRoot -Force
if (-not $RootItem.PSIsContainer -or (($RootItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0)) {
  throw "The handoff root must be a real directory, not a symbolic link or reparse point."
}
$HandoffRoot = (Resolve-Path -LiteralPath $HandoffRoot).Path
$CliPath = (Resolve-Path -LiteralPath $CliPath).Path
if ($ExpectedPinsSha256 -notmatch '^[0-9a-f]{64}$') { throw "A lowercase external pins SHA-256 is required." }

$PinsPath = Join-Path $HandoffRoot "pins.json"
$PinsItem = Get-Item -LiteralPath $PinsPath -Force
if ($PinsItem.PSIsContainer -or (($PinsItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0)) {
  throw "The handoff pins must be a regular file, not a symbolic link or reparse point."
}
$PinsHash = (Get-FileHash -LiteralPath $PinsPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($PinsHash -ne $ExpectedPinsSha256) { throw "Handoff pins do not match the independently supplied digest." }
$Pins = Get-Content -LiteralPath $PinsPath -Raw | ConvertFrom-Json
if ($Pins.schema -ne "veraphify-adopter-handoff/v2" -or $Pins.archive_root -ne "archive") {
  throw "Unsupported adopter handoff schema or archive root."
}
if ($Pins.run.repository -ne $env:GITHUB_REPOSITORY -or
    $Pins.run.run_id -ne $env:GITHUB_RUN_ID -or $Pins.run.attempt -ne $env:GITHUB_RUN_ATTEMPT) {
  throw "Adopter handoff run, repository or attempt does not match this Windows replay."
}
if ($Pins.run.workflow_sha -ne $env:GITHUB_WORKFLOW_SHA -or $Pins.run.product_sha -ne $env:VERAPHIFY_PRODUCT_SHA) {
  throw "Adopter handoff workflow or product commit does not match this candidate."
}
$ArchiveRoot = Join-Path $HandoffRoot $Pins.archive_root
if ($Pins.version_archives.Count -ne 2 -or $Pins.snapshots.Count -ne 1) {
  throw "Unexpected adopter archive or snapshot count."
}
$Results = [System.Collections.Generic.List[object]]::new()

function Get-PinnedFile {
  param([string]$RelativePath, [string]$Pattern)
  if ([string]::IsNullOrWhiteSpace($RelativePath) -or $RelativePath -notmatch $Pattern -or
      $RelativePath.Contains("..") -or $RelativePath.Contains([char]92) -or $RelativePath.Contains(":")) {
    throw "Unsafe handoff path: $RelativePath"
  }
  $Parts = $RelativePath.Split("/")
  $Current = $HandoffRoot
  for ($Index = 0; $Index -lt $Parts.Count; $Index++) {
    $Current = Join-Path $Current $Parts[$Index]
    $Item = Get-Item -LiteralPath $Current -Force
    if (($Item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
      throw "Symbolic links and reparse points are not allowed in handoff paths: $RelativePath"
    }
    if ($Index -lt ($Parts.Count - 1) -and -not $Item.PSIsContainer) {
      throw "Handoff path parent is not a directory: $RelativePath"
    }
    if ($Index -eq ($Parts.Count - 1) -and $Item.PSIsContainer) {
      throw "Handoff path must identify a regular file: $RelativePath"
    }
  }
  $Candidate = Join-Path $HandoffRoot ($RelativePath.Replace("/", [IO.Path]::DirectorySeparatorChar))
  $Resolved = (Resolve-Path -LiteralPath $Candidate).Path
  $RootPrefix = $HandoffRoot.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
  if (-not $Resolved.StartsWith($RootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Handoff path escapes the packet root: $RelativePath"
  }
  return $Resolved
}
function Assert-FileHash {
  param([string]$Path, [string]$Expected, [string]$Label)
  $Actual = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($Actual -ne $Expected) { throw "Independent SHA-256 mismatch: $Label" }
  return $Actual
}

function Invoke-JsonCli {
  param([string[]]$Arguments)
  $Output = & node $CliPath @Arguments
  if ($LASTEXITCODE -ne 0) { throw "Veraphify command failed: $($Arguments -join ' ')" }
  return (($Output -join [Environment]::NewLine) | ConvertFrom-Json)
}

function Assert-TestedByAnchors {
  param($Navigate, $Manifest, $ArchiveEntry, [string]$FeatureId, [string]$Label)
  $Feature = $Manifest.features | Where-Object { $_.id -eq $FeatureId }
  if (-not $Feature) { throw "$Label manifest feature is missing." }
  $Expected = @($Feature.tested_by)
  $Edges = @($Navigate.relationships | Where-Object { $_.relation -eq "tested_by" })
  if ($Edges.Count -ne $Expected.Count) { throw "$Label tested_by relationship count mismatch." }
  foreach ($ExpectedItem in $Expected) {
    $BlobPair = $ArchiveEntry.blobs | Where-Object { $_[0] -eq $ExpectedItem.path } | Select-Object -First 1
    if (-not $BlobPair) { throw "$Label source blob is missing: $($ExpectedItem.path)" }
    $SourceLines = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($BlobPair[1])) -split "\r?\n"
    $Matches = @($Edges | Where-Object {
      $_.citation.path -eq $ExpectedItem.path -and
      $_.citation.line -ge 1 -and $_.citation.line -le $SourceLines.Count -and
      $SourceLines[$_.citation.line - 1].Contains($ExpectedItem.anchor)
    })
    if ($Matches.Count -ne 1) { throw "$Label citation did not resolve to exactly one tested_by anchor: $($ExpectedItem.path)" }
  }
}

$TargetsPath = Get-PinnedFile "manifests/targets.json" '^manifests/targets\.json$'
$Targets = Get-Content -LiteralPath $TargetsPath -Raw | ConvertFrom-Json
$Release = $Pins.provenistem_release
$Prov = $Pins.version_archives | Where-Object { $_.id -eq "provenistem" }
$Arch17 = $Pins.version_archives | Where-Object { $_.id -eq "arch-v0.0.1.7" }
$Arch18 = $Pins.snapshots | Where-Object { $_.id -eq "arch-v0.0.1.8" }
if (-not $Prov -or -not $Arch17 -or -not $Arch18) { throw "Required exact adopter identities are missing from pins." }

if ($Release.repository -ne $Prov.project -or $Release.version -ne $Prov.version -or
    $Release.source_commit -ne $Prov.source -or $Release.profile -ne "full") {
  throw "Provenistem release report does not match the pinned archive identity."
}
if ($Release.source_commit -ne $Targets.provenistem.source_commit -or
    $Release.distribution_manifest_sha256 -ne $Targets.provenistem.distribution_manifest_sha256 -or
    $Release.distribution_manifest_git_blob -ne $Targets.provenistem.distribution_manifest_git_blob -or
    $Release.full_asset_name -ne $Targets.provenistem.full_asset.name -or
    $Release.full_asset_sha256 -ne $Targets.provenistem.full_asset.sha256 -or
    $Release.full_asset_bytes -ne $Targets.provenistem.full_asset.size -or
    $Release.sha256sums_asset_sha256 -ne $Targets.provenistem.sha256sums_asset.sha256 -or
    $Release.preparation_receipt_asset_sha256 -ne $Targets.provenistem.preparation_receipt_asset.sha256 -or
    $Release.basic_asset_sha256 -ne $Targets.provenistem.basic_asset.sha256 -or
    $Release.tools_asset_sha256 -ne $Targets.provenistem.tools_asset.sha256) {
  throw "Provenistem source, release assets or distribution manifest differ from the adopter target pins."
}
$FullZip = Get-PinnedFile $Release.full_asset_file '^source-assets/[A-Za-z0-9._-]+\.zip$'
$SumsFile = Get-PinnedFile $Release.sha256sums_asset_file '^source-assets/SHA256SUMS$'
$ReceiptFile = Get-PinnedFile $Release.preparation_receipt_asset_file '^source-assets/PREPARATION-RECEIPT\.json$'
$ManifestFile = Get-PinnedFile $Release.distribution_manifest_file '^source-assets/DISTRIBUTION-MANIFEST\.json$'
[void](Assert-FileHash $FullZip $Release.full_asset_sha256 "Provenistem Full ZIP")
[void](Assert-FileHash $SumsFile $Release.sha256sums_asset_sha256 "Provenistem SHA256SUMS")
[void](Assert-FileHash $ReceiptFile $Release.preparation_receipt_asset_sha256 "Provenistem preparation receipt")
[void](Assert-FileHash $ManifestFile $Release.distribution_manifest_sha256 "Provenistem distribution manifest")
if ((Get-Item -LiteralPath $FullZip).Length -ne $Release.full_asset_bytes) {
  throw "Provenistem Full ZIP byte size mismatch."
}
$SumsLines = @(Get-Content -LiteralPath $SumsFile)
$ExpectedSums = @(
  @{ name = $Targets.provenistem.basic_asset.name; sha = $Targets.provenistem.basic_asset.sha256 },
  @{ name = $Targets.provenistem.tools_asset.name; sha = $Targets.provenistem.tools_asset.sha256 },
  @{ name = $Targets.provenistem.full_asset.name; sha = $Targets.provenistem.full_asset.sha256 }
)
foreach ($Asset in $ExpectedSums) {
  if ($SumsLines -notcontains ($Asset.sha + "  " + $Asset.name)) {
    throw "SHA256SUMS is missing an exact pinned asset line: $($Asset.name)"
  }
}
$Receipt = Get-Content -LiteralPath $ReceiptFile -Raw | ConvertFrom-Json
if ($Receipt.version -ne $Release.version -or $Receipt.source_commit -ne $Release.source_commit -or
    $Receipt.package_tree -ne $Release.package_tree -or $Receipt.manifest_sha256 -ne $Release.distribution_manifest_sha256) {
  throw "Provenistem preparation receipt identity mismatch."
}
if ($Receipt.distribution_authority -ne "NOT_ASSERTED") {
  throw "Preparation receipt authority semantics were changed or overstated."
}
$ReceiptFullDigest = $Receipt.archives.PSObject.Properties[$Release.full_asset_name].Value
if ($ReceiptFullDigest -ne $Release.full_asset_sha256) { throw "Preparation receipt does not pin the exact Full ZIP bytes." }
if ($Release.manifest_file_count -ne 34 -or $Release.full_package_file_count -ne 35 -or
    $Release.adoption_plan -ne "NEW_DESTINATION" -or $Release.adoption_plan_writes -ne $false -or
    $Release.adoption_plan_entries -ne 35 -or $Release.package_tests -ne "passed") {
  throw "Provenistem full distribution qualification report is incomplete."
}
$Results.Add([pscustomobject]@{
  id = "provenistem-v0.0.2.32-full-distribution"
  source = $Release.source_commit
  manifest_sha256 = $Release.distribution_manifest_sha256
  full_asset_sha256 = $Release.full_asset_sha256
  result = "passed"
})

foreach ($Entry in $Pins.version_archives) {
  $ArchiveFile = Get-PinnedFile $Entry.archive_file '^archive/[0-9a-f]{64}\.json$'
  $ActualHash = Assert-FileHash $ArchiveFile $Entry.archive_sha256 $Entry.id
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
  $SnapshotFile = Get-PinnedFile $Entry.snapshot_file '^archive/development-v1/[0-9a-f]{64}/[0-9a-f]{40}\.json$'
  $ActualHash = Assert-FileHash $SnapshotFile $Entry.snapshot_sha256 $Entry.id
  $Verification = Invoke-JsonCli -Arguments @(
    "snapshot", "verify", "--archive", $ArchiveRoot, "--project", $Entry.project,
    "--version", $Entry.version, "--source", $Entry.source,
    "--snapshot-sha256", $Entry.snapshot_sha256
  )
  if ($Verification.verification -ne "source_and_snapshot_pinned") { throw "Snapshot source and digest pins did not both verify" }
  if ($Verification.status -ne "development_only") { throw "Veraphify .1.8 snapshot must remain a development-only archive record" }
  if ($Verification.provenance -ne "caller_supplied_capture_not_ci_attestation") { throw "Snapshot provenance was overstated" }
  if ($Verification.tree_verification -ne "recorded_only") { throw "Snapshot tree verification was overstated" }
  $SnapshotEnvelope = Get-Content -LiteralPath $SnapshotFile -Raw | ConvertFrom-Json
  if ($SnapshotEnvelope.capture.repository -ne $env:GITHUB_REPOSITORY -or
      $SnapshotEnvelope.capture.run_id -ne $env:GITHUB_RUN_ID -or
      $SnapshotEnvelope.capture.attempt -ne $env:GITHUB_RUN_ATTEMPT -or
      $SnapshotEnvelope.capture.workflow_sha -ne $env:GITHUB_WORKFLOW_SHA -or
      $SnapshotEnvelope.capture.run_source -ne $Entry.source -or
      $SnapshotEnvelope.capture.artifact_id -ne $null -or $SnapshotEnvelope.association -ne $null) {
    throw "Snapshot capture provenance does not match this exact run and source."
  }
  $Results.Add([pscustomobject]@{
    id = $Entry.id
    snapshot_sha256 = $ActualHash
    verification = $Verification.verification
    status = $Verification.status
    provenance = $Verification.provenance
    tree_verification = $Verification.tree_verification
    result = "passed"
  })
}

$IdentityJson = ConvertTo-Json -InputObject @($Arch17.project.ToLowerInvariant(), $Arch18.version) -Compress
$IdentityBucket = [Convert]::ToHexString([System.Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($IdentityJson))).ToLowerInvariant()
if (Test-Path -LiteralPath (Join-Path $ArchiveRoot ($IdentityBucket + ".json"))) {
  throw "A.R.C.H .1.8 was incorrectly written as a regular version archive."
}

$BranchObservationPath = Get-PinnedFile $Pins.arch_development_branch_observation.report_file '^reports/arch-development-branch-observation\.json$'
$BranchObservationHash = Assert-FileHash $BranchObservationPath $Pins.arch_development_branch_observation.report_sha256 "A.R.C.H development branch observation"
$BranchObservation = Get-Content -LiteralPath $BranchObservationPath -Raw | ConvertFrom-Json
if ($Targets.schema -ne "veraphify-adopter-targets/v2" -or
    $Targets.arch.development.status -ne "unreleased_candidate" -or
    $Targets.arch.main_candidate.status -ne "unreleased_candidate" -or
    $BranchObservation.schema -ne "veraphify-arch-branch-observation/v2" -or
    $BranchObservation.repository -ne $Targets.arch.repository -or
    $BranchObservation.integrated_source_branch -ne $Targets.arch.integrated.source_branch -or
    $BranchObservation.integrated_source_commit -ne $Arch17.source -or
    $BranchObservation.integrated_source_branch_head -ne $Arch17.source -or
    $BranchObservation.integrated_source_is_ancestor_of_main -ne $true -or
    $BranchObservation.development_branch -ne $Targets.arch.development.branch -or
    $BranchObservation.development_branch_version -ne $Targets.arch.development.version -or
    $BranchObservation.pinned_snapshot_source -ne $Arch18.source -or
    $BranchObservation.observed_development_head -ne $Pins.arch_development_branch_observation.observed_development_head -or
    $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head -ne $true -or
    $BranchObservation.pinned_snapshot_source_is_ancestor_of_main -ne $true -or
    $BranchObservation.main_branch -ne $Targets.arch.main_candidate.branch -or
    $BranchObservation.observed_main_head -ne $Pins.arch_development_branch_observation.observed_main_head -or
    $BranchObservation.main_version -ne $Targets.arch.main_candidate.version -or
    $BranchObservation.main_readme_marks_unreleased -ne $true -or
    $BranchObservation.main_contains_integrated_source -ne $true -or
    $BranchObservation.main_contains_pinned_snapshot_source -ne $true -or
    $BranchObservation.installed_product_branch -ne $Targets.arch.workspace_observation.branch -or
    $BranchObservation.installed_product_branch_head -ne $Targets.arch.workspace_observation.observation_commit -or
    $BranchObservation.installed_product_version -ne $Targets.arch.integrated.version -or
    $BranchObservation.installed_product_source -ne $Targets.arch.integrated.source_commit -or
    $BranchObservation.snapshot_uses_exact_pinned_source_not_branch_head -ne $true) {
  throw "A.R.C.H installed .1.7, unreleased .1.8 candidate and branch ancestry evidence mismatch."
}
$ReconstructionPath = Get-PinnedFile $Pins.reconstruction_boundaries.report_file '^reports/reconstruction-boundaries\.json
  observed_branch_head = $BranchObservation.observed_development_head
  pinned_snapshot_source = $BranchObservation.pinned_snapshot_source
  pinned_source_is_ancestor = $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head
  pinned_source_is_ancestor_of_main = $BranchObservation.pinned_snapshot_source_is_ancestor_of_main
  main_head = $BranchObservation.observed_main_head
  main_version = $BranchObservation.main_version
  main_readme_marks_unreleased = $BranchObservation.main_readme_marks_unreleased
  installed_product_branch = $BranchObservation.installed_product_branch
  installed_product_branch_head = $BranchObservation.installed_product_branch_head
  installed_product_version = $BranchObservation.installed_product_version
  result = "passed"
})

$ImmutabilityPath = Get-PinnedFile $Pins.archive_immutability.report_file '^reports/archive-immutability\.json$'
$ImmutabilityHash = Assert-FileHash $ImmutabilityPath $Pins.archive_immutability.report_sha256 "archive immutability report"
$Immutability = Get-Content -LiteralPath $ImmutabilityPath -Raw | ConvertFrom-Json
if ($Immutability.provenistem.after_initial_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_7_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_8_snapshot -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_7_import -ne $true -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot -ne $true -or
    $Immutability.arch_v0_0_1_7.after_initial_import -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot -ne $true) {
  throw "Historical archive bytes changed during later imports or snapshot creation."
}
$Results.Add([pscustomobject]@{
  id = "append-only-archive-immutability"
  provenistem_archive_sha256 = $Prov.archive_sha256
  arch_v0_0_1_7_archive_sha256 = $Arch17.archive_sha256
  result = "passed"
})

$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object {
  $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation"
})) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Get-PinnedFile $Pins.workspace_observation.record_file '^reports/arch-workspace-observation\.json$'
$WorkspaceHash = Assert-FileHash $WorkspaceRecordPath $Pins.workspace_observation.record_sha256 "A.R.C.H workspace observation"
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31 -or $Workspace.counts.branch_records -ne 35 -or
    $Workspace.counts.history_events -ne 175 -or $Workspace.counts.operation_requests -ne 116 -or
    $Workspace.counts.operation_receipts -ne 117 -or $Workspace.counts.participating -ne 4 -or
    $Workspace.counts.not_participating -ne 0) {
  throw "Saved workspace observation counts changed."
}
if ($Workspace.coverage -ne "complete" -or $Workspace.freshness -ne "fresh" -or
    $Workspace.observation_mode -ne "manual" -or $Workspace.host_schedule_activation -ne "unverified" -or
    $Workspace.pending_operations -ne 0) {
  throw "Saved workspace observation semantics changed."
}
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not ($ProvLookup.citations | Where-Object { $_.path -eq "packages/provenistem/tools/adopter.py" })) {
  throw "Windows Provenistem lookup did not return the exact adopter implementation citation."
}
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not ($ArchLookup.citations | Where-Object { $_.path -eq "distribution/tools/arch_core.py" })) {
  throw "Windows A.R.C.H lookup did not return the exact workspace implementation citation."
}

$ProvManifestPath = Get-PinnedFile "manifests/provenistem-v0.0.2.32.json" '^manifests/provenistem-v0\.0\.2\.32\.json
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ReconstructionHash = Assert-FileHash $ReconstructionPath $Pins.reconstruction_boundaries.report_sha256 "reconstruction boundary report"
$Reconstruction = Get-Content -LiteralPath $ReconstructionPath -Raw | ConvertFrom-Json
if ($Reconstruction.schema -ne "veraphify-reconstruction-boundaries/v1" -or
    $Reconstruction.run.repository -ne $Pins.run.repository -or
    $Reconstruction.run.run_id -ne $Pins.run.run_id -or
    $Reconstruction.run.attempt -ne $Pins.run.attempt -or
    $Reconstruction.run.workflow_sha -ne $Pins.run.workflow_sha -or
    $Reconstruction.run.product_sha -ne $Pins.run.product_sha -or
    $Reconstruction.source_pins.provenistem.source_commit -ne $Prov.source -or
    $Reconstruction.source_pins.arch_v0_0_1_7.source_commit -ne $Arch17.source -or
    $Reconstruction.source_pins.arch_v0_0_1_8_snapshot.source_commit -ne $Arch18.source -or
    $Reconstruction.observed_branch_heads.arch_main -ne $BranchObservation.observed_main_head -or
    $Reconstruction.observed_branch_heads.arch_development -ne $BranchObservation.observed_development_head -or
    $Reconstruction.replay_contract.prior_actions_artifact_required -ne $false -or
    $Reconstruction.replay_contract.prior_packet_required -ne $false -or
    $Reconstruction.replay_contract.regenerate_from_pinned_public_sources -ne $true -or
    $Reconstruction.replay_contract.fresh_external_pins_sha256_required -ne $true -or
    $Reconstruction.replay_contract.offline_replay_requires_network -ne $false -or
    $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed -ne $false -or
    $Reconstruction.replay_contract.original_actions_run_attestation_reconstructed -ne $false) {
  throw "Reconstruction boundary report overstated reproducibility or changed exact source pins."
}
if (-not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*snapshot capture envelope*" }) -or
    -not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*artifact ZIP*" })) {
  throw "Reconstruction report omitted run-specific evidence boundaries."
}
$Results.Add([pscustomobject]@{
  id = "reconstruction-boundaries"
  prior_actions_artifact_required = $Reconstruction.replay_contract.prior_actions_artifact_required
  original_snapshot_capture_event_reconstructed = $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed
  fresh_external_pins_sha256_required = $Reconstruction.replay_contract.fresh_external_pins_sha256_required
  result = "passed"
})

$Results.Add([pscustomobject]@{
  id = "arch-development-branch-source-pin"
  observed_branch_head = $BranchObservation.observed_development_head
  pinned_snapshot_source = $BranchObservation.pinned_snapshot_source
  pinned_source_is_ancestor = $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head
  pinned_source_is_ancestor_of_main = $BranchObservation.pinned_snapshot_source_is_ancestor_of_main
  main_head = $BranchObservation.observed_main_head
  main_version = $BranchObservation.main_version
  main_readme_marks_unreleased = $BranchObservation.main_readme_marks_unreleased
  installed_product_branch = $BranchObservation.installed_product_branch
  installed_product_branch_head = $BranchObservation.installed_product_branch_head
  installed_product_version = $BranchObservation.installed_product_version
  result = "passed"
})

$ImmutabilityPath = Get-PinnedFile $Pins.archive_immutability.report_file '^reports/archive-immutability\.json$'
$ImmutabilityHash = Assert-FileHash $ImmutabilityPath $Pins.archive_immutability.report_sha256 "archive immutability report"
$Immutability = Get-Content -LiteralPath $ImmutabilityPath -Raw | ConvertFrom-Json
if ($Immutability.provenistem.after_initial_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_7_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_8_snapshot -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_7_import -ne $true -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot -ne $true -or
    $Immutability.arch_v0_0_1_7.after_initial_import -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot -ne $true) {
  throw "Historical archive bytes changed during later imports or snapshot creation."
}
$Results.Add([pscustomobject]@{
  id = "append-only-archive-immutability"
  provenistem_archive_sha256 = $Prov.archive_sha256
  arch_v0_0_1_7_archive_sha256 = $Arch17.archive_sha256
  result = "passed"
})

$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object {
  $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation"
})) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Get-PinnedFile $Pins.workspace_observation.record_file '^reports/arch-workspace-observation\.json$'
$WorkspaceHash = Assert-FileHash $WorkspaceRecordPath $Pins.workspace_observation.record_sha256 "A.R.C.H workspace observation"
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31 -or $Workspace.counts.branch_records -ne 35 -or
    $Workspace.counts.history_events -ne 175 -or $Workspace.counts.operation_requests -ne 116 -or
    $Workspace.counts.operation_receipts -ne 117 -or $Workspace.counts.participating -ne 4 -or
    $Workspace.counts.not_participating -ne 0) {
  throw "Saved workspace observation counts changed."
}
if ($Workspace.coverage -ne "complete" -or $Workspace.freshness -ne "fresh" -or
    $Workspace.observation_mode -ne "manual" -or $Workspace.host_schedule_activation -ne "unverified" -or
    $Workspace.pending_operations -ne 0) {
  throw "Saved workspace observation semantics changed."
}
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not ($ProvLookup.citations | Where-Object { $_.path -eq "packages/provenistem/tools/adopter.py" })) {
  throw "Windows Provenistem lookup did not return the exact adopter implementation citation."
}
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not ($ArchLookup.citations | Where-Object { $_.path -eq "distribution/tools/arch_core.py" })) {
  throw "Windows A.R.C.H lookup did not return the exact workspace implementation citation."
}

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$Arch17ManifestPath = Get-PinnedFile "manifests/arch-v0.0.1.7.json" '^manifests/arch-v0\.0\.1\.7\.json
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ReconstructionHash = Assert-FileHash $ReconstructionPath $Pins.reconstruction_boundaries.report_sha256 "reconstruction boundary report"
$Reconstruction = Get-Content -LiteralPath $ReconstructionPath -Raw | ConvertFrom-Json
if ($Reconstruction.schema -ne "veraphify-reconstruction-boundaries/v1" -or
    $Reconstruction.run.repository -ne $Pins.run.repository -or
    $Reconstruction.run.run_id -ne $Pins.run.run_id -or
    $Reconstruction.run.attempt -ne $Pins.run.attempt -or
    $Reconstruction.run.workflow_sha -ne $Pins.run.workflow_sha -or
    $Reconstruction.run.product_sha -ne $Pins.run.product_sha -or
    $Reconstruction.source_pins.provenistem.source_commit -ne $Prov.source -or
    $Reconstruction.source_pins.arch_v0_0_1_7.source_commit -ne $Arch17.source -or
    $Reconstruction.source_pins.arch_v0_0_1_8_snapshot.source_commit -ne $Arch18.source -or
    $Reconstruction.observed_branch_heads.arch_main -ne $BranchObservation.observed_main_head -or
    $Reconstruction.observed_branch_heads.arch_development -ne $BranchObservation.observed_development_head -or
    $Reconstruction.replay_contract.prior_actions_artifact_required -ne $false -or
    $Reconstruction.replay_contract.prior_packet_required -ne $false -or
    $Reconstruction.replay_contract.regenerate_from_pinned_public_sources -ne $true -or
    $Reconstruction.replay_contract.fresh_external_pins_sha256_required -ne $true -or
    $Reconstruction.replay_contract.offline_replay_requires_network -ne $false -or
    $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed -ne $false -or
    $Reconstruction.replay_contract.original_actions_run_attestation_reconstructed -ne $false) {
  throw "Reconstruction boundary report overstated reproducibility or changed exact source pins."
}
if (-not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*snapshot capture envelope*" }) -or
    -not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*artifact ZIP*" })) {
  throw "Reconstruction report omitted run-specific evidence boundaries."
}
$Results.Add([pscustomobject]@{
  id = "reconstruction-boundaries"
  prior_actions_artifact_required = $Reconstruction.replay_contract.prior_actions_artifact_required
  original_snapshot_capture_event_reconstructed = $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed
  fresh_external_pins_sha256_required = $Reconstruction.replay_contract.fresh_external_pins_sha256_required
  result = "passed"
})

$Results.Add([pscustomobject]@{
  id = "arch-development-branch-source-pin"
  observed_branch_head = $BranchObservation.observed_development_head
  pinned_snapshot_source = $BranchObservation.pinned_snapshot_source
  pinned_source_is_ancestor = $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head
  pinned_source_is_ancestor_of_main = $BranchObservation.pinned_snapshot_source_is_ancestor_of_main
  main_head = $BranchObservation.observed_main_head
  main_version = $BranchObservation.main_version
  main_readme_marks_unreleased = $BranchObservation.main_readme_marks_unreleased
  installed_product_branch = $BranchObservation.installed_product_branch
  installed_product_branch_head = $BranchObservation.installed_product_branch_head
  installed_product_version = $BranchObservation.installed_product_version
  result = "passed"
})

$ImmutabilityPath = Get-PinnedFile $Pins.archive_immutability.report_file '^reports/archive-immutability\.json$'
$ImmutabilityHash = Assert-FileHash $ImmutabilityPath $Pins.archive_immutability.report_sha256 "archive immutability report"
$Immutability = Get-Content -LiteralPath $ImmutabilityPath -Raw | ConvertFrom-Json
if ($Immutability.provenistem.after_initial_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_7_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_8_snapshot -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_7_import -ne $true -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot -ne $true -or
    $Immutability.arch_v0_0_1_7.after_initial_import -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot -ne $true) {
  throw "Historical archive bytes changed during later imports or snapshot creation."
}
$Results.Add([pscustomobject]@{
  id = "append-only-archive-immutability"
  provenistem_archive_sha256 = $Prov.archive_sha256
  arch_v0_0_1_7_archive_sha256 = $Arch17.archive_sha256
  result = "passed"
})

$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object {
  $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation"
})) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Get-PinnedFile $Pins.workspace_observation.record_file '^reports/arch-workspace-observation\.json$'
$WorkspaceHash = Assert-FileHash $WorkspaceRecordPath $Pins.workspace_observation.record_sha256 "A.R.C.H workspace observation"
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31 -or $Workspace.counts.branch_records -ne 35 -or
    $Workspace.counts.history_events -ne 175 -or $Workspace.counts.operation_requests -ne 116 -or
    $Workspace.counts.operation_receipts -ne 117 -or $Workspace.counts.participating -ne 4 -or
    $Workspace.counts.not_participating -ne 0) {
  throw "Saved workspace observation counts changed."
}
if ($Workspace.coverage -ne "complete" -or $Workspace.freshness -ne "fresh" -or
    $Workspace.observation_mode -ne "manual" -or $Workspace.host_schedule_activation -ne "unverified" -or
    $Workspace.pending_operations -ne 0) {
  throw "Saved workspace observation semantics changed."
}
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not ($ProvLookup.citations | Where-Object { $_.path -eq "packages/provenistem/tools/adopter.py" })) {
  throw "Windows Provenistem lookup did not return the exact adopter implementation citation."
}
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not ($ArchLookup.citations | Where-Object { $_.path -eq "distribution/tools/arch_core.py" })) {
  throw "Windows A.R.C.H lookup did not return the exact workspace implementation citation."
}

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$Arch18ManifestPath = Get-PinnedFile "manifests/arch-v0.0.1.8.json" '^manifests/arch-v0\.0\.1\.8\.json
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ReconstructionHash = Assert-FileHash $ReconstructionPath $Pins.reconstruction_boundaries.report_sha256 "reconstruction boundary report"
$Reconstruction = Get-Content -LiteralPath $ReconstructionPath -Raw | ConvertFrom-Json
if ($Reconstruction.schema -ne "veraphify-reconstruction-boundaries/v1" -or
    $Reconstruction.run.repository -ne $Pins.run.repository -or
    $Reconstruction.run.run_id -ne $Pins.run.run_id -or
    $Reconstruction.run.attempt -ne $Pins.run.attempt -or
    $Reconstruction.run.workflow_sha -ne $Pins.run.workflow_sha -or
    $Reconstruction.run.product_sha -ne $Pins.run.product_sha -or
    $Reconstruction.source_pins.provenistem.source_commit -ne $Prov.source -or
    $Reconstruction.source_pins.arch_v0_0_1_7.source_commit -ne $Arch17.source -or
    $Reconstruction.source_pins.arch_v0_0_1_8_snapshot.source_commit -ne $Arch18.source -or
    $Reconstruction.observed_branch_heads.arch_main -ne $BranchObservation.observed_main_head -or
    $Reconstruction.observed_branch_heads.arch_development -ne $BranchObservation.observed_development_head -or
    $Reconstruction.replay_contract.prior_actions_artifact_required -ne $false -or
    $Reconstruction.replay_contract.prior_packet_required -ne $false -or
    $Reconstruction.replay_contract.regenerate_from_pinned_public_sources -ne $true -or
    $Reconstruction.replay_contract.fresh_external_pins_sha256_required -ne $true -or
    $Reconstruction.replay_contract.offline_replay_requires_network -ne $false -or
    $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed -ne $false -or
    $Reconstruction.replay_contract.original_actions_run_attestation_reconstructed -ne $false) {
  throw "Reconstruction boundary report overstated reproducibility or changed exact source pins."
}
if (-not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*snapshot capture envelope*" }) -or
    -not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*artifact ZIP*" })) {
  throw "Reconstruction report omitted run-specific evidence boundaries."
}
$Results.Add([pscustomobject]@{
  id = "reconstruction-boundaries"
  prior_actions_artifact_required = $Reconstruction.replay_contract.prior_actions_artifact_required
  original_snapshot_capture_event_reconstructed = $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed
  fresh_external_pins_sha256_required = $Reconstruction.replay_contract.fresh_external_pins_sha256_required
  result = "passed"
})

$Results.Add([pscustomobject]@{
  id = "arch-development-branch-source-pin"
  observed_branch_head = $BranchObservation.observed_development_head
  pinned_snapshot_source = $BranchObservation.pinned_snapshot_source
  pinned_source_is_ancestor = $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head
  pinned_source_is_ancestor_of_main = $BranchObservation.pinned_snapshot_source_is_ancestor_of_main
  main_head = $BranchObservation.observed_main_head
  main_version = $BranchObservation.main_version
  main_readme_marks_unreleased = $BranchObservation.main_readme_marks_unreleased
  installed_product_branch = $BranchObservation.installed_product_branch
  installed_product_branch_head = $BranchObservation.installed_product_branch_head
  installed_product_version = $BranchObservation.installed_product_version
  result = "passed"
})

$ImmutabilityPath = Get-PinnedFile $Pins.archive_immutability.report_file '^reports/archive-immutability\.json$'
$ImmutabilityHash = Assert-FileHash $ImmutabilityPath $Pins.archive_immutability.report_sha256 "archive immutability report"
$Immutability = Get-Content -LiteralPath $ImmutabilityPath -Raw | ConvertFrom-Json
if ($Immutability.provenistem.after_initial_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_7_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_8_snapshot -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_7_import -ne $true -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot -ne $true -or
    $Immutability.arch_v0_0_1_7.after_initial_import -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot -ne $true) {
  throw "Historical archive bytes changed during later imports or snapshot creation."
}
$Results.Add([pscustomobject]@{
  id = "append-only-archive-immutability"
  provenistem_archive_sha256 = $Prov.archive_sha256
  arch_v0_0_1_7_archive_sha256 = $Arch17.archive_sha256
  result = "passed"
})

$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object {
  $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation"
})) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Get-PinnedFile $Pins.workspace_observation.record_file '^reports/arch-workspace-observation\.json$'
$WorkspaceHash = Assert-FileHash $WorkspaceRecordPath $Pins.workspace_observation.record_sha256 "A.R.C.H workspace observation"
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31 -or $Workspace.counts.branch_records -ne 35 -or
    $Workspace.counts.history_events -ne 175 -or $Workspace.counts.operation_requests -ne 116 -or
    $Workspace.counts.operation_receipts -ne 117 -or $Workspace.counts.participating -ne 4 -or
    $Workspace.counts.not_participating -ne 0) {
  throw "Saved workspace observation counts changed."
}
if ($Workspace.coverage -ne "complete" -or $Workspace.freshness -ne "fresh" -or
    $Workspace.observation_mode -ne "manual" -or $Workspace.host_schedule_activation -ne "unverified" -or
    $Workspace.pending_operations -ne 0) {
  throw "Saved workspace observation semantics changed."
}
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not ($ProvLookup.citations | Where-Object { $_.path -eq "packages/provenistem/tools/adopter.py" })) {
  throw "Windows Provenistem lookup did not return the exact adopter implementation citation."
}
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not ($ArchLookup.citations | Where-Object { $_.path -eq "distribution/tools/arch_core.py" })) {
  throw "Windows A.R.C.H lookup did not return the exact workspace implementation citation."
}

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ProvArchivePath = Get-PinnedFile $Prov.archive_file '^archive/[a-f0-9]{64}\.json
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ReconstructionHash = Assert-FileHash $ReconstructionPath $Pins.reconstruction_boundaries.report_sha256 "reconstruction boundary report"
$Reconstruction = Get-Content -LiteralPath $ReconstructionPath -Raw | ConvertFrom-Json
if ($Reconstruction.schema -ne "veraphify-reconstruction-boundaries/v1" -or
    $Reconstruction.run.repository -ne $Pins.run.repository -or
    $Reconstruction.run.run_id -ne $Pins.run.run_id -or
    $Reconstruction.run.attempt -ne $Pins.run.attempt -or
    $Reconstruction.run.workflow_sha -ne $Pins.run.workflow_sha -or
    $Reconstruction.run.product_sha -ne $Pins.run.product_sha -or
    $Reconstruction.source_pins.provenistem.source_commit -ne $Prov.source -or
    $Reconstruction.source_pins.arch_v0_0_1_7.source_commit -ne $Arch17.source -or
    $Reconstruction.source_pins.arch_v0_0_1_8_snapshot.source_commit -ne $Arch18.source -or
    $Reconstruction.observed_branch_heads.arch_main -ne $BranchObservation.observed_main_head -or
    $Reconstruction.observed_branch_heads.arch_development -ne $BranchObservation.observed_development_head -or
    $Reconstruction.replay_contract.prior_actions_artifact_required -ne $false -or
    $Reconstruction.replay_contract.prior_packet_required -ne $false -or
    $Reconstruction.replay_contract.regenerate_from_pinned_public_sources -ne $true -or
    $Reconstruction.replay_contract.fresh_external_pins_sha256_required -ne $true -or
    $Reconstruction.replay_contract.offline_replay_requires_network -ne $false -or
    $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed -ne $false -or
    $Reconstruction.replay_contract.original_actions_run_attestation_reconstructed -ne $false) {
  throw "Reconstruction boundary report overstated reproducibility or changed exact source pins."
}
if (-not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*snapshot capture envelope*" }) -or
    -not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*artifact ZIP*" })) {
  throw "Reconstruction report omitted run-specific evidence boundaries."
}
$Results.Add([pscustomobject]@{
  id = "reconstruction-boundaries"
  prior_actions_artifact_required = $Reconstruction.replay_contract.prior_actions_artifact_required
  original_snapshot_capture_event_reconstructed = $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed
  fresh_external_pins_sha256_required = $Reconstruction.replay_contract.fresh_external_pins_sha256_required
  result = "passed"
})

$Results.Add([pscustomobject]@{
  id = "arch-development-branch-source-pin"
  observed_branch_head = $BranchObservation.observed_development_head
  pinned_snapshot_source = $BranchObservation.pinned_snapshot_source
  pinned_source_is_ancestor = $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head
  pinned_source_is_ancestor_of_main = $BranchObservation.pinned_snapshot_source_is_ancestor_of_main
  main_head = $BranchObservation.observed_main_head
  main_version = $BranchObservation.main_version
  main_readme_marks_unreleased = $BranchObservation.main_readme_marks_unreleased
  installed_product_branch = $BranchObservation.installed_product_branch
  installed_product_branch_head = $BranchObservation.installed_product_branch_head
  installed_product_version = $BranchObservation.installed_product_version
  result = "passed"
})

$ImmutabilityPath = Get-PinnedFile $Pins.archive_immutability.report_file '^reports/archive-immutability\.json$'
$ImmutabilityHash = Assert-FileHash $ImmutabilityPath $Pins.archive_immutability.report_sha256 "archive immutability report"
$Immutability = Get-Content -LiteralPath $ImmutabilityPath -Raw | ConvertFrom-Json
if ($Immutability.provenistem.after_initial_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_7_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_8_snapshot -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_7_import -ne $true -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot -ne $true -or
    $Immutability.arch_v0_0_1_7.after_initial_import -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot -ne $true) {
  throw "Historical archive bytes changed during later imports or snapshot creation."
}
$Results.Add([pscustomobject]@{
  id = "append-only-archive-immutability"
  provenistem_archive_sha256 = $Prov.archive_sha256
  arch_v0_0_1_7_archive_sha256 = $Arch17.archive_sha256
  result = "passed"
})

$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object {
  $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation"
})) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Get-PinnedFile $Pins.workspace_observation.record_file '^reports/arch-workspace-observation\.json$'
$WorkspaceHash = Assert-FileHash $WorkspaceRecordPath $Pins.workspace_observation.record_sha256 "A.R.C.H workspace observation"
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31 -or $Workspace.counts.branch_records -ne 35 -or
    $Workspace.counts.history_events -ne 175 -or $Workspace.counts.operation_requests -ne 116 -or
    $Workspace.counts.operation_receipts -ne 117 -or $Workspace.counts.participating -ne 4 -or
    $Workspace.counts.not_participating -ne 0) {
  throw "Saved workspace observation counts changed."
}
if ($Workspace.coverage -ne "complete" -or $Workspace.freshness -ne "fresh" -or
    $Workspace.observation_mode -ne "manual" -or $Workspace.host_schedule_activation -ne "unverified" -or
    $Workspace.pending_operations -ne 0) {
  throw "Saved workspace observation semantics changed."
}
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not ($ProvLookup.citations | Where-Object { $_.path -eq "packages/provenistem/tools/adopter.py" })) {
  throw "Windows Provenistem lookup did not return the exact adopter implementation citation."
}
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not ($ArchLookup.citations | Where-Object { $_.path -eq "distribution/tools/arch_core.py" })) {
  throw "Windows A.R.C.H lookup did not return the exact workspace implementation citation."
}

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$Arch17ArchivePath = Get-PinnedFile $Arch17.archive_file '^archive/[a-f0-9]{64}\.json
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ReconstructionHash = Assert-FileHash $ReconstructionPath $Pins.reconstruction_boundaries.report_sha256 "reconstruction boundary report"
$Reconstruction = Get-Content -LiteralPath $ReconstructionPath -Raw | ConvertFrom-Json
if ($Reconstruction.schema -ne "veraphify-reconstruction-boundaries/v1" -or
    $Reconstruction.run.repository -ne $Pins.run.repository -or
    $Reconstruction.run.run_id -ne $Pins.run.run_id -or
    $Reconstruction.run.attempt -ne $Pins.run.attempt -or
    $Reconstruction.run.workflow_sha -ne $Pins.run.workflow_sha -or
    $Reconstruction.run.product_sha -ne $Pins.run.product_sha -or
    $Reconstruction.source_pins.provenistem.source_commit -ne $Prov.source -or
    $Reconstruction.source_pins.arch_v0_0_1_7.source_commit -ne $Arch17.source -or
    $Reconstruction.source_pins.arch_v0_0_1_8_snapshot.source_commit -ne $Arch18.source -or
    $Reconstruction.observed_branch_heads.arch_main -ne $BranchObservation.observed_main_head -or
    $Reconstruction.observed_branch_heads.arch_development -ne $BranchObservation.observed_development_head -or
    $Reconstruction.replay_contract.prior_actions_artifact_required -ne $false -or
    $Reconstruction.replay_contract.prior_packet_required -ne $false -or
    $Reconstruction.replay_contract.regenerate_from_pinned_public_sources -ne $true -or
    $Reconstruction.replay_contract.fresh_external_pins_sha256_required -ne $true -or
    $Reconstruction.replay_contract.offline_replay_requires_network -ne $false -or
    $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed -ne $false -or
    $Reconstruction.replay_contract.original_actions_run_attestation_reconstructed -ne $false) {
  throw "Reconstruction boundary report overstated reproducibility or changed exact source pins."
}
if (-not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*snapshot capture envelope*" }) -or
    -not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*artifact ZIP*" })) {
  throw "Reconstruction report omitted run-specific evidence boundaries."
}
$Results.Add([pscustomobject]@{
  id = "reconstruction-boundaries"
  prior_actions_artifact_required = $Reconstruction.replay_contract.prior_actions_artifact_required
  original_snapshot_capture_event_reconstructed = $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed
  fresh_external_pins_sha256_required = $Reconstruction.replay_contract.fresh_external_pins_sha256_required
  result = "passed"
})

$Results.Add([pscustomobject]@{
  id = "arch-development-branch-source-pin"
  observed_branch_head = $BranchObservation.observed_development_head
  pinned_snapshot_source = $BranchObservation.pinned_snapshot_source
  pinned_source_is_ancestor = $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head
  pinned_source_is_ancestor_of_main = $BranchObservation.pinned_snapshot_source_is_ancestor_of_main
  main_head = $BranchObservation.observed_main_head
  main_version = $BranchObservation.main_version
  main_readme_marks_unreleased = $BranchObservation.main_readme_marks_unreleased
  installed_product_branch = $BranchObservation.installed_product_branch
  installed_product_branch_head = $BranchObservation.installed_product_branch_head
  installed_product_version = $BranchObservation.installed_product_version
  result = "passed"
})

$ImmutabilityPath = Get-PinnedFile $Pins.archive_immutability.report_file '^reports/archive-immutability\.json$'
$ImmutabilityHash = Assert-FileHash $ImmutabilityPath $Pins.archive_immutability.report_sha256 "archive immutability report"
$Immutability = Get-Content -LiteralPath $ImmutabilityPath -Raw | ConvertFrom-Json
if ($Immutability.provenistem.after_initial_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_7_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_8_snapshot -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_7_import -ne $true -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot -ne $true -or
    $Immutability.arch_v0_0_1_7.after_initial_import -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot -ne $true) {
  throw "Historical archive bytes changed during later imports or snapshot creation."
}
$Results.Add([pscustomobject]@{
  id = "append-only-archive-immutability"
  provenistem_archive_sha256 = $Prov.archive_sha256
  arch_v0_0_1_7_archive_sha256 = $Arch17.archive_sha256
  result = "passed"
})

$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object {
  $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation"
})) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Get-PinnedFile $Pins.workspace_observation.record_file '^reports/arch-workspace-observation\.json$'
$WorkspaceHash = Assert-FileHash $WorkspaceRecordPath $Pins.workspace_observation.record_sha256 "A.R.C.H workspace observation"
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31 -or $Workspace.counts.branch_records -ne 35 -or
    $Workspace.counts.history_events -ne 175 -or $Workspace.counts.operation_requests -ne 116 -or
    $Workspace.counts.operation_receipts -ne 117 -or $Workspace.counts.participating -ne 4 -or
    $Workspace.counts.not_participating -ne 0) {
  throw "Saved workspace observation counts changed."
}
if ($Workspace.coverage -ne "complete" -or $Workspace.freshness -ne "fresh" -or
    $Workspace.observation_mode -ne "manual" -or $Workspace.host_schedule_activation -ne "unverified" -or
    $Workspace.pending_operations -ne 0) {
  throw "Saved workspace observation semantics changed."
}
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not ($ProvLookup.citations | Where-Object { $_.path -eq "packages/provenistem/tools/adopter.py" })) {
  throw "Windows Provenistem lookup did not return the exact adopter implementation citation."
}
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not ($ArchLookup.citations | Where-Object { $_.path -eq "distribution/tools/arch_core.py" })) {
  throw "Windows A.R.C.H lookup did not return the exact workspace implementation citation."
}

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$Arch18ArchivePath = Get-PinnedFile $Arch18.snapshot_file '^archive/development-v1/[a-f0-9]{64}/[a-f0-9]{40}\.json
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ReconstructionHash = Assert-FileHash $ReconstructionPath $Pins.reconstruction_boundaries.report_sha256 "reconstruction boundary report"
$Reconstruction = Get-Content -LiteralPath $ReconstructionPath -Raw | ConvertFrom-Json
if ($Reconstruction.schema -ne "veraphify-reconstruction-boundaries/v1" -or
    $Reconstruction.run.repository -ne $Pins.run.repository -or
    $Reconstruction.run.run_id -ne $Pins.run.run_id -or
    $Reconstruction.run.attempt -ne $Pins.run.attempt -or
    $Reconstruction.run.workflow_sha -ne $Pins.run.workflow_sha -or
    $Reconstruction.run.product_sha -ne $Pins.run.product_sha -or
    $Reconstruction.source_pins.provenistem.source_commit -ne $Prov.source -or
    $Reconstruction.source_pins.arch_v0_0_1_7.source_commit -ne $Arch17.source -or
    $Reconstruction.source_pins.arch_v0_0_1_8_snapshot.source_commit -ne $Arch18.source -or
    $Reconstruction.observed_branch_heads.arch_main -ne $BranchObservation.observed_main_head -or
    $Reconstruction.observed_branch_heads.arch_development -ne $BranchObservation.observed_development_head -or
    $Reconstruction.replay_contract.prior_actions_artifact_required -ne $false -or
    $Reconstruction.replay_contract.prior_packet_required -ne $false -or
    $Reconstruction.replay_contract.regenerate_from_pinned_public_sources -ne $true -or
    $Reconstruction.replay_contract.fresh_external_pins_sha256_required -ne $true -or
    $Reconstruction.replay_contract.offline_replay_requires_network -ne $false -or
    $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed -ne $false -or
    $Reconstruction.replay_contract.original_actions_run_attestation_reconstructed -ne $false) {
  throw "Reconstruction boundary report overstated reproducibility or changed exact source pins."
}
if (-not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*snapshot capture envelope*" }) -or
    -not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*artifact ZIP*" })) {
  throw "Reconstruction report omitted run-specific evidence boundaries."
}
$Results.Add([pscustomobject]@{
  id = "reconstruction-boundaries"
  prior_actions_artifact_required = $Reconstruction.replay_contract.prior_actions_artifact_required
  original_snapshot_capture_event_reconstructed = $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed
  fresh_external_pins_sha256_required = $Reconstruction.replay_contract.fresh_external_pins_sha256_required
  result = "passed"
})

$Results.Add([pscustomobject]@{
  id = "arch-development-branch-source-pin"
  observed_branch_head = $BranchObservation.observed_development_head
  pinned_snapshot_source = $BranchObservation.pinned_snapshot_source
  pinned_source_is_ancestor = $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head
  pinned_source_is_ancestor_of_main = $BranchObservation.pinned_snapshot_source_is_ancestor_of_main
  main_head = $BranchObservation.observed_main_head
  main_version = $BranchObservation.main_version
  main_readme_marks_unreleased = $BranchObservation.main_readme_marks_unreleased
  installed_product_branch = $BranchObservation.installed_product_branch
  installed_product_branch_head = $BranchObservation.installed_product_branch_head
  installed_product_version = $BranchObservation.installed_product_version
  result = "passed"
})

$ImmutabilityPath = Get-PinnedFile $Pins.archive_immutability.report_file '^reports/archive-immutability\.json$'
$ImmutabilityHash = Assert-FileHash $ImmutabilityPath $Pins.archive_immutability.report_sha256 "archive immutability report"
$Immutability = Get-Content -LiteralPath $ImmutabilityPath -Raw | ConvertFrom-Json
if ($Immutability.provenistem.after_initial_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_7_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_8_snapshot -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_7_import -ne $true -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot -ne $true -or
    $Immutability.arch_v0_0_1_7.after_initial_import -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot -ne $true) {
  throw "Historical archive bytes changed during later imports or snapshot creation."
}
$Results.Add([pscustomobject]@{
  id = "append-only-archive-immutability"
  provenistem_archive_sha256 = $Prov.archive_sha256
  arch_v0_0_1_7_archive_sha256 = $Arch17.archive_sha256
  result = "passed"
})

$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object {
  $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation"
})) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Get-PinnedFile $Pins.workspace_observation.record_file '^reports/arch-workspace-observation\.json$'
$WorkspaceHash = Assert-FileHash $WorkspaceRecordPath $Pins.workspace_observation.record_sha256 "A.R.C.H workspace observation"
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31 -or $Workspace.counts.branch_records -ne 35 -or
    $Workspace.counts.history_events -ne 175 -or $Workspace.counts.operation_requests -ne 116 -or
    $Workspace.counts.operation_receipts -ne 117 -or $Workspace.counts.participating -ne 4 -or
    $Workspace.counts.not_participating -ne 0) {
  throw "Saved workspace observation counts changed."
}
if ($Workspace.coverage -ne "complete" -or $Workspace.freshness -ne "fresh" -or
    $Workspace.observation_mode -ne "manual" -or $Workspace.host_schedule_activation -ne "unverified" -or
    $Workspace.pending_operations -ne 0) {
  throw "Saved workspace observation semantics changed."
}
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not ($ProvLookup.citations | Where-Object { $_.path -eq "packages/provenistem/tools/adopter.py" })) {
  throw "Windows Provenistem lookup did not return the exact adopter implementation citation."
}
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not ($ArchLookup.citations | Where-Object { $_.path -eq "distribution/tools/arch_core.py" })) {
  throw "Windows A.R.C.H lookup did not return the exact workspace implementation citation."
}

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ProvManifest = Get-Content -LiteralPath $ProvManifestPath -Raw | ConvertFrom-Json
$Arch17Manifest = Get-Content -LiteralPath $Arch17ManifestPath -Raw | ConvertFrom-Json
$Arch18Manifest = Get-Content -LiteralPath $Arch18ManifestPath -Raw | ConvertFrom-Json
$ProvArchive = Get-Content -LiteralPath $ProvArchivePath -Raw | ConvertFrom-Json
$Arch17Archive = Get-Content -LiteralPath $Arch17ArchivePath -Raw | ConvertFrom-Json
$Arch18Archive = Get-Content -LiteralPath $Arch18ArchivePath -Raw | ConvertFrom-Json
$ProvNavigate = Invoke-JsonCli -Arguments @("navigate", "--archive", $ArchiveRoot, "--project", $Prov.project, "--version", $Prov.version, "--source", $Prov.source, "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption")
$Arch17Navigate = Invoke-JsonCli -Arguments @("navigate", "--archive", $ArchiveRoot, "--project", $Arch17.project, "--version", $Arch17.version, "--source", $Arch17.source, "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation")
$Arch18Navigate = Invoke-JsonCli -Arguments @("snapshot", "navigate", "--archive", $ArchiveRoot, "--project", $Arch18.project, "--version", $Arch18.version, "--source", $Arch18.source, "--snapshot-sha256", $Arch18.snapshot_sha256, "--feature", "feature:product-consolidation")
Assert-TestedByAnchors $ProvNavigate $ProvManifest $ProvArchive "portable-adoption" "Provenistem"
Assert-TestedByAnchors $Arch17Navigate $Arch17Manifest $Arch17Archive "workspace-observation" "A.R.C.H .1.7"
Assert-TestedByAnchors $Arch18Navigate $Arch18Manifest $Arch18Archive "product-consolidation" "A.R.C.H .1.8 snapshot"
$Results.Add([pscustomobject]@{ id = "tested-by-citation-anchors"; provenistem = "passed"; arch_v0_0_1_7 = "passed"; arch_v0_0_1_8_snapshot = "passed" })

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)

$ReconstructionHash = Assert-FileHash $ReconstructionPath $Pins.reconstruction_boundaries.report_sha256 "reconstruction boundary report"
$Reconstruction = Get-Content -LiteralPath $ReconstructionPath -Raw | ConvertFrom-Json
if ($Reconstruction.schema -ne "veraphify-reconstruction-boundaries/v1" -or
    $Reconstruction.run.repository -ne $Pins.run.repository -or
    $Reconstruction.run.run_id -ne $Pins.run.run_id -or
    $Reconstruction.run.attempt -ne $Pins.run.attempt -or
    $Reconstruction.run.workflow_sha -ne $Pins.run.workflow_sha -or
    $Reconstruction.run.product_sha -ne $Pins.run.product_sha -or
    $Reconstruction.source_pins.provenistem.source_commit -ne $Prov.source -or
    $Reconstruction.source_pins.arch_v0_0_1_7.source_commit -ne $Arch17.source -or
    $Reconstruction.source_pins.arch_v0_0_1_8_snapshot.source_commit -ne $Arch18.source -or
    $Reconstruction.observed_branch_heads.arch_main -ne $BranchObservation.observed_main_head -or
    $Reconstruction.observed_branch_heads.arch_development -ne $BranchObservation.observed_development_head -or
    $Reconstruction.replay_contract.prior_actions_artifact_required -ne $false -or
    $Reconstruction.replay_contract.prior_packet_required -ne $false -or
    $Reconstruction.replay_contract.regenerate_from_pinned_public_sources -ne $true -or
    $Reconstruction.replay_contract.fresh_external_pins_sha256_required -ne $true -or
    $Reconstruction.replay_contract.offline_replay_requires_network -ne $false -or
    $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed -ne $false -or
    $Reconstruction.replay_contract.original_actions_run_attestation_reconstructed -ne $false) {
  throw "Reconstruction boundary report overstated reproducibility or changed exact source pins."
}
if (-not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*snapshot capture envelope*" }) -or
    -not ($Reconstruction.not_reconstructible_byte_identically | Where-Object { $_ -like "*artifact ZIP*" })) {
  throw "Reconstruction report omitted run-specific evidence boundaries."
}
$Results.Add([pscustomobject]@{
  id = "reconstruction-boundaries"
  prior_actions_artifact_required = $Reconstruction.replay_contract.prior_actions_artifact_required
  original_snapshot_capture_event_reconstructed = $Reconstruction.replay_contract.original_snapshot_capture_event_reconstructed
  fresh_external_pins_sha256_required = $Reconstruction.replay_contract.fresh_external_pins_sha256_required
  result = "passed"
})

$Results.Add([pscustomobject]@{
  id = "arch-development-branch-source-pin"
  observed_branch_head = $BranchObservation.observed_development_head
  pinned_snapshot_source = $BranchObservation.pinned_snapshot_source
  pinned_source_is_ancestor = $BranchObservation.pinned_snapshot_source_is_ancestor_of_development_head
  pinned_source_is_ancestor_of_main = $BranchObservation.pinned_snapshot_source_is_ancestor_of_main
  main_head = $BranchObservation.observed_main_head
  main_version = $BranchObservation.main_version
  main_readme_marks_unreleased = $BranchObservation.main_readme_marks_unreleased
  installed_product_branch = $BranchObservation.installed_product_branch
  installed_product_branch_head = $BranchObservation.installed_product_branch_head
  installed_product_version = $BranchObservation.installed_product_version
  result = "passed"
})

$ImmutabilityPath = Get-PinnedFile $Pins.archive_immutability.report_file '^reports/archive-immutability\.json$'
$ImmutabilityHash = Assert-FileHash $ImmutabilityPath $Pins.archive_immutability.report_sha256 "archive immutability report"
$Immutability = Get-Content -LiteralPath $ImmutabilityPath -Raw | ConvertFrom-Json
if ($Immutability.provenistem.after_initial_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_7_import -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.after_arch_v0_0_1_8_snapshot -ne $Prov.archive_sha256 -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_7_import -ne $true -or
    $Immutability.provenistem.unchanged_after_arch_v0_0_1_8_snapshot -ne $true -or
    $Immutability.arch_v0_0_1_7.after_initial_import -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.after_arch_v0_0_1_8_snapshot -ne $Arch17.archive_sha256 -or
    $Immutability.arch_v0_0_1_7.unchanged_after_arch_v0_0_1_8_snapshot -ne $true) {
  throw "Historical archive bytes changed during later imports or snapshot creation."
}
$Results.Add([pscustomobject]@{
  id = "append-only-archive-immutability"
  provenistem_archive_sha256 = $Prov.archive_sha256
  arch_v0_0_1_7_archive_sha256 = $Arch17.archive_sha256
  result = "passed"
})

$Comparison = Invoke-JsonCli -Arguments @(
  "compare", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--left-kind", "version", "--left-version", $Arch17.version,
  "--left-source", $Arch17.source, "--left-sha256", $Arch17.archive_sha256,
  "--right-kind", "snapshot", "--right-version", $Arch18.version,
  "--right-source", $Arch18.source, "--right-sha256", $Arch18.snapshot_sha256
)
if ($Comparison.scope -ne "selected_feature_evidence_not_repository_diff") { throw "Comparison scope was overstated" }
if ($Comparison.counts.feature.added -ne 1 -or $Comparison.counts.feature.removed -ne 0) {
  throw "Unexpected A.R.C.H feature comparison counts"
}
if (-not ($Comparison.changes | Where-Object {
  $_.category -eq "feature" -and $_.change -eq "added" -and $_.identity -eq "feature:product-consolidation"
})) {
  throw "The .1.8 product-consolidation feature was not independently observed"
}
$Results.Add([pscustomobject]@{
  id = "arch-v0.0.1.7-to-v0.0.1.8"
  scope = $Comparison.scope
  feature_added = $Comparison.counts.feature.added
  feature_removed = $Comparison.counts.feature.removed
  result = "passed"
})

$WorkspaceRecordPath = Get-PinnedFile $Pins.workspace_observation.record_file '^reports/arch-workspace-observation\.json$'
$WorkspaceHash = Assert-FileHash $WorkspaceRecordPath $Pins.workspace_observation.record_sha256 "A.R.C.H workspace observation"
$Workspace = Get-Content -LiteralPath $WorkspaceRecordPath -Raw | ConvertFrom-Json
if ($Workspace.observation_commit -ne "6ea952716d6e43541179594082b04485fb0f7d31") { throw "Workspace observation commit mismatch" }
if ($Workspace.installed_source_revision -ne $Arch17.source) { throw "Workspace source revision does not match A.R.C.H .1.7" }
if ($Workspace.live_inventory -ne "unverified") { throw "Saved workspace observation was misrepresented as live inventory" }
if ($Workspace.counts.unresolved -ne 31 -or $Workspace.counts.branch_records -ne 35 -or
    $Workspace.counts.history_events -ne 175 -or $Workspace.counts.operation_requests -ne 116 -or
    $Workspace.counts.operation_receipts -ne 117 -or $Workspace.counts.participating -ne 4 -or
    $Workspace.counts.not_participating -ne 0) {
  throw "Saved workspace observation counts changed."
}
if ($Workspace.coverage -ne "complete" -or $Workspace.freshness -ne "fresh" -or
    $Workspace.observation_mode -ne "manual" -or $Workspace.host_schedule_activation -ne "unverified" -or
    $Workspace.pending_operations -ne 0) {
  throw "Saved workspace observation semantics changed."
}
$Results.Add([pscustomobject]@{
  id = "arch-workspace-observation"
  observation_commit = $Workspace.observation_commit
  live_inventory = $Workspace.live_inventory
  unresolved_membership = $Workspace.counts.unresolved
  result = "passed"
})

$ProvLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Prov.project,
  "--version", $Prov.version, "--source", $Prov.source,
  "--archive-sha256", $Prov.archive_sha256, "--feature", "feature:portable-adoption"
)
if (-not ($ProvLookup.citations | Where-Object { $_.path -eq "packages/provenistem/tools/adopter.py" })) {
  throw "Windows Provenistem lookup did not return the exact adopter implementation citation."
}
$ArchLookup = Invoke-JsonCli -Arguments @(
  "lookup", "--archive", $ArchiveRoot, "--project", $Arch17.project,
  "--version", $Arch17.version, "--source", $Arch17.source,
  "--archive-sha256", $Arch17.archive_sha256, "--feature", "feature:workspace-observation"
)
if (-not ($ArchLookup.citations | Where-Object { $_.path -eq "distribution/tools/arch_core.py" })) {
  throw "Windows A.R.C.H lookup did not return the exact workspace implementation citation."
}

$OutputPath = Join-Path $HandoffRoot "reports/windows-replay.json"
$Report = [pscustomobject]@{
  result = "cross_platform_adopter_replay_passed"
  platform = [System.Runtime.InteropServices.RuntimeInformation]::OSDescription
  pins_sha256 = $PinsHash
  archive_verifications = $Results
  provenance_note = "The pins digest was supplied independently of the handoff artifact; the packet does not authenticate its own pins."
}
$Report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $OutputPath -Encoding utf8
Write-Output ($Report | ConvertTo-Json -Depth 12)
