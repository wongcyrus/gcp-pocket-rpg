<#
.SYNOPSIS
Repeatable end-to-end deployment for GCP Pocket Monster RPG using isolated GCP projects, Cloud Build, Artifact Registry, Terraform, and Firebase Hosting.
.EXAMPLE
.\scripts\deploy.ps1 -BillingAccount "000000-000000-000000" -Region "us-central1" -PacksDir "..\gcp-game-rule-sample\tests"
#>
[CmdletBinding()]
param(
    [string]$BillingAccount = "",
    [bool]$CreateHostProject = $true,
    [string]$HostProjectPrefix = "gcp-pocket-host",
    [string]$ExistingHostProjectId = "",
    [bool]$CreateSandboxProject = $false,
    [string]$SandboxProjectPrefix = "gcp-pocket-lab",
    [string]$OrgId = "",
    [string]$FolderId = "",
    [string]$Region = "us-central1",
    [string]$FirestoreLocation = "nam5",
    [string]$ArtifactRegistryRepo = "gcp-pocket-rpg",
    [string]$ImageTag = "v1",
    [string]$AuthMode = "firebase",
    [switch]$AllowSelfSignup,
    [switch]$ExamMode,
    [switch]$AllowStudentReset,
    [string]$PacksDir = "",
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

if (($CreateHostProject -or $CreateSandboxProject) -and (-not $BillingAccount)) {
    throw "Pass -BillingAccount when CreateHostProject or CreateSandboxProject is true."
}
if ((-not $CreateHostProject) -and (-not $ExistingHostProjectId)) {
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
    "-var=firestore_location=$FirestoreLocation",
    "-var=artifact_registry_repo=$ArtifactRegistryRepo"
)

Write-Host "==> [1/7] Initializing Terraform in $TfDir" -ForegroundColor Cyan
terraform -chdir="$TfDir" init
if ($LASTEXITCODE -ne 0) { throw "terraform init failed" }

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

$HostProjectId = (terraform -chdir="$TfDir" output -raw host_project_id).Trim()
if (-not $HostProjectId) { throw "Failed to resolve host_project_id from Terraform output" }

$ArBase = "$Region-docker.pkg.dev/$HostProjectId/$ArtifactRegistryRepo"
$WorkerImage = "${ArBase}/grader-worker:${ImageTag}"
$ApiImage = "${ArBase}/platform-api:${ImageTag}"

if (-not $SkipBuild) {
    $BuildCfg = Join-Path ([System.IO.Path]::GetTempPath()) "pocket-rpg-cloudbuild.yaml"
    @"
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '-f', 'src/grader_worker/Dockerfile', '-t', '$WorkerImage', '.']
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '-f', 'scripts/Dockerfile.platform-api', '-t', '$ApiImage', '.']
images:
  - '$WorkerImage'
  - '$ApiImage'
"@ | Set-Content -Path $BuildCfg -Encoding UTF8

    Write-Host "==> [3/7] Building & pushing grader-worker and platform-api images via Cloud Build" -ForegroundColor Cyan
    try {
        $BuildOk = $false
        for ($Attempt = 1; $Attempt -le 3; $Attempt++) {
            gcloud builds submit "$RepoRoot" --project="$HostProjectId" --region="$Region" --config="$BuildCfg"
            if ($LASTEXITCODE -eq 0) { $BuildOk = $true; break }
            if ($Attempt -lt 3) {
                Write-Host "Cloud Build attempt $Attempt failed (new-project IAM propagation); retrying in 20s..." -ForegroundColor Yellow
                Start-Sleep -Seconds 20
            }
        }
        if (-not $BuildOk) { throw "gcloud builds submit failed" }
    }
    finally {
        Remove-Item -Path $BuildCfg -Force -ErrorAction SilentlyContinue
    }
}
else {
    Write-Host "==> [3/7] Skipping Cloud Build (-SkipBuild)" -ForegroundColor Yellow
}

if ($PacksDir -and (Test-Path (Join-Path $PacksDir "sample"))) {
    Write-Host "==> [4/7] Packaging and uploading sample.zip game pack" -ForegroundColor Cyan
    $BucketArgs = @(
        "-chdir=$TfDir", "apply",
        "-target=google_storage_bucket.game_packs"
    ) + $CommonTfVars + @("-auto-approve")
    terraform @BucketArgs
    if ($LASTEXITCODE -ne 0) { throw "terraform bucket apply failed" }

    $ZipStage = Join-Path ([System.IO.Path]::GetTempPath()) "pocket-rpg-pack-stage"
    $ZipFile = Join-Path ([System.IO.Path]::GetTempPath()) "sample.zip"
    Remove-Item -Path $ZipStage, $ZipFile -Recurse -Force -ErrorAction SilentlyContinue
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
    gcloud storage cp "$ZipFile" "gs://${HostProjectId}-pocket-packs/sample.zip" --project="$HostProjectId"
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
$PythonExe = @(
    (Join-Path $RepoRoot ".venv\Scripts\python.exe"),
    (Join-Path (Split-Path $RepoRoot -Parent) "gcp-game-rule-builder\.venv\Scripts\python.exe")
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $PythonExe) { $PythonExe = "python" }

if ($FirebaseSiteId -and (Test-Path $WebDir) -and (Test-Path $DeployHostingPy)) {
    & $PythonExe $DeployHostingPy --project "$HostProjectId" --site-id "$FirebaseSiteId" --web-dir "$WebDir" --api-base "$PlatformApiUrl"
    if ($LASTEXITCODE -ne 0) { throw "deploy_firebase_hosting.py failed" }
}

Write-Host "==> [7/7] Deployment complete! Outputs:" -ForegroundColor Green
terraform -chdir="$TfDir" output
