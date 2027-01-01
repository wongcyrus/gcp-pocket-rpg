terraform {
  required_version = ">= 1.5.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 5.0.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = ">= 5.0.0"
    }
    random = {
      source  = "hashicorp/random"
      version = ">= 3.6.0"
    }
  }
}

provider "google" {
  region = var.region
}

provider "google" {
  alias                 = "quota"
  region                = var.region
  user_project_override = true
}

provider "google-beta" {
  region = var.region
}

provider "google-beta" {
  alias                 = "quota"
  region                = var.region
  user_project_override = true
}

# ---------------------------------------------------------------------------
# Isolated Host & Sandbox GCP Projects
# ---------------------------------------------------------------------------

resource "random_id" "host_suffix" {
  byte_length = 4
}

resource "google_project" "host" {
  count               = var.create_host_project ? 1 : 0
  name                = "HKIIT Cloud Guardians Host"
  project_id          = "${var.host_project_prefix}-${random_id.host_suffix.hex}"
  billing_account     = var.billing_account
  org_id              = var.org_id != "" ? var.org_id : null
  folder_id           = var.folder_id != "" ? var.folder_id : null
  auto_create_network = false
  deletion_policy     = "DELETE"

  lifecycle {
    prevent_destroy = true
    precondition {
      condition     = trimspace(var.billing_account) != ""
      error_message = "billing_account must be provided when create_host_project = true (prevents accidentally unlinking billing)."
    }
  }
}

resource "random_id" "sandbox_suffix" {
  byte_length = 4
}

resource "google_project" "sandbox" {
  count               = var.create_sandbox_project ? 1 : 0
  name                = "HKIIT Cloud Lab Sandbox"
  project_id          = "${var.sandbox_project_prefix}-${random_id.sandbox_suffix.hex}"
  billing_account     = var.billing_account
  org_id              = var.org_id != "" ? var.org_id : null
  folder_id           = var.folder_id != "" ? var.folder_id : null
  auto_create_network = true
  deletion_policy     = "DELETE"

  lifecycle {
    precondition {
      condition     = trimspace(var.billing_account) != ""
      error_message = "billing_account must be provided when create_sandbox_project = true (prevents accidentally unlinking billing)."
    }
  }
}

locals {
  host_project_id    = var.create_host_project ? google_project.host[0].project_id : var.existing_host_project_id
  sandbox_project_id = var.create_sandbox_project ? google_project.sandbox[0].project_id : ""

  host_apis = toset([
    "run.googleapis.com",
    "workflows.googleapis.com",
    "workflowexecutions.googleapis.com",
    "firestore.googleapis.com",
    "storage.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "cloudbuild.googleapis.com",
    "logging.googleapis.com",
    "identitytoolkit.googleapis.com",
    "firebaserules.googleapis.com",
    "firebase.googleapis.com",
    "firebasehosting.googleapis.com",
    "apikeys.googleapis.com",
    "serviceusage.googleapis.com",
    "secretmanager.googleapis.com",
  ])

  ar_base = "${var.region}-docker.pkg.dev/${local.host_project_id}/${google_artifact_registry_repository.repo.repository_id}"

  grader_worker_image = (
    var.grader_worker_image != ""
    ? var.grader_worker_image
    : "${local.ar_base}/grader-worker:${var.image_tag}"
  )

  platform_api_image = (
    var.platform_api_image != ""
    ? var.platform_api_image
    : "${local.ar_base}/platform-api:${var.image_tag}"
  )
}

resource "google_project_service" "host_apis" {
  for_each                   = local.host_apis
  project                    = local.host_project_id
  service                    = each.value
  disable_on_destroy         = false
  disable_dependent_services = false
}

# ---------------------------------------------------------------------------
# Artifact Registry
# ---------------------------------------------------------------------------

resource "google_artifact_registry_repository" "repo" {
  project       = local.host_project_id
  location      = var.region
  repository_id = var.artifact_registry_repo
  description   = "Docker images for HKIIT Cloud Guardians (platform-api & grader-worker)"
  format        = "DOCKER"
  depends_on    = [google_project_service.host_apis]
}

# ---------------------------------------------------------------------------
# Service Accounts
# ---------------------------------------------------------------------------

resource "google_service_account" "grader_worker" {
  project      = local.host_project_id
  account_id   = "gcp-pocket-grader"
  display_name = "HKIIT Cloud Guardians Grader Worker"
  depends_on   = [google_project_service.host_apis]
}

resource "google_service_account" "platform_api" {
  project      = local.host_project_id
  account_id   = "gcp-pocket-api"
  display_name = "HKIIT Cloud Guardians Platform API"
  depends_on   = [google_project_service.host_apis]
}

# Sandbox Cross-Project Grader IAM (when create_sandbox_project = true)
resource "google_project_iam_member" "sandbox_grader_editor" {
  count   = var.create_sandbox_project ? 1 : 0
  project = local.sandbox_project_id
  role    = "roles/editor"
  member  = "serviceAccount:${google_service_account.grader_worker.email}"
}

resource "google_project_iam_member" "sandbox_grader_iam_admin" {
  count   = var.create_sandbox_project && var.grant_sandbox_iam_admin ? 1 : 0
  project = local.sandbox_project_id
  role    = "roles/resourcemanager.projectIamAdmin"
  member  = "serviceAccount:${google_service_account.grader_worker.email}"
}

# ---------------------------------------------------------------------------
# Cloud Storage Buckets (Strictly Private Game Packs & Pytest HTML Reports)
# ---------------------------------------------------------------------------

resource "google_storage_bucket" "game_packs" {
  project                     = local.host_project_id
  name                        = "${local.host_project_id}-pocket-packs"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  force_destroy               = true
  depends_on                  = [google_project_service.host_apis]
}

resource "google_storage_bucket" "grader_reports" {
  project                     = local.host_project_id
  name                        = "${local.host_project_id}-pocket-reports"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  force_destroy               = true

  lifecycle_rule {
    condition {
      age = 180
    }
    action {
      type = "Delete"
    }
  }

  depends_on = [google_project_service.host_apis]
}

# ---------------------------------------------------------------------------
# Firebase Hosting (Static Web Game)
# ---------------------------------------------------------------------------

resource "google_firebase_project" "default" {
  provider   = google-beta.quota
  project    = local.host_project_id
  depends_on = [google_project_service.host_apis]
}

resource "google_firebase_hosting_site" "web_game" {
  provider   = google-beta.quota
  project    = local.host_project_id
  site_id    = "${local.host_project_id}-web"
  depends_on = [google_firebase_project.default, google_project_service.host_apis]
}

# ---------------------------------------------------------------------------
# Firestore Native (Strictly Backend-Only via IAM, Deny-All Browser Rules)
# ---------------------------------------------------------------------------

resource "google_firestore_database" "default" {
  project         = local.host_project_id
  name            = "(default)"
  location_id     = coalesce(var.firestore_location, var.region)
  type            = "FIRESTORE_NATIVE"
  deletion_policy = "DELETE"
  depends_on      = [google_project_service.host_apis]

  lifecycle {
    prevent_destroy = true
  }
}

resource "google_firebaserules_ruleset" "firestore" {
  provider = google.quota
  project  = local.host_project_id

  source {
    files {
      name    = "firestore.rules"
      content = file("${path.module}/../firestore.rules")
    }
  }

  depends_on = [google_project_service.host_apis]
}

resource "google_firebaserules_release" "firestore" {
  provider     = google.quota
  name         = "cloud.firestore"
  ruleset_name = google_firebaserules_ruleset.firestore.name
  project      = local.host_project_id

  depends_on = [google_firestore_database.default]
}

# ---------------------------------------------------------------------------
# Hardened Identity Platform + Strictly Restricted Browser Auth API Key
# ---------------------------------------------------------------------------

resource "google_identity_platform_config" "default" {
  provider                   = google.quota
  project                    = local.host_project_id
  autodelete_anonymous_users = true

  sign_in {
    allow_duplicate_emails = false

    anonymous {
      enabled = false
    }

    phone_number {
      enabled = false
    }

    email {
      enabled           = true
      password_required = true
    }
  }

  client {
    permissions {
      disabled_user_signup   = !var.allow_self_signup
      disabled_user_deletion = true
    }
  }

  monitoring {
    request_logging {
      enabled = true
    }
  }

  authorized_domains = [
    "${google_firebase_hosting_site.web_game.site_id}.web.app",
    "${google_firebase_hosting_site.web_game.site_id}.firebaseapp.com",
  ]

  depends_on = [
    google_project_service.host_apis,
    google_firebase_hosting_site.web_game,
  ]
}

resource "google_apikeys_key" "firebase_web" {
  provider     = google.quota
  project      = local.host_project_id
  name         = "pocket-rpg-web-auth-key"
  display_name = "HKIIT Cloud Guardians Restricted Auth Key"

  restrictions {
    browser_key_restrictions {
      allowed_referrers = [
        "https://${google_firebase_hosting_site.web_game.site_id}.web.app/*",
        "https://${google_firebase_hosting_site.web_game.site_id}.firebaseapp.com/*",
      ]
    }

    api_targets {
      service = "identitytoolkit.googleapis.com"
    }

    api_targets {
      service = "securetoken.googleapis.com"
    }
  }

  depends_on = [
    google_project_service.host_apis,
    google_firebase_hosting_site.web_game,
  ]
}

# ---------------------------------------------------------------------------
# Secret Manager (HMAC Signing Key for Overworld Encounter Tickets)
# ---------------------------------------------------------------------------

resource "random_password" "encounter_token_secret" {
  length  = 48
  special = false
}

resource "google_secret_manager_secret" "encounter_token_secret" {
  project   = local.host_project_id
  secret_id = "pocket-rpg-encounter-secret-${var.region}"

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  lifecycle {
    create_before_destroy = true
  }

  depends_on = [google_project_service.host_apis]
}

resource "google_secret_manager_secret_version" "encounter_token_secret" {
  secret      = google_secret_manager_secret.encounter_token_secret.id
  secret_data = random_password.encounter_token_secret.result
  lifecycle {
    create_before_destroy = true
  }
}

resource "google_secret_manager_secret_iam_member" "platform_api_encounter_secret" {
  project   = local.host_project_id
  secret_id = google_secret_manager_secret.encounter_token_secret.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.platform_api.email}"
  lifecycle {
    create_before_destroy = true
  }
}

# ---------------------------------------------------------------------------
# Cloud Run v2 Services (grader-worker & platform-api)
# ---------------------------------------------------------------------------

resource "google_cloud_run_v2_service" "grader_worker" {
  project  = local.host_project_id
  name     = "grader-worker"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.grader_worker.email
    timeout         = "900s"

    scaling {
      min_instance_count = 0
      max_instance_count = var.grader_worker_max_instances
    }

    containers {
      image = local.grader_worker_image

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = "2"
          memory = "2Gi"
        }
      }

      env {
        name  = "GCP_HOST_PROJECT_ID"
        value = local.host_project_id
      }
      env {
        name  = "GCP_SANDBOX_PROJECT_ID"
        value = local.sandbox_project_id
      }
      env {
        name  = "GCP_HOST_PROJECT_NUMBER"
        value = var.create_host_project ? google_project.host[0].number : ""
      }
      env {
        name  = "GCP_HOST_REGION"
        value = var.region
      }
      env {
        name  = "GAME_PACKS_BUCKET"
        value = google_storage_bucket.game_packs.name
      }
      env {
        name  = "GRADER_REPORTS_BUCKET"
        value = google_storage_bucket.grader_reports.name
      }
      env {
        name  = "STORE_MODE"
        value = "firestore"
      }
      env {
        name  = "STATEFUL_TMP_ROOT"
        value = "/tmp"
      }

      startup_probe {
        http_get {
          path = "/health"
          port = 8080
        }
      }

      liveness_probe {
        http_get {
          path = "/health"
          port = 8080
        }
      }
    }
  }

  depends_on = [
    google_project_service.host_apis,
    google_artifact_registry_repository.repo,
    google_firestore_database.default,
  ]
}

resource "google_cloud_run_v2_service" "platform_api" {
  project  = local.host_project_id
  name     = "platform-api"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.platform_api.email
    timeout         = "300s"

    scaling {
      min_instance_count = 0
      max_instance_count = var.platform_api_max_instances
    }

    containers {
      image = local.platform_api_image

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      env {
        name  = "GCP_HOST_PROJECT_ID"
        value = local.host_project_id
      }
      env {
        name  = "GCP_SANDBOX_PROJECT_ID"
        value = local.sandbox_project_id
      }
      env {
        name  = "GCP_HOST_PROJECT_NUMBER"
        value = var.create_host_project ? google_project.host[0].number : ""
      }
      env {
        name  = "GCP_HOST_REGION"
        value = var.region
      }
      env {
        name  = "GAME_PACKS_BUCKET"
        value = google_storage_bucket.game_packs.name
      }
      env {
        name  = "GRADER_REPORTS_BUCKET"
        value = google_storage_bucket.grader_reports.name
      }
      env {
        name  = "GRADER_WORKFLOW_NAME"
        value = google_workflows_workflow.grader.name
      }
      env {
        name  = "GRADER_WORKER_URL"
        value = google_cloud_run_v2_service.grader_worker.uri
      }
      env {
        name  = "WORKFLOW_CALLER_SA"
        value = google_service_account.platform_api.email
      }
      env {
        name  = "GRADER_SERVICE_ACCOUNT_EMAIL"
        value = google_service_account.grader_worker.email
      }
      env {
        name  = "AUTH_MODE"
        value = var.auth_mode
      }
      dynamic "env" {
        for_each = var.enable_multiplayer ? {
          MULTIPLAYER_ENABLED      = "true"
          MULTIPLAYER_SIGNER_EMAIL = google_service_account.platform_api.email
        } : {}
        content {
          name  = env.key
          value = env.value
        }
      }
      env {
        name  = "ALLOW_SELF_SIGNUP"
        value = var.allow_self_signup ? "true" : "false"
      }
      env {
        name  = "EXAM_MODE"
        value = var.exam_mode ? "true" : "false"
      }
      env {
        name  = "ALLOW_STUDENT_RESET"
        value = var.allow_student_reset ? "true" : "false"
      }
      env {
        name  = "ADMIN_EMAILS"
        value = var.admin_emails
      }
      env {
        name  = "ADMIN_UIDS"
        value = var.admin_uids
      }
      env {
        name = "ENCOUNTER_TOKEN_SECRET"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.encounter_token_secret.secret_id
            version = "latest"
          }
        }
      }
      env {
        name  = "ALLOWED_ORIGIN"
        value = "https://${google_firebase_hosting_site.web_game.site_id}.web.app,https://${google_firebase_hosting_site.web_game.site_id}.firebaseapp.com"
      }
      env {
        name  = "FIREBASE_WEB_API_KEY"
        value = google_apikeys_key.firebase_web.key_string
      }
      env {
        name  = "STORE_MODE"
        value = "firestore"
      }

      startup_probe {
        http_get {
          path = "/health"
          port = 8080
        }
      }

      liveness_probe {
        http_get {
          path = "/health"
          port = 8080
        }
      }
    }
  }

  depends_on = [
    google_project_service.host_apis,
    google_artifact_registry_repository.repo,
    google_firestore_database.default,
    google_workflows_workflow.grader,
    google_identity_platform_config.default,
    google_apikeys_key.firebase_web,
    google_secret_manager_secret_version.encounter_token_secret,
    google_secret_manager_secret_iam_member.platform_api_encounter_secret,
  ]
}

# ---------------------------------------------------------------------------
# Cloud Workflows (Durable Grader State Machine)
# ---------------------------------------------------------------------------

resource "google_project_service_identity" "workflows" {
  provider = google-beta
  project  = local.host_project_id
  service  = google_project_service.host_apis["workflows.googleapis.com"].service
}

resource "google_workflows_workflow" "grader" {
  project         = local.host_project_id
  name            = "grader-state-machine"
  region          = var.region
  service_account = google_service_account.platform_api.email
  source_contents = file("${path.module}/../src/workflows/grader_workflow.yaml")

  user_env_vars = {
    GRADER_WORKER_URL = google_cloud_run_v2_service.grader_worker.uri
  }

  depends_on = [
    google_project_service_identity.workflows,
    google_cloud_run_v2_service.grader_worker,
  ]
}

# ---------------------------------------------------------------------------
# IAM Bindings (Invoker, Firestore, Storage, Workflows, Signing)
# ---------------------------------------------------------------------------

# Cloud Workflows (running as platform_api SA) invokes grader-worker via OIDC
resource "google_cloud_run_v2_service_iam_member" "grader_worker_invoker" {
  project  = local.host_project_id
  location = var.region
  name     = google_cloud_run_v2_service.grader_worker.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.platform_api.email}"
}

# Optional public access to platform-api (FastAPI enforces Firebase JWT when auth_mode=firebase)
resource "google_cloud_run_v2_service_iam_member" "platform_api_public_invoker" {
  count    = var.allow_unauthenticated_platform_api ? 1 : 0
  project  = local.host_project_id
  location = var.region
  name     = google_cloud_run_v2_service.platform_api.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Firestore Native access for platform_api and grader_worker
resource "google_project_iam_member" "platform_api_firestore" {
  project = local.host_project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.platform_api.email}"
}

# Read-only Identity Platform viewer for Instructor Admin Console gradebook roster
resource "google_project_iam_member" "platform_api_firebaseauth_viewer" {
  project = local.host_project_id
  role    = "roles/firebaseauth.viewer"
  member  = "serviceAccount:${google_service_account.platform_api.email}"
}

resource "google_project_iam_member" "grader_worker_firestore" {
  project = local.host_project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.grader_worker.email}"
}

# Cloud Storage access: game packs (read) & reports (write for worker, read/sign for API)
resource "google_storage_bucket_iam_member" "grader_worker_packs_viewer" {
  bucket = google_storage_bucket.game_packs.name
  role   = "roles/storage.objectViewer"
  member = "serviceAccount:${google_service_account.grader_worker.email}"
}

resource "google_storage_bucket_iam_member" "platform_api_packs_viewer" {
  bucket = google_storage_bucket.game_packs.name
  role   = "roles/storage.objectViewer"
  member = "serviceAccount:${google_service_account.platform_api.email}"
}

resource "google_storage_bucket_iam_member" "grader_worker_reports_admin" {
  bucket = google_storage_bucket.grader_reports.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.grader_worker.email}"
}

resource "google_storage_bucket_iam_member" "platform_api_reports_viewer" {
  bucket = google_storage_bucket.grader_reports.name
  role   = "roles/storage.objectViewer"
  member = "serviceAccount:${google_service_account.platform_api.email}"
}

# Allow platform_api SA to sign V4 GCS URLs via IAM signBlob on Cloud Run
resource "google_service_account_iam_member" "platform_api_token_creator" {
  service_account_id = google_service_account.platform_api.name
  role               = "roles/iam.serviceAccountTokenCreator"
  member             = "serviceAccount:${google_service_account.platform_api.email}"
}

# Allow platform_api SA to trigger & resume Cloud Workflows executions
resource "google_project_iam_member" "platform_api_workflows_invoker" {
  project = local.host_project_id
  role    = "roles/workflows.invoker"
  member  = "serviceAccount:${google_service_account.platform_api.email}"
}

resource "google_project_iam_member" "platform_api_logging" {
  project = local.host_project_id
  role    = "roles/logging.logWriter"
  member  = "serviceAccount:${google_service_account.platform_api.email}"
}

resource "google_project_iam_member" "grader_worker_logging" {
  project = local.host_project_id
  role    = "roles/logging.logWriter"
  member  = "serviceAccount:${google_service_account.grader_worker.email}"
}
