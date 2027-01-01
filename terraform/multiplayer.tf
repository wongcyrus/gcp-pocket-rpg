resource "google_service_account" "campus_room" {
  count        = var.enable_multiplayer ? 1 : 0
  project      = local.host_project_id
  account_id   = "campus-room"
  display_name = "Campus multiplayer room (no project roles)"
  depends_on   = [google_project_service.host_apis]
}

resource "google_cloud_run_v2_service" "campus_room" {
  count               = var.enable_multiplayer ? 1 : 0
  project             = local.host_project_id
  name                = "campus-room"
  location            = coalesce(var.multiplayer_region, var.region)
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false

  scaling {
    min_instance_count = 0
    max_instance_count = 1
  }

  template {
    service_account                  = google_service_account.campus_room[0].email
    timeout                          = "3600s"
    max_instance_request_concurrency = 120

    containers {
      name  = "room"
      image = var.multiplayer_image != "" ? var.multiplayer_image : "${local.ar_base}/campus-room:${var.image_tag}"
      ports {
        container_port = 8080
      }
      resources {
        cpu_idle = true
        limits   = { cpu = "1", memory = "512Mi" }
      }
      env {
        name  = "MULTIPLAYER_SIGNER_EMAIL"
        value = google_service_account.platform_api.email
      }
      env {
        name  = "CAMPUS_GEMMA_MODEL"
        value = var.multiplayer_moderator_image != "" ? var.multiplayer_moderator_model : ""
      }
      env {
        name  = "PLATFORM_API_URL"
        value = google_cloud_run_v2_service.platform_api.uri
      }
      env {
        name  = "ALLOWED_ORIGIN"
        value = "https://${google_firebase_hosting_site.web_game.site_id}.web.app,https://${google_firebase_hosting_site.web_game.site_id}.firebaseapp.com"
      }
      startup_probe {
        http_get {
          path = "/health"
          port = 8080
        }
      }
    }
    dynamic "containers" {
      for_each = var.multiplayer_moderator_image == "" ? [] : [var.multiplayer_moderator_image]
      content {
        name  = "gemma"
        image = containers.value
        env {
          name  = "OLLAMA_HOST"
          value = "127.0.0.1:11434"
        }
        resources {
          cpu_idle = true
          limits   = { cpu = "4", memory = "8Gi" }
        }
      }
    }
  }

  lifecycle {
    precondition {
      condition     = var.allow_unauthenticated_platform_api
      error_message = "The browser must be able to reach the Firebase-authenticated platform API to join the room."
    }
  }
}

resource "google_cloud_run_v2_service_iam_member" "campus_room_invoker" {
  count    = var.enable_multiplayer ? 1 : 0
  project  = local.host_project_id
  location = google_cloud_run_v2_service.campus_room[0].location
  name     = google_cloud_run_v2_service.campus_room[0].name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
