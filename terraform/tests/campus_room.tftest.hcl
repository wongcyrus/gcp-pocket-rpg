mock_provider "google" {}
mock_provider "google-beta" {}
mock_provider "random" {}

variables {
  create_host_project      = false
  existing_host_project_id = "classroom-test-project"
}

run "disabled_does_not_provision_or_publish_a_room" {
  command = plan
  assert {
    condition = (
      google_cloud_run_v2_service.platform_api.location == "asia-east2" &&
      google_firestore_database.default.location_id == "asia-east2" &&
      one(google_secret_manager_secret.encounter_token_secret.replication[0].user_managed[0].replicas).location == "asia-east2"
    )
    error_message = "New hosts, including Firestore and the secret replica, must default to Hong Kong."
  }
  assert {
    condition = (
      length(google_cloud_run_v2_service.campus_room) == 0 &&
      length(google_service_account.campus_room) == 0 &&
      length(google_cloud_run_v2_service_iam_member.campus_room_invoker) == 0 &&
      output.multiplayer_room_url == ""
    )
    error_message = "Solo deployments must not provision or advertise a multiplayer endpoint."
  }
}

run "one_region_setting_places_the_entire_regional_stack" {
  command = plan
  variables {
    region             = "europe-west1"
    enable_multiplayer = true
  }
  assert {
    condition = alltrue([for location in [
      google_cloud_run_v2_service.platform_api.location,
      google_cloud_run_v2_service.grader_worker.location,
      google_cloud_run_v2_service.campus_room[0].location,
      google_firestore_database.default.location_id,
      google_artifact_registry_repository.repo.location,
      google_storage_bucket.game_packs.location,
      google_storage_bucket.grader_reports.location,
      google_workflows_workflow.grader.region,
      google_logging_project_bucket_config.application.location,
      one(google_secret_manager_secret.encounter_token_secret.replication[0].user_managed[0].replicas).location
    ] : lower(location) == var.region])
    error_message = "Setting region alone must also move default database and room placement on a new installation."
  }
}

run "room_region_does_not_move_grading" {
  command = plan
  variables {
    enable_multiplayer = true
    region             = "us-central1"
    firestore_location = "nam5"
    multiplayer_region = "asia-east2"
  }

  assert {
    condition = (
      google_cloud_run_v2_service.campus_room[0].location == "asia-east2" &&
      google_cloud_run_v2_service.platform_api.location == "us-central1" &&
      google_cloud_run_v2_service.grader_worker.location == "us-central1" &&
      google_firestore_database.default.location_id == "nam5" &&
      google_cloud_run_v2_service.campus_room[0].scaling[0].max_instance_count == 1 &&
      google_cloud_run_v2_service.campus_room[0].scaling[0].min_instance_count == 0
    )
    error_message = "Adding an HK room must not move student records or change the room's scaling bounds."
  }
}

run "custom_text_adds_private_moderator_only_when_configured" {
  command = plan
  variables {
    enable_multiplayer          = true
    multiplayer_moderator_image = "example.invalid/classroom/moderator:local"
  }
  assert {
    condition     = toset([for c in google_cloud_run_v2_service.campus_room[0].template[0].containers : c.name]) == toset(["room", "gemma"])
    error_message = "The optional model must share the room instance, not expose a separate service."
  }
}
