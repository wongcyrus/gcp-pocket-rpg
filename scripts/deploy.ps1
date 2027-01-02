<#
.SYNOPSIS
Repeatable end-to-end deployment for HKIIT Cloud Guardians using isolated GCP projects, Cloud Build, Artifact Registry, Terraform, and Firebase Hosting.
.EXAMPLE
.\scripts\deploy.ps1 -BillingAccount "000000-000000-000000" -Region "asia-east2" -PacksDir "..\gcp-game-rule-sample\tests"
#>
[CmdletBinding()]
param(
    [string]$BillingAccount = "",
    [bool]$CreateHostProject = $true,
    [string]$HostProjectPrefix = "gcp-pocket-hk",
    [string]$ExistingHostProjectId = "",
    [bool]$CreateSandboxProject = $false,
    [string]$SandboxProjectPrefix = "gcp-pocket-lab",
    [string]$OrgId = "",
    [string]$FolderId = "",
    [string]$Region = "asia-east2",
    [string]$FirestoreLocation = "",
    [string]$ArtifactRegistryRepo = "gcp-pocket-rpg",
    [string]$ImageTag = "v1",
    [string]$AuthMode = "firebase",
    [switch]$EnableMultiplayer,
    [string]$MultiplayerRegion = "",
    [switch]$AllowSelfSignup,
    [switch]$ExamMode,
    [switch]$AllowStudentReset,
    [string]$PacksDir = "",
    [switch]$BuildOnly,
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
if ($BuildOnly -and $SkipBuild) { throw "-BuildOnly cannot be combined with -SkipBuild" }

if (-not $BuildOnly -and ($CreateHostProject -or $CreateSandboxProject) -and (-not $BillingAccount)) {
    throw "Pass -BillingAccount when CreateHostProject or CreateSandboxProject is true."
}
if (-not $BuildOnly -and (-not $CreateHostProject) -and (-not $ExistingHostProjectId)) {
    throw "Pass -ExistingHostProjectId when -CreateHostProject is `$false."
}

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$TfDir = Join-Path $RepoRoot "terraform"

$CommonTfVars = @(
    "-var=create_host_project=$($CreateHostProject.ToString().ToLower())",
    "-var=host_project_prefix=$HostProjectPrefix",
    "-var=existing_host_project_id=$ExistingHostProjectId",
    "-var=create_sandbox_project=$($CreateSandboxProject.ToString().ToLower())",
    "-var=sandbox_project_prefix=$SandboxProjectPrefix",
    "-var=billing_account=$BillingAccount",
    "-var=org_id=$OrgId",
    "-var=folder_id=$FolderId",
    "-var=region=$Region",
    "-var=artifact_registry_repo=$ArtifactRegistryRepo"
    "-var=enable_multiplayer=$($EnableMultiplayer.IsPresent.ToString().ToLower())"
)
if ($FirestoreLocation) { $CommonTfVars += "-var=firestore_location=$FirestoreLocation" }
if ($MultiplayerRegion) { $CommonTfVars += "-var=multiplayer_region=$MultiplayerRegion" }

Write-Host "==> [1/7] Initializing Terraform in $TfDir" -ForegroundColor Cyan
terraform -chdir="$TfDir" init
if ($LASTEXITCODE -ne 0) { throw "terraform init failed" }

if (-not $BuildOnly) {
    Write-Host "==> [2/7] Bootstrapping host project, APIs, and Artifact Registry repository" -ForegroundColor Cyan
    $BootstrapArgs = @(
        "-chdir=$TfDir", "apply",
        "-target=random_id.host_suffix",
        "-target=google_project.host",
        "-target=google_project_service.host_apis",
        "-target=google_artifact_registry_repository.repo"
    ) + $CommonTfVars + @("-auto-approve")
    terraform @BootstrapArgs
    if ($LASTEXITCODE -ne 0) { throw "terraform bootstrap apply failed" }
}

$HostProjectId = (terraform -chdir="$TfDir" output -raw host_project_id).Trim()
if ($LASTEXITCODE -ne 0 -or $HostProjectId -notmatch '^[a-z][a-z0-9-]{4,28}[a-z0-9]$') {
    throw "Expected an initialized host_project_id in the selected Terraform workspace."
}
$env:GOOGLE_CLOUD_QUOTA_PROJECT = $HostProjectId

$ArBase = "$Region-docker.pkg.dev/$HostProjectId/$ArtifactRegistryRepo"
$PythonExe = @(
    (Join-Path $RepoRoot ".venv\Scripts\python.exe"),
    (Join-Path (Split-Path $RepoRoot -Parent) "gcp-game-rule-builder\.venv\Scripts\python.exe")
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $PythonExe) { $PythonExe = "python" }
$GcloudCmd = if (Get-Command gcloud.cmd -ErrorAction SilentlyContinue) { "gcloud.cmd" } else { "gcloud" }

if (-not $SkipBuild) {
    $BuildCfg = Join-Path ([System.IO.Path]::GetTempPath()) ("pocket-rpg-" + [Guid]::NewGuid().ToString("N") + ".json")
    Write-Host "==> [3/7] Building, scanning, and publishing images via Cloud Build" -ForegroundColor Cyan
    try {
        $CfgArgs = @($BuildCfg, $ArBase, $ImageTag)
        if ($EnableMultiplayer) { $CfgArgs += "--multiplayer" }
        & $PythonExe (Join-Path $PSScriptRoot "cloudbuild_config.py") @CfgArgs
        if ($LASTEXITCODE -ne 0) { throw "Failed to generate Cloud Build config" }
        & $GcloudCmd builds submit "$RepoRoot" --project="$HostProjectId" --region="$Region" --default-buckets-behavior=regional-user-owned-bucket --config="$BuildCfg"
        if ($LASTEXITCODE -ne 0) { throw "Cloud Build did not pass; images were not released." }
    }
    finally {
        Remove-Item -Path $BuildCfg -Force -ErrorAction SilentlyContinue
    }
}
else {
    Write-Host "==> [3/7] Skipping Cloud Build (-SkipBuild)" -ForegroundColor Yellow
}

if ($BuildOnly) { return }

if ($PacksDir -and (Test-Path (Join-Path $PacksDir "sample"))) {
    Write-Host "==> [4/7] Packaging and uploading sample.zip game pack" -ForegroundColor Cyan
    $BucketArgs = @(
        "-chdir=$TfDir", "apply",
        "-target=google_storage_bucket.game_packs"
    ) + $CommonTfVars + @("-auto-approve")
    terraform @BucketArgs
    if ($LASTEXITCODE -ne 0) { throw "terraform bucket apply failed" }

    $ZipStage = Join-Path ([System.IO.Path]::GetTempPath()) ("pocket-rpg-pack-" + [Guid]::NewGuid().ToString("N"))
    $ZipFile = "$ZipStage.zip"
    New-Item -ItemType Directory -Path (Join-Path $ZipStage "tests") -Force | Out-Null
    Copy-Item -Path (Join-Path $PacksDir "sample") -Destination (Join-Path $ZipStage "tests\sample") -Recurse
    $PackRepoRoot = Split-Path (Resolve-Path $PacksDir).Path -Parent
    foreach ($ExtraFile in @("conftest.py", "pytest.ini")) {
        $SrcExtra = Join-Path $PackRepoRoot $ExtraFile
        if (Test-Path $SrcExtra) { Copy-Item -Path $SrcExtra -Destination (Join-Path $ZipStage $ExtraFile) -Force }
    }
    $HelperDir = Join-Path $PackRepoRoot "helper"
    if (Test-Path $HelperDir) {
        Copy-Item -Path $HelperDir -Destination (Join-Path $ZipStage "helper") -Recurse
    }
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $ZipArchive = [System.IO.Compression.ZipFile]::Open($ZipFile, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        $BaseLen = $ZipStage.TrimEnd('\', '/').Length + 1
        Get-ChildItem -Path $ZipStage -Recurse -File | ForEach-Object {
            $RelPath = $_.FullName.Substring($BaseLen).Replace('\', '/')
            if ($RelPath -notmatch "(__pycache__|\.pytest_cache|\.pyc$)") {
                [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($ZipArchive, $_.FullName, $RelPath) | Out-Null
            }
        }
    }
    finally {
        $ZipArchive.Dispose()
    }
    & $GcloudCmd storage cp "$ZipFile" "gs://${HostProjectId}-pocket-packs/sample.zip" --project="$HostProjectId"
    if ($LASTEXITCODE -ne 0) { throw "gcloud storage cp sample.zip failed" }
    Remove-Item -Path $ZipStage, $ZipFile -Recurse -Force -ErrorAction SilentlyContinue
}
else {
    Write-Host "==> [4/7] Skipping sample.zip upload (pass -PacksDir pointing to tests/ containing sample/)" -ForegroundColor Yellow
}

Write-Host "==> [5/7] Applying full Terraform stack (Cloud Run v2, Workflows, Firestore, Firebase, IAM, Sandbox)" -ForegroundColor Cyan
$FullArgs = @("-chdir=$TfDir", "apply") + $CommonTfVars + @(
    "-var=image_tag=$ImageTag",
    "-var=auth_mode=$AuthMode",
    "-var=allow_self_signup=$($AllowSelfSignup.IsPresent.ToString().ToLower())",
    "-var=exam_mode=$($ExamMode.IsPresent.ToString().ToLower())",
    "-var=allow_student_reset=$($AllowStudentReset.IsPresent.ToString().ToLower())",
    "-auto-approve"
)
terraform @FullArgs
if ($LASTEXITCODE -ne 0) { throw "terraform apply failed" }

Write-Host "==> [6/7] Deploying web-game/ to Firebase Hosting with config.js" -ForegroundColor Cyan
$PlatformApiUrl = (terraform -chdir="$TfDir" output -raw platform_api_url).Trim()
$FirebaseSiteId = (terraform -chdir="$TfDir" output -raw firebase_hosting_site_id).Trim()
$WebDir = Join-Path $RepoRoot "web-game"
$DeployHostingPy = Join-Path $PSScriptRoot "deploy_firebase_hosting.py"

if ($FirebaseSiteId -and (Test-Path $WebDir) -and (Test-Path $DeployHostingPy)) {
    $HostingArgs = @("--project", $HostProjectId, "--site-id", $FirebaseSiteId, "--web-dir", $WebDir, "--api-base", $PlatformApiUrl)
    if ($EnableMultiplayer) {
        $RoomUrl = (terraform -chdir="$TfDir" output -raw multiplayer_room_url).Trim()
        if ($LASTEXITCODE -ne 0 -or -not $RoomUrl) { throw "Missing multiplayer_room_url" }
        $HostingArgs += @("--room-url", $RoomUrl)
    }
    & $PythonExe $DeployHostingPy @HostingArgs
    if ($LASTEXITCODE -ne 0) { throw "deploy_firebase_hosting.py failed" }
}

Write-Host "==> [7/7] Deployment complete! Outputs:" -ForegroundColor Green
terraform -chdir="$TfDir" output
