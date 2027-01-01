output "host_project_id" {
  value       = local.host_project_id
  description = "Isolated GCP Host Project ID."
}

output "sandbox_project_id" {
  value       = local.sandbox_project_id
  description = "Isolated GCP Sandbox Project ID (empty when create_sandbox_project = false)."
}

output "artifact_registry_repo" {
  value       = "${var.region}-docker.pkg.dev/${local.host_project_id}/${google_artifact_registry_repository.repo.repository_id}"
  description = "Artifact Registry Docker repository URL."
}

output "platform_api_url" {
  value       = google_cloud_run_v2_service.platform_api.uri
  description = "Deployed Cloud Run v2 URL for platform-api."
}

output "multiplayer_room_url" {
  value       = var.enable_multiplayer ? "${replace(google_cloud_run_v2_service.campus_room[0].uri, "https://", "wss://")}/room" : ""
  description = "Browser WebSocket endpoint, empty when multiplayer is disabled."
}

output "grader_worker_url" {
  value       = google_cloud_run_v2_service.grader_worker.uri
  description = "Deployed Cloud Run v2 URL for grader-worker."
}

output "grader_worker_service_account" {
  value       = google_service_account.grader_worker.email
  description = "Service Account email used by grader-worker (provide to student_onboarding module)."
}

output "platform_api_service_account" {
  value       = google_service_account.platform_api.email
  description = "Service Account email used by platform-api and Cloud Workflows."
}

output "game_packs_bucket" {
  value       = google_storage_bucket.game_packs.name
  description = "Cloud Storage bucket for <game>.zip task packs."
}

output "grader_reports_bucket" {
  value       = google_storage_bucket.grader_reports.name
  description = "Cloud Storage bucket for pytest-html grading reports."
}

output "workflow_id" {
  value       = google_workflows_workflow.grader.id
  description = "Cloud Workflows resource ID for grader-state-machine."
}

output "firebase_hosting_site_id" {
  value       = google_firebase_hosting_site.web_game.site_id
  description = "Firebase Hosting site ID hosting web-game static assets."
}

output "web_game_url" {
  value       = google_firebase_hosting_site.web_game.default_url
  description = "Public Firebase Hosting URL for the HKIIT Cloud Guardians web game."
}

output "allow_self_signup" {
  value       = var.allow_self_signup
  description = "Whether public self-registration is enabled in Identity Platform."
}

output "exam_mode" {
  value       = var.exam_mode
  description = "Whether Exam/Test Mode is enabled (direct CloudDex launch, skipping overworld)."
}

output "allow_student_reset" {
  value       = var.allow_student_reset
  description = "Whether students are allowed to reset their marks via POST /api/reset."
}
