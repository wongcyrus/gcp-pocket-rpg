// ===========================================================================
// Living GCP Architecture Campus Data (`web-game/gcp-world-data.js`)
//   Zero-DOM ES module mapping HKDI & IVE (Lee Wai Lee) / HKIIT floors,
//   all 101 collectible itemPickups, 24 interactive kiosk micro-quizzes,
//   holographic service landmarks, and 96 campus NPCs to real Google Cloud
//   Architecture Domains & exam/lab-grade concepts.
// ===========================================================================

export const VERIFIED_GCP_ICONS = Object.freeze(
  new Set([
    "apigee",
    "armor",
    "artifactregistry",
    "bigquery",
    "cdn",
    "cloudbuild",
    "cloudshell",
    "composer",
    "compute",
    "dataflow",
    "dataproc",
    "dns",
    "eventarc",
    "firestore",
    "functions",
    "gcp-cloud",
    "gemma",
    "gke",
    "iam",
    "kms",
    "loadbalancing",
    "logging",
    "monitoring",
    "nat",
    "pubsub",
    "run",
    "scheduler",
    "secretmanager",
    "spanner",
    "sql",
    "storage",
    "terraform",
    "trace",
    "vertexai",
    "vpc",
    "workflows",
  ])
);

// ===========================================================================
// 1. FLOOR_GCP_DOMAINS — Every single one of the 36 campus scenes mapped to a
//    Google Cloud Architecture Domain (Towers A/B/C/D = Zones us-central1-a/b/c/d!)
// ===========================================================================
export const FLOOR_GCP_DOMAINS = Object.freeze({
  cloudstarter: {
    domain: "Ingress & Edge Networking",
    subtitle: "Cloud DNS · Load Balancing · Cloud Armor · CDN · IAM · Cloud SQL",
    zoneTag: "Towers A/B/C/D = Zones a/b/c/d · Global Anycast Edge",
    primarySvc: "loadbalancing",
    services: ["dns", "loadbalancing", "armor", "cdn", "iam", "sql"],
    bridgeProtocol: "Open Edge Courtyard · Anycast Ingress",
  },
  floor_mf_b: {
    domain: "Media & Identity Mezzanine (Zone B)",
    subtitle: "IAM · Cloud Run · Cloud Storage · Cloud Scheduler",
    zoneTag: "Tower B = Zone us-central1-b (M/F Mezzanine)",
    primarySvc: "iam",
    services: ["iam", "run", "storage", "scheduler"],
    bridgeProtocol: null,
  },
  floor_mf_cd: {
    domain: "Enterprise Compute Mezzanine (Zones C/D)",
    subtitle: "Compute Engine · IAM · Cloud SQL · Workflows",
    zoneTag: "Towers C/D = Zones us-central1-c/d (M/F Enterprise)",
    primarySvc: "compute",
    services: ["compute", "iam", "sql", "workflows"],
    bridgeProtocol: null,
  },
  floor_mf_ive: {
    domain: "Governance & FinOps Mezzanine (IVE LWL)",
    subtitle: "IAM Organization Policy · Cloud Billing · Cloud Storage",
    zoneTag: "IVE (LWL) VPC · Governance Mezzanine",
    primarySvc: "iam",
    services: ["iam", "storage", "scheduler", "gcp-cloud"],
    bridgeProtocol: null,
  },
  route1: {
    domain: "Serverless & Event-Driven Architecture",
    subtitle: "Cloud Run · Pub/Sub · Eventarc · Cloud Scheduler · Cloud Storage",
    zoneTag: "Towers A/B/C/D = Zones a/b/c/d · Serverless Podium",
    primarySvc: "run",
    services: ["run", "pubsub", "eventarc", "scheduler", "storage"],
    bridgeProtocol: "Pub/Sub & Eventarc Stream",
  },
  floor_2f: {
    domain: "VPC & Hybrid Networking",
    subtitle: "VPC Network · Cloud NAT · Cloud Load Balancing · Cloud DNS",
    zoneTag: "Towers A/B = Zones a/b ↔ IVE (LWL) VPC Peering",
    primarySvc: "vpc",
    services: ["vpc", "nat", "loadbalancing", "dns"],
    bridgeProtocol: "VPC Network Peering (hkdi-vpc ↔ ive-lwl-vpc)",
  },
  f2_c: {
    domain: "Zone C VPC & Build Workshop",
    subtitle: "VPC · Cloud Build · Artifact Registry",
    zoneTag: "Tower C = Zone us-central1-c",
    primarySvc: "vpc",
    services: ["vpc", "cloudbuild", "artifactregistry"],
    bridgeProtocol: null,
  },
  f2_d: {
    domain: "Zone D VPC & Secret Vault",
    subtitle: "VPC · Secret Manager · Cloud KMS",
    zoneTag: "Tower D = Zone us-central1-d",
    primarySvc: "secretmanager",
    services: ["vpc", "secretmanager", "kms"],
    bridgeProtocol: null,
  },
  // 3/F–6/F + 6M/F: Compute, Containers & CI/CD
  f3_a: {
    domain: "Compute & Event Media (Zone A)",
    subtitle: "Compute Engine · Pub/Sub · Cloud Run · Cloud Storage",
    zoneTag: "Tower A = Zone us-central1-a",
    primarySvc: "compute",
    services: ["compute", "pubsub", "run", "storage"],
    bridgeProtocol: null,
  },
  f3_b: {
    domain: "Networking & Web Compute (Zone B)",
    subtitle: "VPC · Cloud NAT · Cloud Load Balancing · Cloud Run",
    zoneTag: "Tower B = Zone us-central1-b",
    primarySvc: "vpc",
    services: ["vpc", "nat", "loadbalancing", "run"],
    bridgeProtocol: null,
  },
  f3_c: {
    domain: "Containers & CI/CD Prototyping (Zone C)",
    subtitle: "Artifact Registry · Cloud Build · IAM",
    zoneTag: "Tower C = Zone us-central1-c",
    primarySvc: "artifactregistry",
    services: ["artifactregistry", "cloudbuild", "iam"],
    bridgeProtocol: null,
  },
  f3_d: {
    domain: "Serverless & Secrets Studio (Zone D)",
    subtitle: "Cloud Run · Secret Manager · Cloud KMS",
    zoneTag: "Tower D = Zone us-central1-d",
    primarySvc: "secretmanager",
    services: ["run", "secretmanager", "kms"],
    bridgeProtocol: null,
  },
  harbor: {
    domain: "Compute, Containers & Cloud Innovation (HKIIT 3/F)",
    subtitle: "GKE · Compute Engine · Cloud Run · Artifact Registry · Cloud Build",
    zoneTag: "LW332 WorldSkills Cloud Innovation Centre · IVE (LWL)",
    primarySvc: "gke",
    services: ["gke", "compute", "run", "artifactregistry", "cloudbuild", "workflows"],
    bridgeProtocol: null,
  },
  f4_a: {
    domain: "Compute & Streaming Pipelines (Zone A)",
    subtitle: "Compute Engine · Pub/Sub · Cloud Run · Cloud Storage",
    zoneTag: "Tower A = Zone us-central1-a",
    primarySvc: "compute",
    services: ["compute", "pubsub", "run", "storage"],
    bridgeProtocol: null,
  },
  f4_b: {
    domain: "VPC & Edge Delivery (Zone B)",
    subtitle: "VPC · Cloud CDN · Cloud Armor",
    zoneTag: "Tower B = Zone us-central1-b",
    primarySvc: "vpc",
    services: ["vpc", "cdn", "armor"],
    bridgeProtocol: null,
  },
  f4_c: {
    domain: "Artifact Supply Chain (Zone C)",
    subtitle: "Artifact Registry · Cloud Build · Binary Authorization",
    zoneTag: "Tower C = Zone us-central1-c",
    primarySvc: "artifactregistry",
    services: ["artifactregistry", "cloudbuild", "kms"],
    bridgeProtocol: null,
  },
  f4_d: {
    domain: "Serverless Workflows & Secrets (Zone D)",
    subtitle: "Cloud Run · Secret Manager · Workflows",
    zoneTag: "Tower D = Zone us-central1-d",
    primarySvc: "run",
    services: ["run", "secretmanager", "workflows"],
    bridgeProtocol: null,
  },
  lw4: {
    domain: "Compute, Containers & CI/CD (IVE 4/F)",
    subtitle: "Compute Engine · Cloud Build · VPC · Cloud Storage",
    zoneTag: "IVE (LWL) 4/F · Compute & Engineering Labs",
    primarySvc: "compute",
    services: ["compute", "cloudbuild", "vpc", "storage"],
    bridgeProtocol: null,
  },
  f5_a: {
    domain: "Event-Driven Compute (Zone A)",
    subtitle: "Pub/Sub · Compute Engine · Cloud Functions",
    zoneTag: "Tower A = Zone us-central1-a",
    primarySvc: "pubsub",
    services: ["pubsub", "compute", "functions"],
    bridgeProtocol: null,
  },
  f5_b: {
    domain: "Hybrid Networking & APIs (Zone B)",
    subtitle: "VPC · Apigee · Cloud Load Balancing",
    zoneTag: "Tower B = Zone us-central1-b",
    primarySvc: "vpc",
    services: ["vpc", "apigee", "loadbalancing"],
    bridgeProtocol: null,
  },
  f5_c: {
    domain: "Data Engineering & Storage (Zone C)",
    subtitle: "BigQuery · Firestore · Dataflow",
    zoneTag: "Tower C = Zone us-central1-c",
    primarySvc: "bigquery",
    services: ["bigquery", "firestore", "dataflow"],
    bridgeProtocol: null,
  },
  f5_d: {
    domain: "Kubernetes & Workload Identity (Zone D)",
    subtitle: "GKE · Secret Manager · IAM",
    zoneTag: "Tower D = Zone us-central1-d",
    primarySvc: "gke",
    services: ["gke", "secretmanager", "iam"],
    bridgeProtocol: null,
  },
  lw5: {
    domain: "Containers, CI/CD & Automation (IVE 5/F)",
    subtitle: "GKE · Cloud Build · Artifact Registry · Workflows",
    zoneTag: "IVE (LWL) 5/F · Automated Pipelines",
    primarySvc: "cloudbuild",
    services: ["gke", "cloudbuild", "artifactregistry", "workflows"],
    bridgeProtocol: null,
  },
  f6_a: {
    domain: "Async Orchestration (Zone A)",
    subtitle: "Pub/Sub · Cloud Run · Workflows · Cloud Storage",
    zoneTag: "Tower A = Zone us-central1-a",
    primarySvc: "pubsub",
    services: ["pubsub", "run", "workflows", "storage"],
    bridgeProtocol: null,
  },
  f6_b: {
    domain: "Private Egress & VPC Security (Zone B)",
    subtitle: "VPC · Cloud NAT · Cloud Armor",
    zoneTag: "Tower B = Zone us-central1-b",
    primarySvc: "nat",
    services: ["vpc", "nat", "armor"],
    bridgeProtocol: null,
  },
  f6_c: {
    domain: "Analytics Warehouse Prep (Zone C)",
    subtitle: "BigQuery · Dataflow · Cloud Composer",
    zoneTag: "Tower C = Zone us-central1-c",
    primarySvc: "bigquery",
    services: ["bigquery", "dataflow", "composer"],
    bridgeProtocol: null,
  },
  f6_d: {
    domain: "GKE Cluster Operations (Zone D)",
    subtitle: "GKE · Artifact Registry · Cloud Monitoring",
    zoneTag: "Tower D = Zone us-central1-d",
    primarySvc: "gke",
    services: ["gke", "artifactregistry", "monitoring"],
    bridgeProtocol: null,
  },
  lw6: {
    domain: "Optical Compute & Network Telemetry (IVE 6/F)",
    subtitle: "Cloud NAT · VPC · Compute Engine · Cloud Storage",
    zoneTag: "IVE (LWL) 6/F · Precision Systems",
    primarySvc: "nat",
    services: ["nat", "vpc", "compute", "storage"],
    bridgeProtocol: null,
  },
  lw6m: {
    domain: "Precision Timing & Distributed State (IVE 6M/F)",
    subtitle: "Firestore · BigQuery · Cloud Scheduler · Spanner TrueTime",
    zoneTag: "IVE (LWL) 6M/F · Horology & TrueTime",
    primarySvc: "firestore",
    services: ["firestore", "bigquery", "scheduler", "spanner"],
    bridgeProtocol: null,
  },
  forest: {
    domain: "Data, Analytics & Security",
    subtitle: "BigQuery · Firestore · IAM · Secret Manager · Cloud KMS",
    zoneTag: "Towers A/B/C/D = Zones a/b/c/d · 7/F Tabletop",
    primarySvc: "bigquery",
    services: ["bigquery", "firestore", "iam", "secretmanager", "kms"],
    bridgeProtocol: "Private Service Connect & IAM Trust",
  },
  ridge: {
    domain: "Observability, SRE & HKIIT Cloud Core",
    subtitle: "Cloud Monitoring · Cloud Logging · Cloud Trace · GKE · Vertex AI",
    zoneTag: "Towers A/B/C/D = Zones a/b/c/d · 8/F SRE Deck",
    primarySvc: "monitoring",
    services: ["monitoring", "logging", "trace", "gke", "vertexai"],
    bridgeProtocol: "Cloud Telemetry & SRE Pipeline",
  },
  sanctuary: {
    domain: "AI & Multi-Region Summit",
    subtitle: "Vertex AI · Gemma · Cloud Spanner · Terraform IaC",
    zoneTag: "Towers A/B/C/D = Zones a/b/c/d · 9/F Global Summit",
    primarySvc: "vertexai",
    services: ["vertexai", "gemma", "spanner", "terraform"],
    bridgeProtocol: "Global Multi-Region Sync",
  },
  f10_a: {
    domain: "Summit Compute Pavilion (Zone A)",
    subtitle: "Compute Engine · GKE · Terraform",
    zoneTag: "Tower A = Zone us-central1-a (10/F Top)",
    primarySvc: "compute",
    services: ["compute", "gke", "terraform"],
    bridgeProtocol: null,
  },
  f10_b: {
    domain: "Summit Observability Pavilion (Zone B)",
    subtitle: "Cloud Monitoring · IAM · Cloud Trace",
    zoneTag: "Tower B = Zone us-central1-b (10/F Top)",
    primarySvc: "monitoring",
    services: ["monitoring", "iam", "trace"],
    bridgeProtocol: null,
  },
  f10_c: {
    domain: "Summit Audit & Logging Pavilion (Zone C)",
    subtitle: "Cloud Logging · Cloud Scheduler · IAM",
    zoneTag: "Tower C = Zone us-central1-c (10/F Top)",
    primarySvc: "logging",
    services: ["logging", "scheduler", "iam"],
    bridgeProtocol: null,
  },
  f10_d: {
    domain: "Executive AI & Multi-Region Summit (Zone D)",
    subtitle: "Vertex AI · Gemma · Cloud Spanner · Terraform",
    zoneTag: "Tower D = Zone us-central1-d (10/F Top)",
    primarySvc: "vertexai",
    services: ["vertexai", "gemma", "spanner", "terraform"],
    bridgeProtocol: null,
  },
});

// ===========================================================================
// 2. ALL 101 COLLECTIBLE GCP ARCHITECTURE CONCEPT FLASHCARDS (1-to-1 with itemPickups)
// ===========================================================================
const CONCEPT_ENTRIES = [
  // G/F cloudstarter (12) — Ingress & Edge
  ["cloudstarter-item-1", "cloudstarter", "dns", "Cloud DNS Anycast Routing", "Cloud DNS serves authoritative DNS records from global anycast edge locations with 100% SLA availability."],
  ["cloudstarter-item-2", "cloudstarter", "loadbalancing", "Global External Application Load Balancer", "A single anycast IP routes HTTP(S) traffic to the closest healthy regional backend across Google's global network."],
  ["cloudstarter-item-3", "cloudstarter", "armor", "Cloud Armor Adaptive WAF", "Blocks Layer 7 DDoS, SQLi, and XSS attacks at the Google edge before malicious requests ever reach your backends."],
  ["cloudstarter-item-4", "cloudstarter", "cdn", "Cloud CDN Edge Caching", "Caches static assets and cacheable API responses at global edge PoPs, cutting latency and origin egress costs."],
  ["cloudstarter-item-5", "cloudstarter", "iam", "IAM Principle of Least Privilege", "Grant predefined or custom IAM roles at the narrowest resource scope (project/bucket/service) instead of basic Owner/Editor roles."],
  ["cloudstarter-item-6", "cloudstarter", "apigee", "Apigee API Gateway & Quotas", "Protects enterprise APIs with OAuth2 verification, spike arrest rate limiting, and developer portal analytics."],
  ["cloudstarter-item-7", "cloudstarter", "sql", "Cloud SQL High Availability (HA)", "Regional Cloud SQL HA maintains a synchronous standby replica in a secondary zone for automatic failover."],
  ["cloudstarter-item-8", "cloudstarter", "loadbalancing", "Backend Health Checks & Failover", "Load balancer health probes automatically drain unhealthy instances and shift traffic to healthy zones."],
  ["cloudstarter-item-9", "cloudstarter", "cdn", "Signed URLs & Signed Cookies", "Time-limited cryptographic tokens grant private access to cached Cloud CDN media without exposing public buckets."],
  ["cloudstarter-item-10", "cloudstarter", "dns", "DNSSEC Cryptographic Validation", "Signs Cloud DNS zone records with cryptographic keys to prevent DNS spoofing and cache-poisoning attacks."],
  ["cloudstarter-item-11", "cloudstarter", "iam", "Service Account Impersonation", "Use short-lived impersonated credentials instead of downloading long-lived JSON service account keys."],
  ["cloudstarter-item-12", "cloudstarter", "sql", "Cloud SQL Auth Proxy", "The proxy uses IAM to authorize connections and TLS to encrypt traffic to Cloud SQL. Database login is separate: use a database password or configure IAM database authentication."],

  // M/F B (3)
  ["floor_mf_b-item-1", "floor_mf_b", "run", "Cloud Run Traffic Splitting", "Gradually route 10% -> 50% -> 100% of live traffic across immutable container revisions for safe canary releases."],
  ["floor_mf_b-item-2", "floor_mf_b", "storage", "Cloud Storage Object Versioning", "Retains noncurrent object versions automatically so accidental overwrites or deletes can be rolled back."],
  ["floor_mf_b-item-3", "floor_mf_b", "scheduler", "Cloud Scheduler Cron Triggers", "Fully managed enterprise cron job service that invokes Cloud Run, Pub/Sub, or HTTP targets with automatic retries."],

  // M/F C/D (3)
  ["floor_mf_cd-item-1", "floor_mf_cd", "compute", "Managed Instance Groups (MIG)", "Auto-scales and auto-heals identical Compute Engine VMs across multiple zones using an instance template."],
  ["floor_mf_cd-item-2", "floor_mf_cd", "workflows", "Cloud Workflows Orchestration", "Serverless state machine chaining HTTP APIs, Cloud Run, and BigQuery jobs with built-in retries and error handling."],
  ["floor_mf_cd-item-3", "floor_mf_cd", "sql", "Cloud SQL Read Replicas", "Offload read-heavy reporting queries onto asynchronous read replicas across regions without slowing the primary DB."],

  // M/F IVE (4)
  ["floor_mf_ive-item-1", "floor_mf_ive", "iam", "Organization Policy Constraints", "Enforce centralized guardrails like disabling external VM IPs or restricting allowed GCP regions across every project."],
  ["floor_mf_ive-item-2", "floor_mf_ive", "storage", "Uniform Bucket-Level Access", "Disables legacy object ACLs so every permission in a Cloud Storage bucket is governed cleanly by IAM."],
  ["floor_mf_ive-item-3", "floor_mf_ive", "gcp-cloud", "Resource Hierarchy Inheritance", "IAM policies flow downward from Organization -> Folders -> Projects -> Resources and are strictly additive."],
  ["floor_mf_ive-item-4", "floor_mf_ive", "iam", "IAM Deny Policies", "Explicitly block sensitive actions (like deleting KMS keys) for principals even if they hold broader allow roles."],

  // 1/F route1 (12) — Serverless & Event-Driven
  ["route1-item-1", "route1", "run", "Cloud Run Scale-to-Zero", "Scales stateless containers down to zero instances when idle so you pay only for request-handling CPU/memory."],
  ["route1-item-2", "route1", "pubsub", "Pub/Sub At-Least-Once Delivery", "Decouples publishers from subscribers globally with durable message storage; design consumers to be idempotent."],
  ["route1-item-3", "route1", "pubsub", "Pub/Sub Dead-Letter Topics", "Automatically forwards repeatedly failing messages after max delivery attempts to a separate topic for inspection."],
  ["route1-item-4", "route1", "eventarc", "Eventarc CloudEvents Routing", "Routes Cloud Audit Logs, Cloud Storage uploads, and Pub/Sub triggers directly to Cloud Run using standard CloudEvents."],
  ["route1-item-5", "route1", "run", "Cloud Run Concurrency Tuning", "Each Cloud Run container handles up to 1,000 concurrent requests, dramatically reducing cold starts and billing."],
  ["route1-item-6", "route1", "functions", "Cloud Run Functions (2nd Gen)", "Event-driven functions powered by Cloud Run with longer timeouts, higher concurrency, and native Eventarc integration."],
  ["route1-item-7", "route1", "storage", "Cloud Storage Lifecycle Rules", "Automatically transition aging objects from Standard to Nearline, Coldline, or Archive storage to optimize cost."],
  ["route1-item-8", "route1", "run", "Cloud Run Minimum Instances", "Keep warm min-instances ready on latency-sensitive APIs to eliminate cold-start delays during traffic bursts."],
  ["route1-item-9", "route1", "scheduler", "Serverless Batch Jobs with Cloud Run Jobs", "Execute run-to-completion containerized batch tasks on a schedule without managing persistent worker VMs."],
  ["route1-item-10", "route1", "pubsub", "Pub/Sub Ordering Keys & Filtering", "Guarantee per-key message order and filter messages at the subscription layer to avoid waking unnecessary services."],
  ["route1-item-11", "route1", "storage", "Dual-Region & Turbo Replication", "Replicates Cloud Storage buckets across two chosen regions with a 15-minute RPO for mission-critical durability."],
  ["route1-item-12", "route1", "eventarc", "Audit Log Event Triggers", "Trigger automated remediation or notifications whenever specific GCP IAM or BigQuery API calls appear in Cloud Audit Logs."],

  // 2/F floor_2f (11) — VPC & Hybrid Networking
  ["floor_2f-item-1", "floor_2f", "vpc", "Global VPC with Regional Subnets", "A single GCP VPC spans the globe while each subnet lives in one region and covers all zones inside that region."],
  ["floor_2f-item-2", "floor_2f", "vpc", "VPC Network Peering", "Connects two VPCs (like hkdi-vpc and ive-lwl-vpc) over private RFC 1918 IPs with zero public internet hop; peering is non-transitive."],
  ["floor_2f-item-3", "floor_2f", "nat", "Cloud NAT Private Egress", "Lets VMs without external IP addresses download patches and reach external APIs while blocking unsolicited inbound traffic."],
  ["floor_2f-item-4", "floor_2f", "vpc", "Shared VPC Host & Service Projects", "Central networking teams manage subnets/firewalls in one Host Project while app teams deploy workloads in Service Projects."],
  ["floor_2f-item-5", "floor_2f", "loadbalancing", "Internal Application Load Balancer", "Distributes private Envoy-based HTTP(S) traffic between internal microservices inside your VPC without public exposure."],
  ["floor_2f-item-6", "floor_2f", "vpc", "VPC Firewall Rules & Network Tags", "Stateful ingress/egress rules evaluate by priority (lowest number wins) and can target VMs by Service Account or tag."],
  ["floor_2f-item-7", "floor_2f", "dns", "Private Cloud DNS Zones", "Resolve internal service hostnames (e.g. api.lwl.internal) exclusively inside authorized VPC networks."],
  ["floor_2f-item-8", "floor_2f", "vpc", "Private Google Access", "Allows internal-IP-only VMs to reach Google Cloud APIs (Storage, BigQuery, Artifact Registry) over Google's private backbone."],
  ["floor_2f-item-9", "floor_2f", "vpc", "HA VPN 99.99% SLA Hybrid Link", "Redundant dual-interface IPsec tunnels with Cloud Router BGP dynamic routing connect on-prem campuses to GCP."],
  ["floor_2f-item-10", "floor_2f", "loadbalancing", "Direct VPC Egress for Cloud Run", "Sends serverless Cloud Run outbound traffic straight into your VPC subnet without needing a separate VPC Access Connector."],
  ["floor_2f-item-11", "floor_2f", "vpc", "VPC Flow Logs Network Visibility", "Samples VM network flows every 5 seconds to audit cross-subnet latency, firewall drops, and unexpected egress."],

  // 3/F harbor LW3 (4) — Compute, Containers & Cloud Innovation
  ["harbor-item-1", "harbor", "gke", "GKE Autopilot Fully Managed Nodes", "Google manages node provisioning, security patching, and bin-packing so you pay only for running Pod CPU/memory."],
  ["harbor-item-2", "harbor", "cloudbuild", "Cloud Build Serverless CI/CD", "Builds container images, runs tests, and deploys to GKE/Cloud Run from declarative cloudbuild.yaml pipelines."],
  ["harbor-item-3", "harbor", "gke", "GKE Workload Identity Federation", "Binds Kubernetes ServiceAccounts directly to IAM Service Accounts with zero exported JSON keys."],
  ["harbor-item-4", "harbor", "artifactregistry", "Artifact Registry Vulnerability Scanning", "Automatically scans Docker images and language packages for OS CVEs before deployment."],

  // 4/F lw4 (4)
  ["lw4-item-1", "lw4", "compute", "Spot VMs for Fault-Tolerant Batch", "Save 60–91% on Compute Engine batch jobs and stateless workers that gracefully handle short preemption notices."],
  ["lw4-item-2", "lw4", "compute", "Shielded VMs & vTPM Integrity", "Protects Compute Engine instances against rootkits and boot-level malware using Secure Boot and measured vTPM integrity."],
  ["lw4-item-3", "lw4", "cloudshell", "Cloud Shell Ephemeral Dev Environment", "Browser-accessible Debian shell preloaded with gcloud, kubectl, and terraform plus 5 GB persistent $HOME storage."],
  ["lw4-item-4", "lw4", "compute", "Live Migration During Host Maintenance", "Compute Engine seamlessly migrates running VMs across physical hosts with zero reboot during infrastructure updates."],

  // 5/F lw5 (4)
  ["lw5-item-1", "lw5", "artifactregistry", "Binary Authorization Deploy Gates", "Requires cryptographic build attestations before GKE or Cloud Run allows a container image into production."],
  ["lw5-item-2", "lw5", "gke", "Horizontal & Vertical Pod Autoscaling", "HPA scales replica count on CPU/custom metrics while VPA right-sizes container CPU/memory requests automatically."],
  ["lw5-item-3", "lw5", "cloudbuild", "Cloud Deploy Progressive Delivery", "Manages declarative promotion pipelines across dev -> staging -> prod with approvals and one-click rollbacks."],
  ["lw5-item-4", "lw5", "gke", "GKE Gateway API Traffic Routing", "Kubernetes-native successor to Ingress enabling multi-cluster routing, header matching, and weighted canary splits."],

  // 6/F lw6 (4)
  ["lw6-item-1", "lw6", "nat", "Cloud NAT Port Allocation & Logging", "Enable dynamic port allocation and NAT translation logs to avoid SNAT exhaustion under bursty outbound traffic."],
  ["lw6-item-2", "lw6", "compute", "Committed Use Discounts (CUD)", "Commit to 1-year or 3-year steady Compute/GKE/Cloud Run spend for deep predictable cost savings up to 57%."],
  ["lw6-item-3", "lw6", "vpc", "Packet Mirroring Deep Inspection", "Clones VPC subnet traffic to an internal security collector appliance for IDS/IPS analysis without adding latency."],
  ["lw6-item-4", "lw6", "storage", "Cloud Storage Autoclass", "Automatically moves objects between Hot and Cold storage classes based on per-object access patterns."],

  // 6M/F lw6m (4)
  ["lw6m-item-1", "lw6m", "spanner", "Cloud Spanner TrueTime Atomic Clocks", "GPS and atomic clocks bound global clock uncertainty so Spanner delivers external consistency across continents."],
  ["lw6m-item-2", "lw6m", "firestore", "Firestore Offline Sync & Real-Time Listeners", "Serverless document DB that pushes live snapshot updates to mobile/web clients and queues writes offline."],
  ["lw6m-item-3", "lw6m", "dataflow", "Dataflow Unified Stream & Batch (Beam)", "Serverless Apache Beam runner with automatic worker scaling, event-time windowing, and watermarks for late data."],
  ["lw6m-item-4", "lw6m", "composer", "Cloud Composer Managed Apache Airflow", "Orchestrates complex multi-step DAGs across BigQuery, Dataproc, and Dataflow with Python task definitions."],

  // 7/F forest (12) — Data, Analytics & Security
  ["forest-item-1", "forest", "bigquery", "BigQuery Columnar Storage & Capacitor", "Reads only the columns referenced in your SQL query, dramatically lowering bytes scanned and query latency."],
  ["forest-item-2", "forest", "bigquery", "BigQuery Partitioning & Clustering", "Partition by date and cluster by high-cardinality filter keys to prune petabyte tables down to megabytes."],
  ["forest-item-3", "forest", "bigquery", "BigQuery Authorized Views & Row-Level Security", "Share filtered analytics safely across departments without exposing underlying raw PII tables."],
  ["forest-item-4", "forest", "secretmanager", "Secret Manager Automatic Rotation", "Stores API keys and DB passwords encrypted at rest with versioned access audit logs and Pub/Sub rotation hooks."],
  ["forest-item-5", "forest", "kms", "Customer-Managed Encryption Keys (CMEK)", "Control key lifecycle, rotation, and instant revocation in Cloud KMS for BigQuery, Storage, and Cloud SQL data."],
  ["forest-item-6", "forest", "iam", "VPC Service Controls Security Perimeter", "Creates a data-exfiltration perimeter around BigQuery and Storage so even stolen credentials cannot copy data out."],
  ["forest-item-7", "forest", "dataproc", "Dataproc Ephemeral Spark Clusters", "Store datasets in Cloud Storage instead of HDFS so Spark/Hadoop clusters spin up in 90s and shut down right after jobs finish."],
  ["forest-item-8", "forest", "bigquery", "BigQuery ML In-Database Training", "Train forecasting, classification, and LLM inference models directly inside BigQuery using standard SQL."],
  ["forest-item-9", "forest", "firestore", "Firestore Composite Indexes & TTL Policies", "Accelerate multi-field queries with composite indexes and auto-expire stale session documents using TTL."],
  ["forest-item-10", "forest", "kms", "Cloud HSM Hardware-Backed Keys", "Generate and store FIPS 140-2 Level 3 validated cryptographic keys inside dedicated Google-managed hardware modules."],
  ["forest-item-11", "forest", "bigquery", "BigQuery Storage Write API", "High-throughput streaming ingestion with exactly-once semantics and schema validation directly into BigQuery tables."],
  ["forest-item-12", "forest", "iam", "Sensitive Data Protection (DLP) De-Identification", "Detects and redacts credit cards, HKIDs, and emails before datasets land in shared analytics lakes."],

  // 8/F ridge (13) — Observability & SRE
  ["ridge-item-1", "ridge", "monitoring", "Cloud Monitoring SLO Burn Rate Alerts", "Alert SREs when error budget burn rate threatens your 99.9% SLO instead of paging on noisy CPU spikes."],
  ["ridge-item-2", "ridge", "logging", "Cloud Logging Log-Based Metrics", "Convert structured JSON application logs into real-time Cloud Monitoring dashboards and alert policies."],
  ["ridge-item-3", "ridge", "trace", "Cloud Trace Distributed Latency Spans", "Follow a single user request across Load Balancer -> Cloud Run -> Firestore to pinpoint exact tail-latency bottlenecks."],
  ["ridge-item-4", "ridge", "logging", "Cloud Logging Sinks to BigQuery & GCS", "Route long-term security and audit logs cheaply into BigQuery for SQL investigation or Cloud Storage for compliance."],
  ["ridge-item-5", "ridge", "monitoring", "Global Uptime Checks & Synthetic Probes", "Continuously verify HTTPS endpoints from multiple global regions and page on multi-region failures."],
  ["ridge-item-6", "ridge", "logging", "Cloud Audit Logs (Admin vs Data Access)", "Admin Activity logs are always on and free; enable Data Access logs selectively on sensitive Storage/BigQuery buckets."],
  ["ridge-item-7", "ridge", "gke", "GKE Multi-Zone Regional Clusters", "Replicates the Kubernetes control plane across 3 zones so a single zone outage never interrupts cluster APIs."],
  ["ridge-item-8", "ridge", "monitoring", "Google Cloud Managed Service for Prometheus", "Drop-in PromQL metric collection across GKE and Cloud Run without managing your own Prometheus servers."],
  ["ridge-item-9", "ridge", "trace", "OpenTelemetry Unified Instrumentation", "Vendor-neutral SDK exporting traces, metrics, and logs directly into Cloud Trace and Cloud Monitoring."],
  ["ridge-item-10", "ridge", "monitoring", "Error Reporting Automatic Grouping", "Aggregates stack traces across Cloud Run, GKE, and Functions and notifies you immediately when a new exception appears."],
  ["ridge-item-11", "ridge", "gke", "Pod Disruption Budgets & Graceful Shutdown", "Guarantee minimum available replicas during node upgrades and handle SIGTERM cleanly before draining traffic."],
  ["ridge-item-12", "ridge", "logging", "Log Bucket Retention & Analytics", "Query terabytes of structured logs directly in Cloud Logging Log Analytics using familiar BigQuery SQL syntax."],
  ["ridge-item-13", "ridge", "vertexai", "Gemini Cloud Assist for SRE Triage", "Accelerates root-cause analysis by summarizing correlated log anomalies, traces, and config diffs during incidents."],

  // 9/F sanctuary (11) — AI & Multi-Region Summit
  ["sanctuary-item-1", "sanctuary", "vertexai", "Vertex AI Grounding with Search & RAG", "Anchors LLM outputs to verified enterprise documents and Google Search to drastically reduce hallucinations."],
  ["sanctuary-item-2", "sanctuary", "gemma", "Gemma Open-Weight On-Device & Cloud Models", "Lightweight Google open models run locally via WebGPU/LiteRT-LM or scale elastically on Vertex AI GPUs/TPUs."],
  ["sanctuary-item-3", "sanctuary", "spanner", "Cloud Spanner Multi-Region Active-Active", "Delivers 99.999% availability with strongly consistent SQL writes across continents and horizontal node scaling."],
  ["sanctuary-item-4", "sanctuary", "terraform", "Terraform Infrastructure as Code (IaC)", "Declare VPCs, GKE clusters, IAM bindings, and Cloud Run services in version-controlled HCL with remote GCS state."],
  ["sanctuary-item-5", "sanctuary", "vertexai", "Vertex AI Vector Search (Embeddings)", "Sub-millisecond approximate nearest-neighbor retrieval over billions of multimodal embeddings for production RAG."],
  ["sanctuary-item-6", "sanctuary", "vertexai", "Vertex AI Model Registry & Endpoints", "Version-control fine-tuned models, split live prediction traffic across model versions, and monitor feature drift."],
  ["sanctuary-item-7", "sanctuary", "vertexai", "Vertex AI Pipelines (Kubeflow)", "Reproducible serverless ML pipelines automating dataset prep, training, evaluation gates, and model deployment."],
  ["sanctuary-item-8", "sanctuary", "gemma", "Quantized INT4/WebGPU Edge Inference", "4-bit quantization shrinks Gemma weights into browser OPFS/WebGPU memory for zero-latency private NPC chat."],
  ["sanctuary-item-9", "sanctuary", "spanner", "Spanner Interleaved Tables & Hotspotting Avoidance", "Avoid monotonic sequential keys; use UUIDv4 or bit-reversed sequences to spread writes evenly across splits."],
  ["sanctuary-item-10", "sanctuary", "terraform", "Infrastructure Manager & Drift Detection", "Google-managed Terraform execution that continuously audits live GCP resources against your Git source of truth."],
  ["sanctuary-item-11", "sanctuary", "vertexai", "Vertex AI Feature Store", "Serves low-latency online ML features consistently across both offline BigQuery training and live inference."],
];

export const ALL_GCP_CONCEPT_CATALOG = Object.freeze(
  CONCEPT_ENTRIES.map(([id, sceneId, svc, conceptTitle, concept]) => {
    const floorDom = FLOOR_GCP_DOMAINS[sceneId];
    return Object.freeze({
      id,
      sceneId,
      svc,
      conceptTitle,
      concept,
      domain: floorDom ? floorDom.domain : "Google Cloud Architecture",
    });
  })
);

const CONCEPT_BY_ID = new Map(ALL_GCP_CONCEPT_CATALOG.map((c) => [c.id, c]));

export function getPickupGcpConcept(pickup, sceneId = "cloudstarter") {
  if (pickup && pickup.id && CONCEPT_BY_ID.has(pickup.id)) {
    return CONCEPT_BY_ID.get(pickup.id);
  }
  const dom = FLOOR_GCP_DOMAINS[sceneId] || FLOOR_GCP_DOMAINS.cloudstarter;
  return {
    id: pickup?.id || `${sceneId}-concept`,
    sceneId,
    svc: dom.primarySvc,
    conceptTitle: `${dom.domain} Field Note`,
    concept: pickup?.note || `Explore ${dom.subtitle} across the HKDI & IVE (LWL) campus.`,
    domain: dom.domain,
  };
}

// ===========================================================================
// 3. GCP_KIOSK_QUIZZES — 24 Floor-Themed 4-Choice GCP Scenario Micro-Quizzes
// ===========================================================================
export const GCP_KIOSK_QUIZZES = Object.freeze([
  // G/F cloudstarter (4) — Ingress & Edge
  {
    id: "quiz-gf-1",
    sceneId: "cloudstarter",
    domain: "Ingress & Edge Networking",
    svc: "armor",
    title: "Block Edge Layer-7 DDoS",
    hint: "Look for a firewall that inspects web requests before they reach the app.",
    question: "An HKDI exhibition web app behind a Global External Application Load Balancer is hit by a Layer-7 SQLi & DDoS flood. Which GCP service blocks malicious traffic at the edge?",
    options: ["Cloud Armor Security Policy", "Cloud NAT Gateway", "Cloud Scheduler", "VPC Flow Logs"],
    correctIdx: 0,
    explanation: "Cloud Armor integrates directly with Google's Global External Application Load Balancer to enforce WAF and DDoS rules at the network edge.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-gf-2",
    sceneId: "cloudstarter",
    domain: "Ingress & Edge Networking",
    svc: "cdn",
    title: "Cut Global Asset Latency",
    hint: "Which option caches copies close to visitors?",
    question: "Overseas visitors streaming portfolio images from Cloud Storage report high latency. What is the lowest-effort way to serve static assets from edge PoPs worldwide?",
    options: ["Deploy VMs in 20 regions", "Enable Cloud CDN on a Global External LB", "Switch to Coldline storage", "Add Cloud NAT rules"],
    correctIdx: 1,
    explanation: "Enabling Cloud CDN on an External Application Load Balancer with a Cloud Storage backend bucket caches static files at Google's global edge locations.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-gf-3",
    sceneId: "cloudstarter",
    domain: "Ingress & Edge Networking",
    svc: "sql",
    title: "Secure Cloud SQL Connection",
    hint: "A private address tells the app where to connect. What encrypts the traffic and proves who is logging in?",
    question: "The Pacific Coffee backend can reach Cloud SQL for MySQL over private IP. How can it encrypt traffic to Cloud SQL and log in with its service account instead of a database password?",
    options: ["Use private IP alone", "Use the Cloud SQL Auth Proxy with automatic IAM database authentication", "Use a database password over TLS", "Grant Cloud SQL Client and connect directly without TLS"],
    correctIdx: 1,
    explanation: "Private IP provides a network path, not encryption or login. The proxy encrypts traffic to Cloud SQL with TLS. With IAM database authentication enabled and the service account added as a database user, the proxy can refresh login tokens automatically.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-gf-4",
    sceneId: "cloudstarter",
    domain: "Ingress & Edge Networking",
    svc: "iam",
    title: "Least-Privilege Bucket Access",
    hint: "Check both the permissions and where the role is granted.",
    question: "An intern only needs to read files inside one Cloud Storage bucket. Which IAM role follows the Principle of Least Privilege?",
    options: ["roles/owner on the project", "roles/editor on the project", "roles/storage.objectViewer on that single bucket", "roles/storage.admin on the org"],
    correctIdx: 2,
    explanation: "Assigning roles/storage.objectViewer scoped specifically to that bucket grants read-only object access without excessive privileges.",
    xpReward: 15,
    ballReward: 1,
  },

  // 1/F route1 (4) — Serverless & Event-Driven
  {
    id: "quiz-1f-1",
    sceneId: "route1",
    domain: "Serverless & Event-Driven Architecture",
    svc: "run",
    title: "Zero-Idle Container Hosting",
    hint: "Which service starts containers on demand without an always-on VM?",
    question: "A student event registration microservice receives bursty traffic during orientation week and zero traffic overnight. Which compute option scales to zero automatically?",
    options: ["Cloud Run", "Compute Engine Standard VM", "Bare Metal Solution", "Cloud Spanner"],
    correctIdx: 0,
    explanation: "Cloud Run runs stateless containers serverlessly, automatically scaling up for bursts and scaling down to zero when idle.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-1f-2",
    sceneId: "route1",
    domain: "Serverless & Event-Driven Architecture",
    svc: "pubsub",
    title: "Handle Poison-Pill Messages",
    hint: "Where could a message go after too many failed retries?",
    question: "A Pub/Sub subscriber crashes repeatedly on malformed JSON payloads, stalling queue processing. Which Pub/Sub feature isolates failing messages cleanly?",
    options: ["Dead-Letter Topic with max delivery attempts", "Cloud CDN caching", "VPC Peering", "Cloud DNSSEC"],
    correctIdx: 0,
    explanation: "Configuring a Dead-Letter Topic moves repeatedly unacknowledged messages out of the main subscription after N retries for safe debugging.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-1f-3",
    sceneId: "route1",
    domain: "Serverless & Event-Driven Architecture",
    svc: "eventarc",
    title: "Trigger Cloud Run on File Upload",
    hint: "An upload is an event. What routes events to a service?",
    question: "You want a Cloud Run service to auto-generate thumbnails the moment a design student uploads a PNG to a Cloud Storage bucket. Which service connects them natively?",
    options: ["Eventarc", "Cloud NAT", "Cloud Trace", "Cloud Armor"],
    correctIdx: 0,
    explanation: "Eventarc delivers CloudEvents from Cloud Storage (and 130+ Google sources) directly to Cloud Run endpoints.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-1f-4",
    sceneId: "route1",
    domain: "Serverless & Event-Driven Architecture",
    svc: "storage",
    title: "Archive Compliance Media Cheaply",
    hint: "With so few reads, cheaper storage matters more than retrieval fees.",
    question: "Graduation videos must be kept for 7 years and are accessed less than once a year. Which Cloud Storage class minimizes storage cost?",
    options: ["Standard", "Nearline", "Archive", "Firestore"],
    correctIdx: 2,
    explanation: "Cloud Storage Archive offers the lowest at-rest storage cost for data accessed less than once per year, still with millisecond retrieval.",
    xpReward: 15,
    ballReward: 1,
  },

  // 2/F floor_2f (3) — VPC & Hybrid Networking
  {
    id: "quiz-2f-1",
    sceneId: "floor_2f",
    domain: "VPC & Hybrid Networking",
    svc: "vpc",
    title: "Connect HKDI & IVE VPCs Privately",
    hint: "Look for a direct link between two private networks.",
    question: "Two teams have separate VPCs (hkdi-vpc and ive-lwl-vpc) with non-overlapping RFC 1918 CIDRs and need private low-latency communication with zero public internet hop. What should you configure?",
    options: ["VPC Network Peering", "Public External IPs on every VM", "Cloud CDN", "Cloud Scheduler"],
    correctIdx: 0,
    explanation: "VPC Network Peering connects two VPCs directly over Google's private internal network using private IPs (note: peering is non-transitive).",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-2f-2",
    sceneId: "floor_2f",
    domain: "VPC & Hybrid Networking",
    svc: "nat",
    title: "Patch Private-Only VMs Safely",
    hint: "The VMs need outbound address translation, not inbound access.",
    question: "Production Compute Engine VMs have no external IP addresses, yet they need outbound HTTPS access to download OS security updates from external repositories. What enables this?",
    options: ["Cloud NAT", "Cloud Armor", "Cloud Trace", "Secret Manager"],
    correctIdx: 0,
    explanation: "Cloud NAT provides managed outbound SNAT for private VMs while preventing unsolicited inbound connections from the internet.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-2f-3",
    sceneId: "floor_2f",
    domain: "VPC & Hybrid Networking",
    svc: "vpc",
    title: "Private Google API Access",
    hint: "The destination is a Google API, not an arbitrary internet host.",
    question: "A private-IP-only VM needs to read objects from Cloud Storage without traversing the public internet or attaching an external IP. Which subnet setting enables this?",
    options: ["Private Google Access", "Auto-mode VPC conversion", "Cloud CDN signed cookies", "Preemptible scheduling"],
    correctIdx: 0,
    explanation: "Enabling Private Google Access on a subnet lets internal-IP-only VMs reach Google Cloud APIs over Google's private network.",
    xpReward: 15,
    ballReward: 1,
  },

  // M/F (2)
  {
    id: "quiz-mf-1",
    sceneId: "floor_mf_cd",
    domain: "Enterprise Compute Mezzanine (Zones C/D)",
    svc: "compute",
    title: "Auto-Heal Unhealthy VMs",
    hint: "Who will replace a failed VM and adjust the number of replicas?",
    question: "An enterprise web tier runs on Compute Engine VMs and must automatically recreate crashed instances and scale out when CPU exceeds 70%. Which feature handles both?",
    options: ["Managed Instance Group (MIG) with Autohealing & Autoscaling", "Single Unmanaged Instance Group", "Cloud DNS Private Zone", "Static External IP"],
    correctIdx: 0,
    explanation: "Regional Managed Instance Groups combine health-check autohealing, multi-zone high availability, and metric-based autoscaling.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-mf-2",
    sceneId: "floor_mf_ive",
    domain: "Governance & FinOps Mezzanine (IVE LWL)",
    svc: "iam",
    title: "Enforce Region Guardrails Org-Wide",
    hint: "Which rule can every project inherit from its parent?",
    question: "Campus IT security requires that NO team in any project can deploy resources outside asia-east2 or asia-east1. What is the cleanest enforcement mechanism?",
    options: ["Organization Policy Resource Location Restriction", "Emailing every developer", "Manual firewall rules", "Cloud Trace sampling"],
    correctIdx: 0,
    explanation: "Organization Policy constraints enforce preventative guardrails centrally across all folders and projects in your GCP Organization.",
    xpReward: 15,
    ballReward: 1,
  },

  // 3/F–6M/F (4) — Compute, Containers & CI/CD
  {
    id: "quiz-lw3-1",
    sceneId: "harbor",
    domain: "Compute, Containers & Cloud Innovation (HKIIT 3/F)",
    svc: "gke",
    title: "Keyless Pod Auth in GKE",
    hint: "Think short-lived credentials tied to a pod’s identity.",
    question: "Pods in LW332's GKE cluster need to write to BigQuery without storing downloaded JSON service account key files in Kubernetes Secrets. What is the recommended GCP feature?",
    options: ["GKE Workload Identity Federation", "Mount owner key via ConfigMap", "Make BigQuery dataset public", "Use Compute Engine default root password"],
    correctIdx: 0,
    explanation: "Workload Identity Federation securely binds a Kubernetes ServiceAccount to an IAM Service Account using short-lived tokens.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-lw3-2",
    sceneId: "harbor",
    domain: "Compute, Containers & Cloud Innovation (HKIIT 3/F)",
    svc: "artifactregistry",
    title: "Secure Container Supply Chain",
    hint: "You need both an image store and a deployment gate.",
    question: "You want to store private Docker images, scan them for OS vulnerabilities automatically, and block unverified images from deploying to GKE. Which pair works together?",
    options: ["Artifact Registry + Binary Authorization", "Cloud DNS + Cloud NAT", "Cloud Scheduler + Firestore", "Dataproc + Cloud CDN"],
    correctIdx: 0,
    explanation: "Artifact Registry hosts and scans images while Binary Authorization enforces cryptographic attestations before deployment.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-lw4-1",
    sceneId: "lw4",
    domain: "Compute, Containers & CI/CD (IVE 4/F)",
    svc: "compute",
    title: "Cut Fault-Tolerant Batch Compute Cost",
    hint: "Checkpoints let you trade guaranteed availability for a discount.",
    question: "An engineering rendering farm runs checkpointed 20-minute batch jobs that can restart cleanly if interrupted. How do you cut VM costs by 60–91%?",
    options: ["Use Spot VMs", "Upgrade to Sole-Tenant Nodes", "Enable Cloud Armor", "Use Cloud Spanner"],
    correctIdx: 0,
    explanation: "Spot VMs offer steep discounts (60–91%) on Compute Engine capacity for fault-tolerant, checkpointable batch workloads.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-lw6m-1",
    sceneId: "lw6m",
    domain: "Precision Timing & Distributed State (IVE 6M/F)",
    svc: "dataflow",
    title: "Streaming Windowed Analytics",
    hint: "Look for a stream processor that groups events by time.",
    question: "You need a serverless pipeline to ingest millions of IoT events per minute from Pub/Sub, compute 5-minute tumbling averages, and write to BigQuery. Which GCP service fits best?",
    options: ["Dataflow (Apache Beam)", "Cloud DNS", "Cloud KMS", "Artifact Registry"],
    correctIdx: 0,
    explanation: "Dataflow runs serverless Apache Beam streaming pipelines with event-time windowing, watermarks, and autoscaling workers.",
    xpReward: 15,
    ballReward: 1,
  },

  // 7/F forest (3) — Data, Analytics & Security
  {
    id: "quiz-7f-1",
    sceneId: "forest",
    domain: "Data, Analytics & Security",
    svc: "bigquery",
    title: "Slash Petabyte BigQuery Scan Costs",
    hint: "Use both filters to skip reading irrelevant data.",
    question: "Analysts filter a 10 TB events table by event_date and department_id every day, paying for full table scans. What schema optimization cuts cost and latency the most?",
    options: ["Partition by event_date and Cluster by department_id", "Use SELECT * on every query", "Store CSVs in Compute Engine local disk", "Disable column compression"],
    correctIdx: 0,
    explanation: "Partitioning prunes irrelevant dates and clustering sorts blocks by department_id, scanning only a tiny fraction of the table.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-7f-2",
    sceneId: "forest",
    domain: "Data, Analytics & Security",
    svc: "secretmanager",
    title: "Manage Rotating API Keys Safely",
    hint: "Look for a central store with versioning and access logs.",
    question: "Multiple Cloud Run services share a third-party payment API key that must rotate every 30 days with full audit logging. Where should it live?",
    options: ["Secret Manager", "Hardcoded in Git repo", "Public Cloud Storage bucket", "Browser localStorage"],
    correctIdx: 0,
    explanation: "Secret Manager encrypts secrets at rest, versions rotations cleanly, integrates with IAM, and logs every access in Cloud Audit Logs.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-7f-3",
    sceneId: "forest",
    domain: "Data, Analytics & Security",
    svc: "kms",
    title: "Prevent Cloud Data Exfiltration",
    hint: "IAM covers who can read. What limits where the data can go?",
    question: "A regulated dataset in BigQuery and Cloud Storage must be protected so even a compromised user with IAM read access cannot copy data to an outside personal GCP project. What adds this perimeter?",
    options: ["VPC Service Controls", "Cloud CDN", "Cloud Scheduler", "HTTP Load Balancing"],
    correctIdx: 0,
    explanation: "VPC Service Controls wraps managed GCP APIs (BigQuery, Cloud Storage, etc.) in a service perimeter to block unauthorized data exfiltration.",
    xpReward: 15,
    ballReward: 1,
  },

  // 8/F ridge (2) — Observability & SRE
  {
    id: "quiz-8f-1",
    sceneId: "ridge",
    domain: "Observability, SRE & HKIIT Cloud Core",
    svc: "trace",
    title: "Pinpoint Microservice Tail Latency",
    hint: "Follow one request across services and compare its span durations.",
    question: "Users see intermittent 4-second spikes across a 5-microservice Cloud Run chain, and you need to identify exactly which RPC call is slow. Which tool visualizes end-to-end spans?",
    options: ["Cloud Trace", "Cloud Armor", "Cloud DNS", "Cloud KMS"],
    correctIdx: 0,
    explanation: "Cloud Trace collects distributed latency spans across services so SREs immediately spot which downstream call caused p99 latency spikes.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-8f-2",
    sceneId: "ridge",
    domain: "Observability, SRE & HKIIT Cloud Core",
    svc: "monitoring",
    title: "SRE Error-Budget Alerting",
    hint: "How quickly are you using up the allowed downtime?",
    question: "Your HKIIT SRE team wants alerts that fire only when user-facing reliability threatens your 99.9% monthly target rather than noisy transient CPU spikes. What should you alert on?",
    options: ["Cloud Monitoring SLO Burn Rate", "Every single 1-second CPU spike > 60%", "Manual daily SSH checks", "DNS TTL expiration"],
    correctIdx: 0,
    explanation: "SLO burn-rate alerts focus SRE attention on real user impact and remaining error budget, eliminating alert fatigue.",
    xpReward: 15,
    ballReward: 1,
  },

  // 9/F sanctuary (2) — AI & Multi-Region Summit
  {
    id: "quiz-9f-1",
    sceneId: "sanctuary",
    domain: "AI & Multi-Region Summit",
    svc: "spanner",
    title: "Global Active-Active Relational SQL",
    hint: "Which relational database coordinates writes across regions?",
    question: "A global e-commerce ledger needs strongly consistent ACID SQL transactions across North America, Europe, and Asia with 99.999% uptime and horizontal write scaling. Which database fits?",
    options: ["Cloud Spanner", "Single-zone Cloud SQL", "Cloud CDN", "Memorystore Redis"],
    correctIdx: 0,
    explanation: "Cloud Spanner is Google's globally distributed, strongly consistent relational SQL database backed by TrueTime with up to 99.999% SLA.",
    xpReward: 15,
    ballReward: 1,
  },
  {
    id: "quiz-9f-2",
    sceneId: "sanctuary",
    domain: "AI & Multi-Region Summit",
    svc: "vertexai",
    title: "Reduce LLM Hallucinations in Production",
    hint: "The model needs relevant passages from the handbooks at answer time.",
    question: "An HKIIT campus assistant built on Gemini/Gemma must answer policy questions accurately using official VTC handbooks without inventing rules. Which technique anchors responses to trusted docs?",
    options: ["Vertex AI Grounding / RAG with Vector Search", "Increasing temperature to 2.0", "Disabling system instructions", "Removing context limits"],
    correctIdx: 0,
    explanation: "Grounding / Retrieval-Augmented Generation (RAG) retrieves verified source passages via Vector Search so models cite real facts.",
    xpReward: 15,
    ballReward: 1,
  },
]);

export function getQuizForProp(sceneId, col = 0, row = 0) {
  let pool = GCP_KIOSK_QUIZZES.filter((q) => q.sceneId === sceneId);
  if (!pool.length) {
    // Fallback by floor family
    if (/^lw[3456]|^f[3456]_/.test(sceneId)) {
      pool = GCP_KIOSK_QUIZZES.filter((q) => ["harbor", "lw4", "lw6m"].includes(q.sceneId));
    } else if (/^floor_mf_/.test(sceneId)) {
      pool = GCP_KIOSK_QUIZZES.filter((q) => q.sceneId.startsWith("floor_mf_"));
    } else if (/^f2_/.test(sceneId)) {
      pool = GCP_KIOSK_QUIZZES.filter((q) => q.sceneId === "floor_2f");
    } else if (/^f10_/.test(sceneId)) {
      pool = GCP_KIOSK_QUIZZES.filter((q) => q.sceneId === "sanctuary");
    } else {
      pool = GCP_KIOSK_QUIZZES;
    }
  }
  const idx = Math.abs(Math.round(col) * 31 + Math.round(row) * 17) % pool.length;
  return pool[idx];
}

export function createKioskQuizRound(quiz, shuffleInPlace) {
  const order = shuffleInPlace(quiz.options.map((_, i) => i));
  return {
    ...quiz,
    options: order.map((i) => quiz.options[i]),
    correctIdx: order.indexOf(quiz.correctIdx),
  };
}

// ===========================================================================
// 4. Holographic Service Landmark Cards (`getLandmarkGcpCard`)
// ===========================================================================
const SERVICE_CARD_META = Object.freeze({
  "gcp-cloud": { serviceName: "Google Cloud Edge & Ingress", summary: "Global anycast fiber backbone connecting users to regional workloads with low latency.", labTip: "Use `gcloud config list` and `gcloud projects list` to verify your active project before deploying." },
  loadbalancing: { serviceName: "Cloud Load Balancing", summary: "Software-defined global/regional load balancing with automatic multi-zone health checks.", labTip: "Attach Cloud Armor and Cloud CDN directly to your External Application Load Balancer backend." },
  armor: { serviceName: "Cloud Armor", summary: "Edge DDoS defense and OWASP Web Application Firewall protecting public endpoints.", labTip: "Start WAF policies in preview mode first to confirm zero false positives before enforcing." },
  compute: { serviceName: "Compute Engine", summary: "Customizable VMs with live migration, Managed Instance Groups, and Spot pricing.", labTip: "Attach a dedicated least-privilege Service Account instead of using the default Compute Engine SA." },
  run: { serviceName: "Cloud Run", summary: "Fully managed serverless containers that auto-scale from zero to thousands of instances.", labTip: "Set `--min-instances=1` on latency-critical APIs and tune `--concurrency` for your memory footprint." },
  pubsub: { serviceName: "Pub/Sub", summary: "Global asynchronous messaging bus decoupling microservices with at-least-once delivery.", labTip: "Always make subscribers idempotent and configure a Dead-Letter Topic for poison pills." },
  scheduler: { serviceName: "Cloud Scheduler", summary: "Managed cron automation triggering Cloud Run, Pub/Sub, and HTTP jobs reliably.", labTip: "Use OIDC tokens when invoking private Cloud Run services from Cloud Scheduler." },
  workflows: { serviceName: "Cloud Workflows", summary: "Serverless orchestration chaining GCP APIs and microservices with declarative retries.", labTip: "Separate orchestration logic into Workflows so individual Cloud Run services stay small and focused." },
  vpc: { serviceName: "Virtual Private Cloud (VPC)", summary: "Global software-defined network with regional subnets, firewall policies, and peering.", labTip: "Enable Private Google Access and Cloud NAT so backend VMs never require public external IPs." },
  nat: { serviceName: "Cloud NAT", summary: "Managed outbound NAT enabling private VMs to access external registries safely.", labTip: "Enable Dynamic Port Allocation and NAT error logging to detect port exhaustion early." },
  storage: { serviceName: "Cloud Storage", summary: "Unified globally durable object storage across Standard, Nearline, Coldline, and Archive classes.", labTip: "Enable Uniform Bucket-Level Access and Object Lifecycle rules on every production bucket." },
  iam: { serviceName: "Cloud IAM", summary: "Fine-grained identity and access management enforcing least privilege across GCP resources.", labTip: "Prefer Service Account Impersonation and Workload Identity Federation over static JSON keys." },
  bigquery: { serviceName: "BigQuery", summary: "Serverless petabyte-scale columnar data warehouse with built-in BigQuery ML.", labTip: "Partition by date and cluster by frequent filter columns; check dry-run bytes before running big queries." },
  firestore: { serviceName: "Firestore", summary: "Serverless NoSQL document database with real-time sync and strong ACID transactions.", labTip: "Design collections around your query patterns and enable TTL policies for auto-expiring docs." },
  secretmanager: { serviceName: "Secret Manager", summary: "Centralized encrypted storage for API keys, certificates, and credentials with audit trails.", labTip: "Mount secrets directly as environment variables or volumes in Cloud Run and GKE." },
  gke: { serviceName: "Google Kubernetes Engine (GKE)", summary: "Managed Kubernetes clusters with Autopilot mode, Workload Identity, and Gateway API.", labTip: "Use GKE Autopilot and Regional Clusters for built-in security hardening and control-plane HA." },
  artifactregistry: { serviceName: "Artifact Registry", summary: "Universal container and language package repository with automated vulnerability scanning.", labTip: "Pair Artifact Registry with Cloud Build and Binary Authorization for verifiable deploys." },
  monitoring: { serviceName: "Cloud Monitoring", summary: "Full-stack metrics, SLO burn-rate alerting, Managed Prometheus, and global uptime checks.", labTip: "Alert on user-facing SLO burn rate rather than raw host CPU percentages." },
  logging: { serviceName: "Cloud Logging", summary: "Real-time structured log ingestion, Log Analytics SQL, and export sinks to BigQuery/GCS.", labTip: "Emit structured JSON logs with severity and trace fields so Cloud Logging links traces automatically." },
  vertexai: { serviceName: "Vertex AI", summary: "Unified generative and predictive AI platform for Gemini, Gemma, RAG Grounding, and Pipelines.", labTip: "Ground LLM responses with Vector Search / enterprise docs to eliminate hallucinations." },
  gemma: { serviceName: "Gemma Open Models", summary: "Lightweight Google open-weight LLMs running on-device via WebGPU/LiteRT-LM or on Vertex AI.", labTip: "Quantized Gemma 4 E2B runs right inside your browser with WebGPU + OPFS caching!" },
});

export function getLandmarkGcpCard(lm, sceneId = "cloudstarter") {
  const dom = FLOOR_GCP_DOMAINS[sceneId] || FLOOR_GCP_DOMAINS.cloudstarter;
  const svc = lm?.svc && VERIFIED_GCP_ICONS.has(lm.svc) ? lm.svc : dom.primarySvc;
  const meta = SERVICE_CARD_META[svc] || SERVICE_CARD_META["gcp-cloud"];
  return {
    svc,
    serviceName: meta.serviceName,
    summary: meta.summary,
    campusAnalogy: lm?.note || `${lm?.label || "Campus Landmark"} demonstrates ${dom.domain} on this floor.`,
    labTip: meta.labTip,
    domain: dom.domain,
  };
}

// ===========================================================================
// 5. NPC GCP Metadata & Clickable Quick-Ask Chips (`getNpcGcpMeta`)
// ===========================================================================
export function getNpcGcpMeta(npc, sceneId = "cloudstarter") {
  const dom = FLOOR_GCP_DOMAINS[sceneId] || FLOOR_GCP_DOMAINS.cloudstarter;
  const nameUpper = String(npc?.name || "").toUpperCase();
  let svc = dom.primarySvc;

  if (/BARISTA|COFFEE|FOOD|CHEF|BBQ/.test(nameUpper)) svc = "cdn";
  else if (/MTR|GUIDE|COMMUTER|BRIDGE/.test(nameUpper)) svc = "loadbalancing";
  else if (/GALLERY|DOCENT|ARCHIVE|CURATOR|PHOTO|DESIGN|SKETCHER/.test(nameUpper)) svc = "storage";
  else if (/APPLE|MEDIA|STAGE|AUDIO|ANIMATION/.test(nameUpper)) svc = "pubsub";
  else if (/LIBRARIAN|LRC/.test(nameUpper)) svc = "bigquery";
  else if (/HKIIT|CLOUD|DEV|TECH|OPTICS|CNC/.test(nameUpper)) svc = "gke";
  else if (/FSO|STAFF|INFO|SAO|CAREER|LOUNGE/.test(nameUpper)) svc = "iam";
  else if (/TENNIS|POOL|HOOPS|FITNESS|GARDENER/.test(nameUpper)) svc = "vertexai";
  else if (/HOROLOGIST|WATCH/.test(nameUpper)) svc = "spanner";
  else if (/ENTERPRISE|STARTUP/.test(nameUpper)) svc = "compute";

  if (!VERIFIED_GCP_ICONS.has(svc)) svc = dom.primarySvc;

  const shortDomain = dom.domain.split("(")[0].trim();
  const quickPrompts = [
    `Explain ${shortDomain} on this floor`,
    `Quiz me on ${SERVICE_CARD_META[svc]?.serviceName || shortDomain}`,
    `What rooms & CloudMon should I explore nearby?`,
  ];

  return {
    svc,
    domain: dom.domain,
    quickPrompts,
  };
}

// ===========================================================================
// 6. Hidden Campus Trivia & Architecture Easter Eggs (`CAMPUS_LORE_EGGS`)
//    Strictly lighthearted architecture, engineering, design-school folklore,
//    and local Mirror Bay geography ONLY — ZERO politics or social incidents.
// ===========================================================================
export const CAMPUS_LORE_EGGS = Object.freeze([
  Object.freeze({
    id: "egg-floating-paper",
    sceneId: "cloudstarter",
    col: 24,
    row: 42,
    icon: "📄",
    title: "Floating White Sheet",
    titleZh: "飄浮半空的白紙 · Coldefy 建築傳奇",
    summary: "French architectural studio Coldefy & Associés designed HKDI's iconic upper deck as a floating blank sheet of white paper resting lightly atop four glass towers — symbolizing boundless student creativity above an open breezy plaza.",
    gcpTieIn: "Cloud Analogy: A clean stateless application tier floating effortlessly across 4 independent GCP Zones (a/b/c/d)!",
    xpReward: 25,
  }),
  Object.freeze({
    id: "egg-mirror-bay",
    sceneId: "cloudstarter",
    col: 8,
    row: 36,
    icon: "🌊",
    title: "Mirror Bay Geography",
    titleZh: "照鏡灣古今冷知識 · 調景嶺海灣",
    summary: "Long before the MTR station and modern university campus rose here, calm sheltered Tseung Kwan O waters earned this cove the poetic name 'Mirror Bay' (照鏡灣) because its glassy surface reflected clouds and hills like a mirror.",
    gcpTieIn: "Cloud Analogy: Crystal-clear visibility into every layer — just like Cloud Monitoring & Cloud Trace observability!",
    xpReward: 25,
  }),
  Object.freeze({
    id: "egg-sky-escalator",
    sceneId: "route1",
    col: 16,
    row: 39,
    icon: "🚀",
    title: "Sky Escalator Legend",
    titleZh: "60 米空中天梯傳說 · 直飛七樓平台",
    summary: "One of Hong Kong's longest dramatic open-air escalator spans climbs in two stages from G/F Plaza to the 1/F Escalator Bridge and straight up to the 7/F Floating Tabletop! Student folklore says riding all 60 meters without looking down brings zero-downtime demos.",
    gcpTieIn: "Cloud Analogy: Instant vertical lift from zero to peak elevation — just like Cloud Run autoscaling under burst traffic!",
    xpReward: 25,
  }),
  Object.freeze({
    id: "egg-floor-maze",
    sceneId: "floor_2f",
    col: 72,
    row: 29,
    icon: "🧭",
    title: "Two-Building Floor-Offset Maze",
    titleZh: "兩棟大樓樓層錯位迷宮 · 建築巧思",
    summary: "Because HKDI's tall design studios (~4.3m) and IVE Lee Wai Lee's classrooms (~3.7m) have different ceiling heights, the campus features intriguing M/F mezzanines, an IVE-only 6M/F watchmaking floor, split-level 1/F decks (AB lower vs CD higher), and standalone 3/F–6/F towers!",
    gcpTieIn: "Cloud Analogy: Real-life VPC Network Peering — bridging two distinct networks cleanly via 5 designated Sky Link-Bridges!",
    xpReward: 25,
  }),
  Object.freeze({
    id: "egg-worldskills-lab",
    sceneId: "harbor",
    col: 42,
    row: 24,
    icon: "🏆",
    title: "Cloud Champions Hub (LW332)",
    titleZh: "HKIIT 雲端冠軍搖籃 · LW332 雲端創新應用中心",
    summary: "Inside LW332 Cloud Innovation Centre's signature cobalt-blue workstation pods, HKIIT students architect live Kubernetes clusters, serverless APIs, and hybrid VPCs while training for WorldSkills Hong Kong Cloud Computing competitions!",
    gcpTieIn: "Cloud Analogy: Hands-on mastery of GKE Autopilot, Cloud Build CI/CD, and Workload Identity Federation in action!",
    xpReward: 25,
  }),
  Object.freeze({
    id: "egg-design-night-owl",
    sceneId: "forest",
    col: 44,
    row: 48,
    icon: "☕",
    title: "LRC Espresso Cache",
    titleZh: "設計系不眠傳說 · D724 學習資源中心",
    summary: "Campus folklore jokes that during graduation exhibition season, D724 Learning Resources Centre stays powered by a steady pipeline of B002 Pacific Coffee iced lattes and sketchbooks stacked taller than bookshelves!",
    gcpTieIn: "Cloud Analogy: Ultra-low-latency caffeine delivery right next to your workload — the campus's finest human Cloud CDN edge cache!",
    xpReward: 25,
  }),
  Object.freeze({
    id: "egg-four-towers",
    sceneId: "ridge",
    col: 75,
    row: 38,
    icon: "🏙️",
    title: "City in the Sky & Sunlit Lightwells",
    titleZh: "四柱空中之城與採光天井 · 8/F 空中平台",
    summary: "HKDI's four structural towers (A, B, C, D) stand completely separated on 3/F–6/F and 10/F, while huge sculpted lightwells cut through the 7/F–8/F Tabletop to pour natural daylight all the way down to Design Boulevard.",
    gcpTieIn: "Cloud Analogy: True physical Zonal Isolation (us-central1-a/b/c/d) bridged only where deliberate regional services unite!",
    xpReward: 25,
  }),
  Object.freeze({
    id: "egg-rooftop-court",
    sceneId: "sanctuary",
    col: 87,
    row: 36,
    icon: "🎾",
    title: "9/F Sky Secret Terrace",
    titleZh: "九樓空中秘境 · 網球場與天台燒烤場",
    summary: "Tucked nine stories above Tseung Kwan O sits a breezy green rooftop garden, four symmetric HKDI sky pavilions, a tournament-grade tennis court (LW998), and a panoramic BBQ terrace — the ultimate post-lab celebration spot!",
    gcpTieIn: "Cloud Analogy: The Multi-Region Cloud Summit — where Vertex AI, Gemma, and Cloud Spanner overlook the entire architecture!",
    xpReward: 25,
  }),
]);

export function getLoreEggsForScene(sceneId) {
  return CAMPUS_LORE_EGGS.filter((egg) => egg.sceneId === sceneId);
}

const FLOOR_LORE_HINTS = Object.freeze({
  cloudstarter: "Fun campus fact: HKDI's iconic upper deck was designed by French studio Coldefy as a 'floating blank sheet of white paper' above 4 towers, right beside historic Mirror Bay (照鏡灣)!",
  route1: "Fun campus fact: HKDI's famous 60m open-air Sky Escalator climbs in two dramatic stages from G/F Plaza through the 1/F split-level bridge straight up to the 7/F Tabletop!",
  floor_2f: "Fun campus fact: Because HKDI (~4.3m) and IVE LWL (~3.7m) have different ceiling heights, 2/F links Towers A+B across the 2/F skybridge to IVE LW2 while Towers 2C & 2D stand solo!",
  harbor: "Fun campus fact: IVE LWL 3/F is home to LW332 Cloud Innovation Centre — HKIIT's cobalt-blue WorldSkills HK Cloud Computing training hub!",
  lw4: "Fun campus fact: IVE LWL 4/F houses applied mechanics, precision instrument labs, and marketing studios — every floor in the East Wing runs vertically on its own LW lift shaft.",
  lw5: "Fun campus fact: IVE LWL 5/F blends CAE CNC workshops with print-making studios right across from HKDI's four standalone glass towers!",
  lw6: "Fun campus fact: IVE LWL 6/F is Hong Kong's dedicated applied optics and electro-optics laboratory floor!",
  lw6m: "Fun campus fact: 6M/F is an IVE-only mezzanine floor famous for its Swiss-grade horology & watchmaking workshops (LW6M65–66)!",
  forest: "Fun campus fact: 7/F is the start of HKDI's 'Floating Tabletop' — home to the huge D724 Learning Resources Centre (LRC), sunlit atrium lightwells, and the 7/F bridge to IVE's Jewellery Wing!",
  ridge: "Fun campus fact: 8/F unites HKDI's B817 Server Room, C822 Interactive Media Studio, and sculpted lightwells across the 8/F bridge with HKIIT's 2×3 tutorial rooms and HQ (LW896)!",
  sanctuary: "Fun campus fact: Hidden 9 floors above Tseung Kwan O are HKDI's green rooftop garden, 4 sky pavilions, and IVE's LW998 rooftop tennis court & BBQ terrace!",
  floor_mf_b: "Fun campus fact: HKDI's M/F mezzanines exist because of double-height spaces below — Tower B M/F overlooks the VTC Auditorium while Tower A skips M/F completely!",
  floor_mf_cd: "Fun campus fact: South M/F (DM11 Enterprise Centre) connects Towers C & D right above the Design Boulevard, separate from Tower B and IVE M/F!",
  floor_mf_ive: "Fun campus fact: IVE's M/F mezzanine wraps around the double-height void above Lecture Theatres LW001–LW003!",
});

export function getFloorLoreHint(sceneId) {
  if (FLOOR_LORE_HINTS[sceneId]) return FLOOR_LORE_HINTS[sceneId];
  if (/^f10_/.test(sceneId)) {
    return "Fun campus fact: 10/F consists of 4 completely standalone HKDI rooftop pavilions (10A, 10B, 10C, 10D) — while IVE Lee Wai Lee ends at the 9/F rooftop tennis court!";
  }
  if (/^f[23456]_/.test(sceneId)) {
    return "Fun campus fact: Between 3/F and 6/F, HKDI Towers A, B, C, and D stand as 4 completely independent glass pillars — just like isolated GCP Availability Zones!";
  }
  return FLOOR_LORE_HINTS.cloudstarter;
}

// ===========================================================================
// 7. Walk-Up Cloud Arcade Stations (`ARCADE_STATIONS`) — 19 Mini-Games (38 Stations)
// ===========================================================================
export const ARCADE_STATIONS = Object.freeze({
  cloudstarter: Object.freeze([
    Object.freeze({ id: "mg_gf_vpc", minigameId: "vpc_firewall", col: 53, row: 20, label: "⚡ VPC Firewall Rush", roomCode: "B001", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_gf_lb", minigameId: "lb_router", col: 36, row: 4, label: "🌐 Cloud Load Balancer Router", roomCode: "A004", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_gf_canteen", minigameId: "canteen_rush", col: 99, row: 47, label: "🍜 LW007 Food+ Canteen Rush", roomCode: "LW007", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_gf_sre", minigameId: "observability_sre", col: 52, row: 21, label: "📈 Cloud Trace & SLO Commander", roomCode: "B001", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_gf_pairs", minigameId: "cloud_pairs", col: 55, row: 22, label: "🧩 Cloud Pairs", roomCode: "B001", sprite: "arcade_cabinet" }),
  ]),
  harbor: Object.freeze([
    Object.freeze({ id: "mg_lw3_vpc", minigameId: "vpc_firewall", col: 44, row: 23, label: "⚡ LW332 VPC Firewall Rush", roomCode: "LW332", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_lw3_lb", minigameId: "lb_router", col: 47, row: 23, label: "🌐 Cloud Load Balancer Router", roomCode: "LW332", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_lw3_tf", minigameId: "tf_plan_audit", col: 50, row: 23, label: "🏗️ Terraform Plan Spot-the-Bug", roomCode: "LW332", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_lw3_run", minigameId: "cloudrun_scaler", col: 44, row: 25, label: "🚀 Cloud Run Autoscaler Tuner", roomCode: "LW332", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_lw3_wf", minigameId: "workflows_orchestrator", col: 47, row: 25, label: "🔄 Cloud Workflows Orchestrator", roomCode: "LW332", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_lw3_rag", minigameId: "vertex_rag_tuner", col: 50, row: 25, label: "🧠 Vertex AI & Gemini RAG Tuner", roomCode: "LW332", sprite: "arcade_cabinet" }),
  ]),
  route1: Object.freeze([
    Object.freeze({ id: "mg_1f_gke", minigameId: "gke_stacker", col: 46, row: 43, label: "🐳 GKE Pod Stacker", roomCode: "1/F Podium", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_1f_hoops", minigameId: "rooftop_hoops", col: 52, row: 23, label: "🏀 Gym Free-Throw Shootout", roomCode: "B115–116", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_1f_pubsub", minigameId: "pubsub_wiring", col: 60, row: 44, label: "📨 Pub/Sub DLQ Pipeline", roomCode: "1/F East", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_1f_swim", minigameId: "swim_sprint", col: 11, row: 62, label: "🏊 D114 Pool Lap Sprint", roomCode: "D114", sprite: "arcade_cabinet" }),
  ]),
  floor_2f: Object.freeze([
    Object.freeze({ id: "mg_2f_pubsub", minigameId: "pubsub_wiring", col: 49, row: 30, label: "📨 Pub/Sub DLQ Pipeline", roomCode: "2/F Deck", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_2f_gcs", minigameId: "gcs_lifecycle", col: 51, row: 30, label: "🗄️ Cloud Storage Tier & FinOps Sorter", roomCode: "2/F Deck", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_2f_cdn", minigameId: "cdn_cache", col: 57, row: 30, label: "⚡ Cloud CDN Cache Dash", roomCode: "2/F Deck", sprite: "arcade_cabinet" }),
  ]),
  forest: Object.freeze([
    Object.freeze({ id: "mg_7f_iam", minigameId: "iam_inspector", col: 39, row: 51, label: "🔒 IAM Least-Privilege Inspector", roomCode: "D724", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_7f_bq", minigameId: "bq_optimizer", col: 15, row: 65, label: "📊 BigQuery SQL Optimizer", roomCode: "D723", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_7f_kms", minigameId: "kms_vault", col: 6, row: 8, label: "🔑 Secret & KMS Vault Guardian", roomCode: "D724w", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_7f_run", minigameId: "cloudrun_scaler", col: 18, row: 65, label: "🚀 Cloud Run Autoscaler Tuner", roomCode: "D723", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_7f_sql", minigameId: "cloudsql_ha", col: 41, row: 52, label: "🛡️ Cloud SQL HA & Replica Commander", roomCode: "D724", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_7f_sre", minigameId: "observability_sre", col: 6, row: 10, label: "📈 Cloud Trace & SLO Commander", roomCode: "D724w", sprite: "arcade_cabinet" }),
  ]),
  ridge: Object.freeze([
    Object.freeze({ id: "mg_8f_gke", minigameId: "gke_stacker", col: 107, row: 50, label: "🐳 HKIIT GKE Pod Stacker", roomCode: "LW896", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_8f_bq", minigameId: "bq_optimizer", col: 104, row: 34, label: "📊 BigQuery SQL Optimizer", roomCode: "LW895", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_8f_kms", minigameId: "kms_vault", col: 107, row: 35, label: "🔑 Secret & KMS Vault Guardian", roomCode: "LW895", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_8f_tf", minigameId: "tf_plan_audit", col: 94, row: 49, label: "🏗️ Terraform Plan Spot-the-Bug", roomCode: "LW897", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_8f_canteen", minigameId: "canteen_rush", col: 62, row: 40, label: "🍜 LW007 Food+ Canteen Rush", roomCode: "8/F Lounge", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_8f_gcs", minigameId: "gcs_lifecycle", col: 102, row: 34, label: "🗄️ Cloud Storage Tier & FinOps Sorter", roomCode: "LW895", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_8f_sql", minigameId: "cloudsql_ha", col: 105, row: 50, label: "🛡️ Cloud SQL HA & Replica Commander", roomCode: "LW896", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_8f_rag", minigameId: "vertex_rag_tuner", col: 92, row: 49, label: "🧠 Vertex AI & Gemini RAG Tuner", roomCode: "LW897", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_8f_cdn", minigameId: "cdn_cache", col: 87, row: 49, label: "⚡ Cloud CDN Cache Dash", roomCode: "LW897", sprite: "arcade_cabinet" }),
  ]),
  sanctuary: Object.freeze([
    Object.freeze({ id: "mg_9f_hoops", minigameId: "rooftop_hoops", col: 86, row: 34, label: "🏀 9/F Rooftop Hoops", roomCode: "LW998", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_9f_iam", minigameId: "iam_inspector", col: 58, row: 10, label: "🔒 IAM Policy Challenge", roomCode: "B940", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_9f_swim", minigameId: "swim_sprint", col: 96, row: 34, label: "🏊 D114 Pool Lap Sprint", roomCode: "LW998", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_9f_wf", minigameId: "workflows_orchestrator", col: 60, row: 10, label: "🔄 Cloud Workflows Orchestrator", roomCode: "B940", sprite: "arcade_cabinet" }),
    Object.freeze({ id: "mg_9f_pairs", minigameId: "cloud_pairs", col: 54, row: 10, label: "🧩 Cloud Pairs", roomCode: "B940", sprite: "arcade_cabinet" }),
  ]),
});

export function getArcadeStationsForScene(sceneId) {
  return ARCADE_STATIONS[sceneId] || [];
}

export function getAllArcadeStations() {
  const list = [];
  for (const [sceneId, stations] of Object.entries(ARCADE_STATIONS)) {
    for (const st of stations) {
      list.push({ ...st, sceneId });
    }
  }
  return list;
}
