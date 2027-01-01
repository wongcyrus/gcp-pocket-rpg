# The built-in buckets cannot be relocated. Route new non-required logs to the host region.
resource "google_logging_project_bucket_config" "application" {
  project        = local.host_project_id
  location       = var.region
  bucket_id      = "pocket-application"
  retention_days = 30
  depends_on     = [google_project_service.host_apis]
}

resource "google_logging_project_sink" "application" {
  project     = local.host_project_id
  name        = "pocket-regional-application"
  destination = "logging.googleapis.com/${google_logging_project_bucket_config.application.id}"
  filter = join(" AND ", [
    for pair in setproduct(["cloudaudit.googleapis.com", "externalaudit.googleapis.com"], ["activity", "system_event", "access_transparency"]) :
    "NOT LOG_ID(\"${pair[0]}/${pair[1]}\")"
  ])
}

resource "google_logging_project_exclusion" "default_application" {
  project     = local.host_project_id
  name        = "pocket-use-regional-bucket"
  description = "Avoid storing a second copy in the global _Default bucket; _Required is unaffected."
  filter      = google_logging_project_sink.application.filter
}
