#!/usr/bin/env bash
set -euo pipefail

# Repeatable end-to-end deployment for HKIIT Cloud Guardians using isolated GCP projects, Cloud Build, Artifact Registry, Terraform, and Firebase Hosting.
# Usage:
#   BILLING_ACCOUNT=000000-000000-000000 ./scripts/deploy.sh
#   BILLING_ACCOUNT=000000-000000-000000 PACKS_DIR=/path/to/gcp-game-rule-sample/tests ./scripts/deploy.sh

BILLING_ACCOUNT="${BILLING_ACCOUNT:-}"
CREATE_HOST_PROJECT="${CREATE_HOST_PROJECT:-true}"
HOST_PROJECT_PREFIX="${HOST_PROJECT_PREFIX:-gcp-pocket-hk}"
EXISTING_HOST_PROJECT_ID="${EXISTING_HOST_PROJECT_ID:-}"
CREATE_SANDBOX_PROJECT="${CREATE_SANDBOX_PROJECT:-false}"
SANDBOX_PROJECT_PREFIX="${SANDBOX_PROJECT_PREFIX:-gcp-pocket-lab}"
ORG_ID="${ORG_ID:-}"
FOLDER_ID="${FOLDER_ID:-}"
REGION="${REGION:-asia-east2}"
ARTIFACT_REGISTRY_REPO="${ARTIFACT_REGISTRY_REPO:-gcp-pocket-rpg}"
IMAGE_TAG="${IMAGE_TAG:-v1}"
AUTH_MODE="${AUTH_MODE:-firebase}"
ENABLE_MULTIPLAYER="${ENABLE_MULTIPLAYER:-false}"
ALLOW_SELF_SIGNUP="${ALLOW_SELF_SIGNUP:-false}"
EXAM_MODE="${EXAM_MODE:-false}"
ALLOW_STUDENT_RESET="${ALLOW_STUDENT_RESET:-false}"
PACKS_DIR="${PACKS_DIR:-}"
SKIP_BUILD="${SKIP_BUILD:-0}"
BUILD_ONLY="${BUILD_ONLY:-0}"
if [[ "${BUILD_ONLY}" == "1" && "${SKIP_BUILD}" == "1" ]]; then
  echo "BUILD_ONLY and SKIP_BUILD cannot both be enabled" >&2
  exit 1
fi

if [[ "${BUILD_ONLY}" != "1" && ("${CREATE_HOST_PROJECT}" == "true" || "${CREATE_SANDBOX_PROJECT}" == "true") && -z "${BILLING_ACCOUNT}" ]]; then
  echo "ERROR: Set BILLING_ACCOUNT when CREATE_HOST_PROJECT or CREATE_SANDBOX_PROJECT is true." >&2
  exit 1
fi
if [[ "${BUILD_ONLY}" != "1" && "${CREATE_HOST_PROJECT}" != "true" && -z "${EXISTING_HOST_PROJECT_ID}" ]]; then
  echo "ERROR: Set EXISTING_HOST_PROJECT_ID when CREATE_HOST_PROJECT=false." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TF_DIR="${REPO_ROOT}/terraform"

COMMON_TF_VARS=(
  -var="create_host_project=${CREATE_HOST_PROJECT}"
  -var="host_project_prefix=${HOST_PROJECT_PREFIX}"
  -var="existing_host_project_id=${EXISTING_HOST_PROJECT_ID}"
  -var="create_sandbox_project=${CREATE_SANDBOX_PROJECT}"
  -var="sandbox_project_prefix=${SANDBOX_PROJECT_PREFIX}"
  -var="billing_account=${BILLING_ACCOUNT}"
  -var="org_id=${ORG_ID}"
  -var="folder_id=${FOLDER_ID}"
  -var="region=${REGION}"
  -var="artifact_registry_repo=${ARTIFACT_REGISTRY_REPO}"
  -var="enable_multiplayer=${ENABLE_MULTIPLAYER}"
)
if [[ -n "${FIRESTORE_LOCATION:-}" ]]; then
  COMMON_TF_VARS+=(-var="firestore_location=${FIRESTORE_LOCATION}")
fi
if [[ -n "${MULTIPLAYER_REGION:-}" ]]; then
  COMMON_TF_VARS+=(-var="multiplayer_region=${MULTIPLAYER_REGION}")
fi

echo "==> [1/7] Initializing Terraform in ${TF_DIR}"
terraform -chdir="${TF_DIR}" init

if [[ "${BUILD_ONLY}" != "1" ]]; then
  echo "==> [2/7] Bootstrapping host project, APIs, and Artifact Registry repository"
  terraform -chdir="${TF_DIR}" apply \
    -target="random_id.host_suffix" \
    -target="google_project.host" \
    -target="google_project_service.host_apis" \
    -target="google_artifact_registry_repository.repo" \
    "${COMMON_TF_VARS[@]}" \
    -auto-approve
fi

HOST_PROJECT_ID="$(terraform -chdir="${TF_DIR}" output -raw host_project_id)"
if [[ ! "${HOST_PROJECT_ID}" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]]; then
  echo "Expected an initialized host_project_id in the selected Terraform workspace." >&2
  exit 1
fi
AR_BASE="${REGION}-docker.pkg.dev/${HOST_PROJECT_ID}/${ARTIFACT_REGISTRY_REPO}"

if [[ "${SKIP_BUILD}" != "1" ]]; then
  BUILD_CFG="$(mktemp /tmp/pocket-rpg-cloudbuild.XXXXXX.json)"
  cleanup_tmp() {
    rm -f "${BUILD_CFG}"
  }
  trap cleanup_tmp EXIT

  BUILD_ARGS=("${BUILD_CFG}" "${AR_BASE}" "${IMAGE_TAG}")
  if [[ "${ENABLE_MULTIPLAYER}" == "true" ]]; then
    BUILD_ARGS+=(--multiplayer)
  fi
  python3 "${SCRIPT_DIR}/cloudbuild_config.py" "${BUILD_ARGS[@]}"
  echo "==> [3/7] Building, scanning, and publishing images via Cloud Build"
  gcloud builds submit "${REPO_ROOT}" --project="${HOST_PROJECT_ID}" --region="${REGION}" --default-buckets-behavior=regional-user-owned-bucket --config="${BUILD_CFG}"
else
  echo "==> [3/7] Skipping Cloud Build (SKIP_BUILD=1)"
fi

if [[ "${BUILD_ONLY}" == "1" ]]; then exit 0; fi

if [[ -n "${PACKS_DIR}" && -d "${PACKS_DIR}/sample" ]]; then
  echo "==> [4/7] Packaging and uploading sample.zip game pack"
  terraform -chdir="${TF_DIR}" apply \
    -target="google_storage_bucket.game_packs" \
    "${COMMON_TF_VARS[@]}" \
    -auto-approve

  STAGE_DIR="$(mktemp -d /tmp/pocket-rpg-pack.XXXXXX)"
  mkdir -p "${STAGE_DIR}/tests"
  cp -R "${PACKS_DIR}/sample" "${STAGE_DIR}/tests/sample"
  (cd "${STAGE_DIR}" && zip -rq "${STAGE_DIR}/sample.zip" tests)
  gcloud storage cp "${STAGE_DIR}/sample.zip" "gs://${HOST_PROJECT_ID}-pocket-packs/sample.zip" --project="${HOST_PROJECT_ID}"
  rm -rf "${STAGE_DIR}"
else
  echo "==> [4/7] Skipping sample.zip upload (set PACKS_DIR to tests/ containing sample/)"
fi

echo "==> [5/7] Applying full Terraform stack (Cloud Run v2, Workflows, Firestore, Firebase, IAM, Sandbox)"
terraform -chdir="${TF_DIR}" apply \
  "${COMMON_TF_VARS[@]}" \
  -var="image_tag=${IMAGE_TAG}" \
  -var="auth_mode=${AUTH_MODE}" \
  -var="allow_self_signup=${ALLOW_SELF_SIGNUP}" \
  -var="exam_mode=${EXAM_MODE}" \
  -var="allow_student_reset=${ALLOW_STUDENT_RESET}" \
  -auto-approve

echo "==> [6/7] Deploying web-game/ to Firebase Hosting with config.js"
PLATFORM_API_URL="$(terraform -chdir="${TF_DIR}" output -raw platform_api_url)"
FIREBASE_SITE_ID="$(terraform -chdir="${TF_DIR}" output -raw firebase_hosting_site_id)"
WEB_DIR="${REPO_ROOT}/web-game"
if [[ -n "${FIREBASE_SITE_ID}" && -d "${WEB_DIR}" && -f "${SCRIPT_DIR}/deploy_firebase_hosting.py" ]]; then
  ROOM_ARGS=()
  if [[ "${ENABLE_MULTIPLAYER}" == "true" ]]; then
    ROOM_ARGS=(--room-url "$(terraform -chdir="${TF_DIR}" output -raw multiplayer_room_url)")
  fi
  python3 "${SCRIPT_DIR}/deploy_firebase_hosting.py" \
    --project "${HOST_PROJECT_ID}" \
    --site-id "${FIREBASE_SITE_ID}" \
    --web-dir "${WEB_DIR}" \
    --api-base "${PLATFORM_API_URL}" "${ROOM_ARGS[@]}"
fi

echo "==> [7/7] Deployment complete! Outputs:"
terraform -chdir="${TF_DIR}" output
