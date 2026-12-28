terraform {
  required_version = ">= 1.5.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 5.0.0"
    }
  }
}

variable "student_project_id" {
  type        = string
  description = "Student target GCP project ID to be graded."
}

variable "grader_service_account_email" {
  type        = string
  description = "Grader Worker Service Account email from the host project (terraform output grader_worker_service_account)."
}

variable "impersonate_service_account_email" {
  type        = string
  default     = ""
  description = "Optional student-owned Service Account email in student_project_id for SA impersonation mode."
}

variable "grant_iam_admin" {
  type        = bool
  default     = false
  description = "Set true if grader tasks need roles/resourcemanager.projectIamAdmin in student_project_id."
}

# Cross-project IAM binding allowing the host Grader Worker SA to provision & verify resources
resource "google_project_iam_member" "grader_cross_project_editor" {
  project = var.student_project_id
  role    = "roles/editor"
  member  = "serviceAccount:${var.grader_service_account_email}"
}

resource "google_project_iam_member" "grader_cross_project_iam_admin" {
  count   = var.grant_iam_admin ? 1 : 0
  project = var.student_project_id
  role    = "roles/resourcemanager.projectIamAdmin"
  member  = "serviceAccount:${var.grader_service_account_email}"
}

# Optional Service Account impersonation binding when student configures impersonate_sa
resource "google_service_account_iam_member" "grader_impersonation" {
  count              = var.impersonate_service_account_email != "" ? 1 : 0
  service_account_id = "projects/${var.student_project_id}/serviceAccounts/${var.impersonate_service_account_email}"
  role               = "roles/iam.serviceAccountTokenCreator"
  member             = "serviceAccount:${var.grader_service_account_email}"
}
