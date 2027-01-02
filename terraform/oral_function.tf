# ---------------------------------------------------------------------------
# Scale-to-Zero Cloud Function (2nd Gen) — Server-Side Gemini Oral Grader
# Strictly configured with min_instance_count = 0 (NEVER always-on) and
# strong per-student + global rate limiting when on-device Gemma 4 is absent.
# ---------------------------------------------------------------------------

variable "enable_oral_grader_function" {
  type        = bool
  default     = false
  description = "Optional dedicated Cloud Functions (2nd Gen) deployment for the scale-to-zero Gemini oral explanation grader (min_instance_count = 0)."
}

variable "oral_grader_source_object" {
  type        = string
  default     = "functions/oral-grader.zip"
  description = "Cloud Storage object path in game_packs bucket containing the zipped oral_function source."
}

resource "google_service_account" "oral_grader_fn" {
  count        = var.enable_oral_grader_function ? 1 : 0
  project      = local.host_project_id
  account_id   = "gcp-pocket-oral-fn"
  display_name = "HKIIT Cloud Guardians Oral Grader Cloud Function (Scale-to-Zero)"
  depends_on   = [google_project_service.host_apis]
}

resource "google_project_iam_member" "oral_grader_fn_firestore" {
  count   = var.enable_oral_grader_function ? 1 : 0
  project = local.host_project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.oral_grader_fn[0].email}"
}

resource "google_project_iam_member" "oral_grader_fn_vertex" {
  count   = var.enable_oral_grader_function ? 1 : 0
  project = local.host_project_id
  role    = "roles/aiplatform.user"
  member  = "serviceAccount:${google_service_account.oral_grader_fn[0].email}"
}

resource "google_cloudfunctions2_function" "oral_grader" {
  count       = var.enable_oral_grader_function ? 1 : 0
  project     = local.host_project_id
  name        = "oral-grader"
  location    = var.region
  description = "Scale-to-zero (min_instance_count=0) Gemini fallback grader for spoken GCP architecture explanations"

  build_config {
    runtime     = "python312"
    entry_point = "oral_grader_http"
    source {
      storage_source {
        bucket = google_storage_bucket.game_packs.name
        object = var.oral_grader_source_object
      }
    }
  }

  service_config {
    # Strictly scale-to-zero when idle (NEVER always-on!)
    min_instance_count               = 0
    max_instance_count               = 2
    available_memory                 = "512M"
    timeout_seconds                  = 30
    max_instance_request_concurrency = 20
    ingress_settings                 = "ALLOW_ALL"
    service_account_email            = google_service_account.oral_grader_fn[0].email

    environment_variables = {
      GCP_HOST_PROJECT_ID  = local.host_project_id
      STORE_MODE           = "firestore"
      ORAL_GEMINI_MODEL    = "gemini-3.1-flash-lite"
      ORAL_GEMINI_LOCATION = "global"
    }
  }

  depends_on = [
    google_project_service.host_apis,
    google_firestore_database.default,
  ]
}
