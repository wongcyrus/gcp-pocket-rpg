output "student_project_id" {
  value       = var.student_project_id
  description = "Onboarded student GCP project ID."
}

output "grader_service_account_email" {
  value       = var.grader_service_account_email
  description = "Host Grader Worker SA granted cross-project access."
}

output "impersonate_service_account_email" {
  value       = var.impersonate_service_account_email
  description = "Optional impersonated SA email in the student project."
}
