variable "create_host_project" {
  type        = bool
  default     = true
  description = "Create a new isolated random-suffixed GCP host project for Platform API, Grader Worker, Firestore, and Firebase Hosting."
}

variable "host_project_prefix" {
  type        = string
  default     = "gcp-pocket-hk"
  description = "Prefix used when create_host_project = true (random 8-hex suffix is appended)."
}

variable "existing_host_project_id" {
  type        = string
  default     = ""
  description = "Existing GCP Project ID to use only when create_host_project = false."
}

variable "create_sandbox_project" {
  type        = bool
  default     = false
  description = "Optional: create a separate isolated random-suffixed GCP sandbox project for developer/instructor E2E testing (false by default; real students connect their own GCP lab projects)."
}

variable "sandbox_project_prefix" {
  type        = string
  default     = "gcp-pocket-lab"
  description = "Prefix used when create_sandbox_project = true (random 8-hex suffix is appended)."
}

variable "billing_account" {
  type        = string
  default     = ""
  description = "GCP Billing Account ID (000000-000000-000000) required when create_host_project or create_sandbox_project is true."
}

variable "org_id" {
  type        = string
  default     = ""
  description = "Optional GCP Organization ID for newly created projects (leave empty for standalone billing accounts)."
}

variable "folder_id" {
  type        = string
  default     = ""
  description = "Optional GCP Folder ID for newly created projects (mutually exclusive with org_id)."
}

variable "grant_sandbox_iam_admin" {
  type        = bool
  default     = true
  description = "Grant roles/resourcemanager.projectIamAdmin to Grader Worker SA on the created sandbox project."
}

variable "region" {
  type        = string
  default     = "asia-east2"
  nullable    = false
  description = "Host region for regional resources. Select a region supported by all services you enable."
}

variable "firestore_location" {
  type        = string
  default     = null
  description = "Firestore Native location; defaults to region. Set explicitly for a multi-region or to preserve the location of an existing database."
}

variable "artifact_registry_repo" {
  type        = string
  default     = "gcp-pocket-rpg"
  description = "Artifact Registry Docker repository ID."
}

variable "image_tag" {
  type        = string
  default     = "latest"
  description = "Docker image tag used when grader_worker_image or platform_api_image is not explicitly overridden."
}

variable "grader_worker_image" {
  type        = string
  default     = ""
  description = "Optional full container image URI for grader-worker. Defaults to Artifact Registry repo/grader-worker:image_tag."
}

variable "platform_api_image" {
  type        = string
  default     = ""
  description = "Optional full container image URI for platform-api. Defaults to Artifact Registry repo/platform-api:image_tag."
}

variable "enable_multiplayer" {
  type        = bool
  default     = false
  description = "Deploy the optional campus room. An instructor must still open a session."
}

variable "multiplayer_region" {
  type        = string
  default     = null
  description = "Optional room region; defaults to the host region without moving existing services."
}

variable "multiplayer_image" {
  type        = string
  default     = ""
  description = "Optional full room image URI; defaults to campus-room:image_tag in the host registry."
}

variable "multiplayer_moderator_image" {
  type        = string
  default     = ""
  description = "Optional operator-built Ollama image with the Gemma 4 moderation model preloaded. Empty keeps the room in fixed-message mode."
}

variable "multiplayer_moderator_model" {
  type        = string
  default     = "gemma4:e2b"
  description = "Exact Ollama Gemma 4 tag bundled in the optional moderator image."
  validation {
    condition     = can(regex("^gemma4:[a-zA-Z0-9._-]{1,60}$", var.multiplayer_moderator_model))
    error_message = "Use a tagged Gemma 4 model (for example gemma4:e2b)."
  }
}

variable "auth_mode" {
  type        = string
  default     = "firebase"
  description = "Platform API authentication mode (must be 'firebase' for Cloud Run deployments)."

  validation {
    condition     = var.auth_mode == "firebase"
    error_message = "Cloud Run deployments must use auth_mode = \"firebase\" (insecure local auth is prohibited in production)."
  }
}

variable "allow_unauthenticated_platform_api" {
  type        = bool
  default     = true
  description = "Whether to grant allUsers roles/run.invoker on platform-api (FastAPI enforces JWT when auth_mode=firebase)."
}

variable "allow_self_signup" {
  type        = bool
  default     = false
  description = "Whether to allow public self-registration in Identity Platform. Disabled (false) by default for security; set true only when intentionally opening registration."
}

variable "exam_mode" {
  type        = bool
  default     = false
  description = "When true, enables Exam/Test Mode (CloudDex shows direct Encounter buttons and opens automatically after sign-in so students can focus on graded GCP tasks without overworld gameplay). Disabled (false) by default."
}

variable "allow_student_reset" {
  type        = bool
  default     = false
  description = "Whether students can call POST /api/reset to clear their marks. Disabled (false) by default for course integrity."
}

variable "admin_emails" {
  type        = string
  default     = ""
  description = "Comma-separated instructor email addresses. Email-based admin access requires a verified Firebase email."
}

variable "admin_uids" {
  type        = string
  default     = ""
  description = "Comma-separated immutable Firebase UIDs allowed to administer the classroom."
}

variable "grader_worker_max_instances" {
  type        = number
  default     = 10
  description = "Maximum Cloud Run instances for grader-worker."
}

variable "platform_api_max_instances" {
  type        = number
  default     = 5
  description = "Maximum Cloud Run instances for platform-api."
}
