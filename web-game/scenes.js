// 6-scene, inland, Gate-connected Pokémon FireRed RPG world
// Each scene is 50 cols x 38 rows (2400 x 1824 px at TILE_SIZE = 48) -> 11,400 total tiles.

export const SCENE_COLS = 50;
export const SCENE_ROWS = 38;
export const TILE_SIZE = 48;

function createBaseGrid() {
  const g = Array.from({ length: SCENE_ROWS }, () => Array(SCENE_COLS).fill("."));
  // Dense 2-tile inland tree border (no surrounding sea!)
  for (let r = 0; r < SCENE_ROWS; r++) {
    for (let c = 0; c < SCENE_COLS; c++) {
      if (r === 0 || r === SCENE_ROWS - 1 || c === 0 || c === SCENE_COLS - 1) {
        g[r][c] = "T";
      }
    }
  }
  return g;
}

function fillRect(g, c1, r1, c2, r2, ch) {
  for (let r = Math.max(1, r1); r <= Math.min(SCENE_ROWS - 2, r2); r++) {
    for (let c = Math.max(1, c1); c <= Math.min(SCENE_COLS - 2, c2); c++) {
      g[r][c] = ch;
    }
  }
}

function finalizeGrid(g, gates) {
  for (const gate of gates) {
    for (let r = gate.row; r < gate.row + gate.h; r++) {
      for (let c = gate.col; c < gate.col + gate.w; c++) {
        if (r >= 0 && r < SCENE_ROWS && c >= 0 && c < SCENE_COLS) {
          g[r][c] = "G";
        }
      }
    }
  }
  return g.map((row) => row.join(""));
}

// 1. CloudStarter Town
function buildCloudStarter() {
  const g = createBaseGrid();
  // Main crossroads
  fillRect(g, 23, 2, 26, 33, ":");
  fillRect(g, 10, 18, 48, 20, ":");
  fillRect(g, 10, 12, 12, 20, ":");
  fillRect(g, 36, 12, 38, 20, ":");

  // Decorative flowers & fences
  fillRect(g, 15, 22, 19, 24, "F");
  fillRect(g, 30, 22, 34, 24, "F");
  fillRect(g, 14, 29, 21, 29, "f");
  fillRect(g, 28, 29, 35, 29, "f");
  g[17][22] = "s";
  g[21][27] = "s";

  // Small interior garden pond
  fillRect(g, 6, 26, 10, 30, "W");

  // Some tall grass at north edge near Route 1
  fillRect(g, 16, 4, 21, 8, "t");
  fillRect(g, 28, 4, 33, 8, "t");

  const buildings = [
    { img: "house", col: 9, row: 7, wCols: 5, hRows: 5, label: "Player House", gcpIcon: "compute" },
    { img: "center", col: 21, row: 11, wCols: 4, hRows: 5, label: "CloudCenter", gcpIcon: "gcp-cloud" },
    { img: "house", col: 35, row: 7, wCols: 5, hRows: 5, label: "Prof. Cloud's Lab", gcpIcon: "gemma" },
  ];

  const gates = [
    { col: 23, row: 1, w: 4, h: 1, targetScene: "route1", targetCol: 24, targetRow: 35, label: "▲ TO ROUTE 1" },
    { col: 48, row: 18, w: 1, h: 3, targetScene: "harbor", targetCol: 2, targetRow: 19, label: "► TO STORAGE HARBOR" },
  ];

  return {
    id: "cloudstarter",
    name: "CloudStarter Town",
    badgeName: "Cloud Badge",
    accent: "#38bdf8",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 24, row: 21 },
    cloudStop: { id: "stop-cloudstarter", name: "CloudStarter Stop", col: 27, row: 20 },
    gcpLandmarks: [
      { id: "lm-console", col: 19, row: 17, svc: "gcp-cloud", label: "Cloud Console", note: "Cloud Console & Project IAM: Every mission runs in your isolated GCP project with least-privilege service accounts." },
      { id: "lm-iam", col: 30, row: 17, svc: "iam", label: "Cloud IAM", note: "Cloud IAM: Grant roles at the narrowest resource scope (service, bucket, or secret) rather than project-wide Editor." },
      { id: "lm-gemma", col: 35, row: 14, svc: "gemma", label: "Gemma 4 AI", note: "Gemma 4 On-Device LiteRT: Runs inside WebGPU in your browser for zero-XP-penalty GCP coaching and battle callouts." },
      { id: "lm-workflows", col: 19, row: 23, svc: "workflows", label: "Workflows", note: "Cloud Workflows: Orchestrates Terraform setup, readiness checks, pytest grading, and automatic lab cleanup." },
    ],
    npc: {
      name: "PROF. CLOUD",
      sprite: "./assets/firered/characters/prof.png",
      col: 22,
      row: 20,
      dialogue:
        "Welcome to CloudStarter Town! Connect your GCP Project, then head North to Route 1 or East to Storage Harbor to purify all CloudMon!",
    },
  };
}

// 2. Route 1: Compute Meadow
function buildRoute1() {
  const g = createBaseGrid();
  fillRect(g, 23, 2, 26, 36, ":");
  fillRect(g, 12, 16, 38, 19, ":");

  // Lush tall grass clearings
  fillRect(g, 6, 6, 18, 13, "t");
  fillRect(g, 31, 6, 43, 13, "t");
  fillRect(g, 6, 22, 18, 31, "t");
  fillRect(g, 31, 22, 43, 31, "t");

  // Tree clusters & flowers
  fillRect(g, 20, 10, 21, 14, "T");
  fillRect(g, 28, 22, 29, 27, "T");
  fillRect(g, 14, 20, 18, 21, "F");
  fillRect(g, 31, 20, 35, 21, "F");
  g[33][22] = "s";
  g[4][27] = "s";

  const buildings = [];
  const gates = [
    { col: 23, row: 36, w: 4, h: 1, targetScene: "cloudstarter", targetCol: 24, targetRow: 2, label: "▼ TO CLOUDSTARTER" },
    { col: 23, row: 1, w: 4, h: 1, targetScene: "forest", targetCol: 24, targetRow: 35, label: "▲ TO IAM FOREST" },
  ];

  return {
    id: "route1",
    name: "Compute Meadow",
    badgeName: "Compute Badge",
    accent: "#22c55e",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 24, row: 28 },
    cloudStop: { id: "stop-route1", name: "Compute Meadow Stop", col: 27, row: 18 },
    gcpLandmarks: [
      { id: "lm-compute", col: 21, row: 20, svc: "compute", label: "Compute Engine", note: "Compute Engine: Configure shielded VMs, startup metadata, and service accounts cleanly without public SSH exposure." },
      { id: "lm-pubsub", col: 28, row: 15, svc: "pubsub", label: "Pub/Sub", note: "Cloud Pub/Sub: Decouple event producers and subscribers with topics, subscriptions, ack deadlines, and dead-letter topics." },
      { id: "lm-functions", col: 21, row: 15, svc: "functions", label: "Cloud Functions", note: "Cloud Functions: Event-driven serverless compute triggered by HTTP, Pub/Sub, or Cloud Storage events." },
      { id: "lm-eventarc", col: 28, row: 20, svc: "eventarc", label: "Eventarc", note: "Eventarc: Routes CloudEvents from GCP audit logs and Pub/Sub directly to Cloud Run services." },
      { id: "lm-scheduler", col: 21, row: 26, svc: "scheduler", label: "Scheduler", note: "Cloud Scheduler: Managed cron jobs that invoke Cloud Run or Pub/Sub targets using OIDC authentication." },
    ],
    npc: {
      name: "RANGER MEI",
      sprite: "./assets/firered/characters/scout.png",
      col: 22,
      row: 18,
      dialogue:
        "Route 1 (Compute Meadow) is teeming with Pub/Sub & Compute CloudMon! Step into the tall grass or battle roaming sprites.",
    },
  };
}

// 3. Storage Harbor (Inland lakeside city)
function buildHarbor() {
  const g = createBaseGrid();
  fillRect(g, 2, 18, 42, 20, ":");
  fillRect(g, 23, 2, 26, 31, ":");
  fillRect(g, 12, 12, 36, 13, ":");

  // Interior lakeside pond (inland, NOT surrounding ocean!)
  fillRect(g, 30, 23, 44, 33, "W");
  fillRect(g, 28, 25, 29, 31, ":"); // lakeside boardwalk
  fillRect(g, 10, 24, 17, 31, "t");
  fillRect(g, 8, 5, 16, 10, "F");
  g[17][22] = "s";

  const buildings = [
    { img: "center", col: 11, row: 6, wCols: 4, hRows: 5, label: "Harbor CloudCenter", gcpIcon: "gcp-cloud" },
    { img: "mart", col: 30, row: 6, wCols: 4, hRows: 5, label: "Storage Mart", gcpIcon: "storage" },
    { img: "house", col: 18, row: 23, wCols: 5, hRows: 5, label: "VPC Guild", gcpIcon: "vpc" },
  ];

  const gates = [
    { col: 1, row: 18, w: 1, h: 3, targetScene: "cloudstarter", targetCol: 47, targetRow: 19, label: "◄ TO CLOUDSTARTER" },
    { col: 23, row: 1, w: 4, h: 1, targetScene: "ridge", targetCol: 24, targetRow: 35, label: "▲ TO GKE RIDGE" },
  ];

  return {
    id: "harbor",
    name: "Storage Harbor",
    badgeName: "Bucket Badge",
    accent: "#f59e0b",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 16, row: 19 },
    cloudStop: { id: "stop-harbor", name: "Storage Harbor Stop", col: 27, row: 19 },
    gcpLandmarks: [
      { id: "lm-storage", col: 28, row: 15, svc: "storage", label: "Cloud Storage", note: "Cloud Storage: Enforce uniform bucket-level access, public access prevention, and lifecycle rules." },
      { id: "lm-vpc", col: 15, row: 21, svc: "vpc", label: "VPC Network", note: "VPC Network: Segment subnets with custom IP ranges, Private Google Access, and least-privilege firewall rules." },
      { id: "lm-nat", col: 21, row: 15, svc: "nat", label: "Cloud NAT", note: "Cloud NAT: Allows private VPC instances without external IPs to reach the internet safely for package updates." },
      { id: "lm-lb", col: 28, row: 22, svc: "loadbalancing", label: "Load Balancer", note: "Cloud Load Balancing: Global HTTP(S) routing with health checks, backend services, and URL maps." },
      { id: "lm-cdn", col: 15, row: 15, svc: "cdn", label: "Cloud CDN", note: "Cloud CDN: Caches static bucket and backend responses at Google's global edge for low latency." },
    ],
    npc: {
      name: "ENGINEER KAI",
      sprite: "./assets/firered/characters/rival.png",
      col: 22,
      row: 19,
      dialogue:
        "Welcome to Storage Harbor! Our inland lake powers GCS Bucket & VPC CloudMon. Head North to reach GKE Ridge!",
    },
  };
}

// 4. IAM Forest (Dense Viridian-style forest maze)
function buildForest() {
  const g = createBaseGrid();
  // Dense forest tree blocks
  fillRect(g, 4, 4, 45, 33, "T");
  // Carve winding forest clearings & trails
  fillRect(g, 23, 18, 26, 36, ":");
  fillRect(g, 8, 8, 18, 15, ".");
  fillRect(g, 30, 8, 42, 15, ".");
  fillRect(g, 8, 22, 18, 30, ".");
  fillRect(g, 30, 22, 42, 30, ".");
  fillRect(g, 14, 15, 36, 17, ":");
  fillRect(g, 14, 24, 36, 26, ":");
  fillRect(g, 26, 18, 48, 20, ":");

  // Tall grass in clearings
  fillRect(g, 9, 9, 16, 13, "t");
  fillRect(g, 32, 9, 40, 13, "t");
  fillRect(g, 9, 24, 16, 29, "t");
  fillRect(g, 32, 24, 40, 29, "t");
  fillRect(g, 20, 5, 28, 10, "t");
  g[33][22] = "s";

  const buildings = [];
  const gates = [
    { col: 23, row: 36, w: 4, h: 1, targetScene: "route1", targetCol: 24, targetRow: 2, label: "▼ TO ROUTE 1" },
    { col: 48, row: 18, w: 1, h: 3, targetScene: "ridge", targetCol: 2, targetRow: 19, label: "► TO GKE RIDGE" },
  ];

  return {
    id: "forest",
    name: "IAM Forest",
    badgeName: "IAM Badge",
    accent: "#60a5fa",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 24, row: 29 },
    cloudStop: { id: "stop-forest", name: "IAM Forest Stop", col: 24, row: 19 },
    gcpLandmarks: [
      { id: "lm-iam-f", col: 21, row: 19, svc: "iam", label: "Cloud IAM", note: "IAM Conditions & Custom Roles: Bind permissions tightly using resource conditions and dedicated service accounts." },
      { id: "lm-bq", col: 19, row: 13, svc: "bigquery", label: "BigQuery", note: "BigQuery: Serverless petabyte-scale warehouse — optimize with partitioned/clustered tables and authorized views." },
      { id: "lm-fs", col: 29, row: 13, svc: "firestore", label: "Firestore", note: "Cloud Firestore: Serverless NoSQL document database — lock down rules and index composite queries." },
      { id: "lm-sql", col: 19, row: 27, svc: "sql", label: "Cloud SQL", note: "Cloud SQL: Managed PostgreSQL/MySQL — prefer Private IP, SSL enforcement, and IAM database authentication." },
      { id: "lm-kms", col: 29, row: 27, svc: "kms", label: "Cloud KMS", note: "Cloud KMS: Manage Customer-Managed Encryption Keys (CMEK) with automatic key rotation." },
    ],
    npc: {
      name: "MINER LEO",
      sprite: "./assets/firered/characters/hiker.png",
      col: 26,
      row: 18,
      dialogue:
        "IAM Forest is a maze of BigQuery, Firestore, and IAM CloudMon! Head East through the woods to GKE Ridge.",
    },
  };
}

// 5. GKE Ridge
function buildRidge() {
  const g = createBaseGrid();
  fillRect(g, 23, 2, 26, 36, ":");
  fillRect(g, 2, 18, 42, 20, ":");
  fillRect(g, 10, 10, 40, 12, ":");

  // Tall grass plateaus & fences
  fillRect(g, 6, 4, 18, 9, "t");
  fillRect(g, 31, 4, 43, 9, "t");
  fillRect(g, 6, 23, 18, 32, "t");
  fillRect(g, 31, 23, 43, 32, "t");
  fillRect(g, 14, 14, 20, 14, "f");
  fillRect(g, 29, 14, 35, 14, "f");
  g[17][22] = "s";

  const buildings = [
    { img: "house", col: 36, row: 13, wCols: 5, hRows: 5, label: "Cluster Gym", gcpIcon: "gke" },
  ];

  const gates = [
    { col: 23, row: 36, w: 4, h: 1, targetScene: "harbor", targetCol: 24, targetRow: 2, label: "▼ TO STORAGE HARBOR" },
    { col: 1, row: 18, w: 1, h: 3, targetScene: "forest", targetCol: 47, targetRow: 19, label: "◄ TO IAM FOREST" },
    { col: 23, row: 1, w: 4, h: 1, targetScene: "sanctuary", targetCol: 24, targetRow: 35, label: "▲ TO GEMINI SANCTUARY" },
  ];

  return {
    id: "ridge",
    name: "GKE Ridge",
    badgeName: "Cluster Badge",
    accent: "#a855f7",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 24, row: 22 },
    cloudStop: { id: "stop-ridge", name: "GKE Ridge Stop", col: 27, row: 19 },
    gcpLandmarks: [
      { id: "lm-gke", col: 33, row: 18, svc: "gke", label: "GKE Cluster", note: "Google Kubernetes Engine: Use Autopilot/Workload Identity so pods authenticate to GCP without static JSON keys." },
      { id: "lm-run", col: 21, row: 15, svc: "run", label: "Cloud Run", note: "Cloud Run: Serverless containers with per-service IAM, ingress controls, and Secret Manager bindings." },
      { id: "lm-sec", col: 28, row: 15, svc: "secretmanager", label: "Secret Mgr", note: "Secret Manager: Store API keys and DB credentials encrypted at rest with versioned access control." },
      { id: "lm-ar", col: 21, row: 22, svc: "artifactregistry", label: "Artifact Reg", note: "Artifact Registry: Private Docker and language package repositories with vulnerability scanning." },
      { id: "lm-cb", col: 28, row: 22, svc: "cloudbuild", label: "Cloud Build", note: "Cloud Build: Serverless CI/CD pipelines building container images with least-privilege build service accounts." },
    ],
    npc: {
      name: "LEADER SORA",
      sprite: "./assets/firered/characters/leader.png",
      col: 22,
      row: 19,
      dialogue:
        "I'm Gym Leader Sora of GKE Ridge! Purify Cloud Run & Secret Manager CloudMon here, then climb North to Gemini Sanctuary!",
    },
  };
}

// 6. Gemini Sanctuary (Endgame League Plaza)
function buildSanctuary() {
  const g = createBaseGrid();
  fillRect(g, 23, 14, 26, 36, ":");
  fillRect(g, 12, 16, 37, 19, ":");
  fillRect(g, 16, 22, 33, 25, "F");

  // Sanctuary shrines (tall grass)
  fillRect(g, 5, 5, 13, 13, "t");
  fillRect(g, 36, 5, 44, 13, "t");
  fillRect(g, 5, 24, 13, 32, "t");
  fillRect(g, 36, 24, 44, 32, "t");
  g[28][22] = "s";

  const buildings = [
    { img: "center", col: 14, row: 8, wCols: 4, hRows: 5, label: "League CloudCenter", gcpIcon: "gcp-cloud" },
    { img: "house", col: 22, row: 6, wCols: 5, hRows: 5, label: "Gemini Hall", gcpIcon: "gemma" },
    { img: "mart", col: 32, row: 8, wCols: 4, hRows: 5, label: "League Mart", gcpIcon: "artifactregistry" },
  ];

  const gates = [
    { col: 23, row: 36, w: 4, h: 1, targetScene: "ridge", targetCol: 24, targetRow: 2, label: "▼ TO GKE RIDGE" },
  ];

  return {
    id: "sanctuary",
    name: "Gemini Sanctuary",
    badgeName: "Gemini Badge",
    accent: "#f43f5e",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 24, row: 26 },
    cloudStop: { id: "stop-sanctuary", name: "Gemini Sanctuary Stop", col: 27, row: 18 },
    gcpLandmarks: [
      { id: "lm-agentplatform", col: 21, row: 15, svc: "agentplatform", label: "Agent Platform", note: "Gemini Enterprise Agent Platform: Unified platform to build, deploy, and govern Gemini/Gemma AI agents and models." },
      { id: "lm-mon", col: 28, row: 15, svc: "monitoring", label: "Monitoring", note: "Cloud Monitoring: Track golden signals with uptime checks, custom metrics, and alerting policies." },
      { id: "lm-log", col: 19, row: 21, svc: "logging", label: "Cloud Logging", note: "Cloud Logging: Route audit and application logs via sinks to BigQuery or Cloud Storage." },
      { id: "lm-trace", col: 29, row: 21, svc: "trace", label: "Cloud Trace", note: "Cloud Trace: Distributed latency profiling across Cloud Run, Pub/Sub, and backend microservices." },
      { id: "lm-armor", col: 27, row: 26, svc: "armor", label: "Cloud Armor", note: "Cloud Armor: Edge WAF and DDoS protection policies attached to global external Load Balancers." },
    ],
    npc: {
      name: "SUMMIT SAGE",
      sprite: "./assets/firered/characters/nurse.png",
      col: 22,
      row: 18,
      dialogue:
        "Welcome to Gemini Sanctuary, the GCP League summit! Master Cloud Monitoring & Logging to claim the final Gemini Badge!",
    },
  };
}

export const SCENES = {
  cloudstarter: buildCloudStarter(),
  route1: buildRoute1(),
  harbor: buildHarbor(),
  forest: buildForest(),
  ridge: buildRidge(),
  sanctuary: buildSanctuary(),
};

export const SCENE_ORDER = ["cloudstarter", "route1", "harbor", "forest", "ridge", "sanctuary"];
