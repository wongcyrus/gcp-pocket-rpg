// HKIIT Cloud Guardians — GCP & HKDI/IVE (Lee Wai Lee) Campus Mini-Games
// Standalone ES module: Hub Modal with Category Filters + localStorage high scores

import { INFRA_MINIGAMES_CATALOG, INFRA_MINIGAME_RUNNERS } from "./minigames-gcp-infra.js";
import { AIOPS_MINIGAMES_CATALOG, AIOPS_MINIGAME_RUNNERS } from "./minigames-gcp-aiops.js";
import { PUZZLE_MINIGAMES_CATALOG, PUZZLE_MINIGAME_RUNNERS } from "./minigames-gcp-puzzles.js";
import { getUiLanguage, t, UI_LANG_EVENT } from "./ui-i18n.js";

const MODULE_RUNNERS = { ...INFRA_MINIGAME_RUNNERS, ...AIOPS_MINIGAME_RUNNERS, ...PUZZLE_MINIGAME_RUNNERS };

const STORAGE_KEY = "gcp_rpg_minigames_v1";

export const MINIGAMES_CATALOG = Object.freeze([
  {
    id: "vpc_firewall",
    category: "gcp",
    title: "VPC Firewall Rush",
    zhTitle: "雲端防火牆極速防線",
    icon: "⚡",
    gcpIcon: "./assets/gcp-icons/vpc.svg",
    badge: "Cloud Armor · VPC",
    roomHint: "G/F B001 · 3/F LW332",
    defaultScene: "cloudstarter",
    defaultRoom: "B001",
    durationLabel: "45s Arcade",
    controlsHint: "Click lanes or press keys 1–4 to toggle Cloud Armor shields",
    description: "Let valid HTTPS / gRPC traffic pass while blocking SQLi, XSS & DDoS floods across 4 VPC lanes.",
    thresholds: { S: 900, A: 600, B: 350 },
  },
  {
    id: "gke_stacker",
    category: "gcp",
    title: "GKE Pod Stacker",
    zhTitle: "GKE 容器節點排程",
    icon: "🐳",
    gcpIcon: "./assets/gcp-icons/gke.svg",
    badge: "GKE Autopilot",
    roomHint: "1/F Podium · 8/F LW896",
    defaultScene: "ridge",
    defaultRoom: "LW896",
    durationLabel: "60s Puzzle",
    controlsHint: "Click Nodes 1–4 or press keys 1–4 to pack exact 6/6 vCPU clears",
    description: "Pack incoming pods onto 4 GKE Nodes (6 vCPU cap). Hit exact 6/6 for Autopilot Scale-Clear; avoid OOMKill!",
    thresholds: { S: 1100, A: 700, B: 350 },
  },
  {
    id: "iam_inspector",
    category: "gcp",
    title: "IAM Least-Privilege Inspector",
    zhTitle: "IAM 最小權限審查員",
    icon: "🔒",
    gcpIcon: "./assets/gcp-icons/iam.svg",
    badge: "IAM Security",
    roomHint: "7/F D724 LRC · 9/F B940",
    defaultScene: "forest",
    defaultRoom: "D724",
    durationLabel: "45s Triage",
    controlsHint: "Press A (Approve), L (Least-Privilege), or D (Deny)",
    description: "Audit real GCP access requests: Approve minimal roles, Downgrade over-privileged roles, or Deny risky grants!",
    thresholds: { S: 850, A: 550, B: 300 },
  },
  {
    id: "bq_optimizer",
    category: "gcp",
    title: "BigQuery SQL Optimizer",
    zhTitle: "BigQuery 成本優化賽",
    icon: "📊",
    gcpIcon: "./assets/gcp-icons/bigquery.svg",
    badge: "BigQuery FinOps",
    roomHint: "7/F D723 LRC · 8/F LW895",
    defaultScene: "forest",
    defaultRoom: "D723",
    durationLabel: "5 Rounds",
    controlsHint: "Pick the 3 real GCP optimizations per query to slash 10 TB scans",
    description: "Slash runaway 10 TB BigQuery scans down to megabytes by picking real partitioning & clustering fixes!",
    thresholds: { S: 1150, A: 850, B: 500 },
  },
  {
    id: "lb_router",
    category: "gcp",
    title: "Cloud Load Balancer Router",
    zhTitle: "全球負載平衡路由器",
    icon: "🌐",
    gcpIcon: "./assets/gcp-icons/loadbalancing.svg",
    badge: "Cloud Load Balancing",
    roomHint: "G/F A004 · 3/F LW332",
    defaultScene: "cloudstarter",
    defaultRoom: "A004",
    durationLabel: "45s Arcade",
    controlsHint: "Press 1/2/3 or click the nearest HEALTHY green Cloud Run region",
    description: "Route HK, US & EU traffic to the lowest-latency healthy Cloud Run region while dodging 503 regional outages!",
    thresholds: { S: 1000, A: 650, B: 350 },
  },
  {
    id: "kms_vault",
    category: "gcp",
    title: "Secret & KMS Vault Guardian",
    zhTitle: "密鑰安全掃描守衛",
    icon: "🔑",
    gcpIcon: "./assets/gcp-icons/kms.svg",
    badge: "Secret Manager · KMS",
    roomHint: "7/F D724w · 8/F LW895",
    defaultScene: "forest",
    defaultRoom: "D724w",
    durationLabel: "45s Code Scan",
    controlsHint: "Click leaked code line or press R (Revoke) vs S (Safe / Approved)",
    description: "Spot hardcoded API keys, private keys & broken KMS rotation in real configs before they ship to prod!",
    thresholds: { S: 900, A: 600, B: 320 },
  },
  {
    id: "pubsub_wiring",
    category: "gcp",
    title: "Pub/Sub DLQ Pipeline",
    zhTitle: "Pub/Sub 死信佇列調度",
    icon: "📨",
    gcpIcon: "./assets/gcp-icons/pubsub.svg",
    badge: "Pub/Sub · DLQ",
    roomHint: "1/F East · 2/F Deck",
    defaultScene: "route1",
    defaultRoom: "1/F East",
    durationLabel: "45s Pipeline",
    controlsHint: "Press A (Ack → Cloud Run) for valid JSON, D (Dead-Letter Topic) for poison pills",
    description: "Keep your Pub/Sub backlog flowing! Ack valid JSON orders to Cloud Run and shunt poison pills to the DLQ.",
    thresholds: { S: 950, A: 620, B: 340 },
  },
  {
    id: "tf_plan_audit",
    category: "gcp",
    title: "Terraform Plan Spot-the-Bug",
    zhTitle: "Terraform 變更審查官",
    icon: "🏗️",
    gcpIcon: "./assets/gcp-icons/terraform.svg",
    badge: "Terraform IaC",
    roomHint: "3/F LW332 · 8/F LW897",
    defaultScene: "ridge",
    defaultRoom: "LW897",
    durationLabel: "5 Rounds",
    controlsHint: "Press 1–4 or click the risky diff change (or Safe to terraform apply)",
    description: "Inspect 5 real terraform plan diffs to catch 0.0.0.0/0 SSH, public buckets & accidental Cloud SQL destroys!",
    thresholds: { S: 950, A: 700, B: 420 },
  },
  ...INFRA_MINIGAMES_CATALOG,
  ...AIOPS_MINIGAMES_CATALOG,
  ...PUZZLE_MINIGAMES_CATALOG,
  {
    id: "rooftop_hoops",
    category: "campus",
    title: "9/F Rooftop Hoops",
    zhTitle: "九樓天台投籃大賽",
    icon: "🏀",
    gcpIcon: "./assets/gcp-icons/gcp-cloud.svg",
    badge: "Campus Sports Break",
    roomHint: "1/F B115 Gym · 9/F LW998",
    defaultScene: "sanctuary",
    defaultRoom: "LW998",
    durationLabel: "45s Physics",
    controlsHint: "Press Space or Click the court at the green sweet-spot to swish!",
    description: "Take a study break on the HKDI & IVE 9/F Rooftop Court! Time your arc for swish streaks and 🔥 ON FIRE combos.",
    thresholds: { S: 900, A: 600, B: 320 },
  },
  {
    id: "swim_sprint",
    category: "campus",
    title: "D114 Pool Lap Sprint",
    zhTitle: "D114 泳池極速衝刺",
    icon: "🏊",
    gcpIcon: "./assets/gcp-icons/gcp-cloud.svg",
    badge: "Campus Sports Break",
    roomHint: "1/F D114 Pool · 9/F LW998",
    defaultScene: "route1",
    defaultRoom: "D114",
    durationLabel: "30s Rhythm",
    controlsHint: "Alternate A / D (or ← / → or Stroke buttons) in rhythm with the green pace ring!",
    description: "Sprint laps across HKDI's 1/F D114 Indoor Swimming Pool! Nail rhythmic strokes and wall flip-turn boosts.",
    thresholds: { S: 950, A: 650, B: 380 },
  },
  {
    id: "canteen_rush",
    category: "campus",
    title: "LW007 Food+ Canteen Rush",
    zhTitle: "LW007 飯堂高峰出餐",
    icon: "🍜",
    gcpIcon: "./assets/gcp-icons/pubsub.svg",
    badge: "Campus Food Break",
    roomHint: "G/F LW007 · 8/F Lounge",
    defaultScene: "cloudstarter",
    defaultRoom: "LW007",
    durationLabel: "45s Queue Dash",
    controlsHint: "Press keys 1–4 or click counter items in order to serve hungry students!",
    description: "Lunch rush at LW007 Food+! Treat student orders like a Pub/Sub queue — serve Ramen, Milk Tea, Curry & Toast fast!",
    thresholds: { S: 950, A: 650, B: 360 },
  },
]);

const RANK_REWARDS = {
  S: { xp: 60, balls: 3, color: "#facc15" },
  A: { xp: 45, balls: 2, color: "#38bdf8" },
  B: { xp: 30, balls: 1, color: "#34d399" },
  C: { xp: 20, balls: 1, color: "#cbd5e1" },
};

const IAM_CARDS = [
  // APPROVE (minimal & appropriate)
  {
    principal: "cloudbuild-sa@hkdi-prod.iam",
    task: "Deploy new container revision to Cloud Run",
    requested: "roles/run.developer",
    answer: "approve",
    reason: "Exact minimal role to deploy Cloud Run services without project-wide admin rights.",
  },
  {
    principal: "metrics-agent@hkdi-prod.iam",
    task: "Export app latency telemetry to Cloud Monitoring",
    requested: "roles/monitoring.metricWriter",
    answer: "approve",
    reason: "Write-only metric ingestion follows strict least privilege.",
  },
  {
    principal: "student-analyst@hkiit.edu.hk",
    task: "Query the course dataset. The analyst already has BigQuery Job User on the project.",
    requested: "roles/bigquery.dataViewer",
    answer: "approve",
    reason: "Grant Data Viewer on the course dataset to read its tables. The existing roles/bigquery.jobUser grant lets the analyst run query jobs.",
  },
  {
    principal: "worker-sub@hkdi-prod.iam",
    task: "Pull order events from a Pub/Sub subscription",
    requested: "roles/pubsub.subscriber",
    answer: "approve",
    reason: "Scoped strictly to consuming messages, cannot modify topics or IAM.",
  },
  {
    principal: "ci-pusher@hkdi-prod.iam",
    task: "Push verified Docker images to Artifact Registry",
    requested: "roles/artifactregistry.writer",
    answer: "approve",
    reason: "Allows pushing container layers without granting repo deletion or admin.",
  },
  {
    principal: "web-cdn-reader@hkdi-prod.iam",
    task: "Read static portfolio assets from a Cloud Storage bucket",
    requested: "roles/storage.objectViewer",
    answer: "approve",
    reason: "Object-level read-only access is ideal for serving static media.",
  },
  // DOWNGRADE (over-privileged -> specific least-privilege role)
  {
    principal: "portfolio-site-sa@hkdi-web.iam",
    task: "Read static HTML/PNG files from GCS bucket",
    requested: "roles/owner",
    answer: "downgrade",
    betterRole: "roles/storage.objectViewer",
    reason: "Never grant roles/owner to a static reader! Downgrade to roles/storage.objectViewer.",
  },
  {
    principal: "bi-dashboard-sa@hkdi-data.iam",
    task: "Run Looker queries on an authorized BigQuery view. The dashboard already has Data Viewer on the view.",
    requested: "roles/bigquery.admin",
    answer: "downgrade",
    betterRole: "roles/bigquery.jobUser",
    reason: "Job User on the query project grants bigquery.jobs.create. The authorized view already provides the data, so the dashboard needs neither admin access nor direct access to the source tables.",
  },
  {
    principal: "event-emitter-fn@hkdi-app.iam",
    task: "Publish JSON notifications to one Pub/Sub topic",
    requested: "roles/editor",
    answer: "downgrade",
    betterRole: "roles/pubsub.publisher",
    reason: "Basic roles/editor is way too broad! Use roles/pubsub.publisher on that topic.",
  },
  {
    principal: "log-forwarder@hkdi-ops.iam",
    task: "Write structured JSON logs to Cloud Logging",
    requested: "roles/editor",
    answer: "downgrade",
    betterRole: "roles/logging.logWriter",
    reason: "Replace broad roles/editor with single-purpose roles/logging.logWriter.",
  },
  {
    principal: "finops-intern@hkiit.edu.hk",
    task: "Inspect monthly lab budget & cost breakdown",
    requested: "roles/billing.admin",
    answer: "downgrade",
    betterRole: "roles/billing.viewer",
    reason: "Auditors only need read visibility — downgrade to roles/billing.viewer.",
  },
  {
    principal: "secret-reader-run@hkdi-api.iam",
    task: "Read one API key version from Secret Manager at startup",
    requested: "roles/secretmanager.admin",
    answer: "downgrade",
    betterRole: "roles/secretmanager.secretAccessor",
    reason: "Use roles/secretmanager.secretAccessor on the specific secret, never admin.",
  },
  // DENY (dangerous / public / prohibited)
  {
    principal: "allUsers (Public Internet)",
    task: "Access production Secret Manager vault",
    requested: "roles/secretmanager.admin",
    answer: "deny",
    reason: "CRITICAL! Never grant allUsers access to Secret Manager — instant credential breach.",
  },
  {
    principal: "allAuthenticatedUsers",
    task: "Manage project IAM policies",
    requested: "roles/iam.securityAdmin",
    answer: "deny",
    reason: "allAuthenticatedUsers includes every Google account worldwide — MUST DENY!",
  },
  {
    principal: "random-personal@gmail.com",
    task: "Temporary debugging on HKDI exam grading project",
    requested: "roles/resourcemanager.projectIamAdmin",
    answer: "deny",
    reason: "Unverified external personal account requesting IAM admin on prod — DENY!",
  },
  {
    principal: "allUsers (Public Internet)",
    task: "Administer Cloud SQL production database",
    requested: "roles/cloudsql.admin",
    answer: "deny",
    reason: "Public internet database admin access violates every Zero-Trust principle.",
  },
  {
    principal: "unverified-webhook-bot",
    task: "Create & delete Compute Engine VMs across all zones",
    requested: "roles/compute.admin",
    answer: "deny",
    reason: "Unverified external bot requesting compute.admin risks cryptojacking — DENY!",
  },
  {
    principal: "allUsers (Public Internet)",
    task: "Rotate & destroy Cloud KMS encryption keys",
    requested: "roles/cloudkms.admin",
    answer: "deny",
    reason: "Exposing KMS key admin publicly could permanently destroy encrypted data!",
  },
];

const BQ_ROUNDS = [
  {
    title: "Campus Clickstream Analytics",
    startTb: 10.0,
    endMb: 18,
    sql: `SELECT * FROM \`hkdi.web_events\`\nWHERE CAST(event_ts AS STRING) LIKE '2026-12%'\nORDER BY RAND();`,
    options: [
      { id: "p1", label: "Filter by _PARTITIONDATE >= '2026-12-01'", good: true, drop: 0.78, note: "Partition pruning skips 90%+ of historical partitions!" },
      { id: "p2", label: "Select only 3 needed columns (drop SELECT *)", good: true, drop: 0.72, note: "BigQuery is columnar — fewer columns = massively fewer bytes scanned!" },
      { id: "p3", label: "CLUSTER BY campus_wing, user_id", good: true, drop: 0.65, note: "Clustering co-locates blocks for rapid filtered scans." },
      { id: "b1", label: "Keep SELECT * and add LIMIT 100", good: false, note: "Trap! LIMIT does NOT reduce bytes scanned in BigQuery." },
      { id: "b2", label: "Add CROSS JOIN with campus_rooms", good: false, note: "Trap! CROSS JOIN explodes row count and slot cost." },
      { id: "b3", label: "Wrap partition column in FORMAT_DATE()", good: false, note: "Trap! Wrapping partition columns in functions disables pruning." },
    ],
  },
  {
    title: "HKIIT Lab Telemetry Daily Rollup",
    startTb: 8.4,
    endMb: 24,
    sql: `SELECT COUNT(DISTINCT student_id), *\nFROM \`hkiit.lab_logs\`\nWHERE region != 'mars';`,
    options: [
      { id: "p1", label: "Use APPROX_COUNT_DISTINCT(student_id)", good: true, drop: 0.68, note: "HyperLogLog++ runs much faster with <1% error and lower slot usage." },
      { id: "p2", label: "Query pre-aggregated Materialized View", good: true, drop: 0.80, note: "Materialized views serve incremental rollups for pennies!" },
      { id: "p3", label: "Prune to last 7 days via DATE(ts) partition", good: true, drop: 0.75, note: "Direct partition predicate eliminates scanning old years." },
      { id: "b1", label: "Disable BigQuery Query Result Cache", good: false, note: "Trap! Cached repeat queries are FREE — never disable cache unnecessarily." },
      { id: "b2", label: "Use SELECT * with ORDER BY ts DESC", good: false, note: "Trap! Sorting all columns across 8.4 TB burns huge shuffle slots." },
      { id: "b3", label: "Self-JOIN the full table to deduplicate", good: false, note: "Trap! Self-joins double scanned bytes; use QUALIFY ROW_NUMBER()." },
    ],
  },
  {
    title: "CloudMon Battle Leaderboard",
    startTb: 12.5,
    endMb: 35,
    sql: `SELECT * FROM \`rpg.battles\` b\nJOIN \`rpg.trainers\` t ON TRUE\nWHERE LOWER(b.scene_id) = 'ridge';`,
    options: [
      { id: "p1", label: "Replace ON TRUE with inner JOIN ON b.trainer_id = t.id", good: true, drop: 0.82, note: "Eliminates a catastrophic Cartesian product!" },
      { id: "p2", label: "Filter b.scene_id = 'ridge' on clustered column", good: true, drop: 0.70, note: "Avoids LOWER() full scan and unlocks block pruning." },
      { id: "p3", label: "Project only trainer_id, score, scene_id", good: true, drop: 0.72, note: "Avoids reading wide JSON payload columns." },
      { id: "b1", label: "Add ORDER BY RAND() LIMIT 50", good: false, note: "Trap! RAND() forces a full-table shuffle and breaks caching." },
      { id: "b2", label: "Store query results as uncompressed CSV", good: false, note: "Trap! Uncompressed CSV bloats storage & scan bytes vs Capacitor/Parquet." },
      { id: "b3", label: "Convert scene_id to REGEXP_CONTAINS('.*ridge.*')", good: false, note: "Trap! Regex wildcards prevent cluster pruning and burn CPU." },
    ],
  },
  {
    title: "G/F Courtyard Footfall Sensor IoT",
    startTb: 6.2,
    endMb: 12,
    sql: `SELECT * FROM \`campus.iot_raw_json\`\nWHERE JSON_VALUE(payload, '$.floor') = '7F';`,
    options: [
      { id: "p1", label: "Partition by ingestion_date + require_partition_filter", good: true, drop: 0.78, note: "Enforces safe bounded scans for every teammate!" },
      { id: "p2", label: "Extract floor as native typed STRING column", good: true, drop: 0.72, note: "Native columns scan 100x cheaper than parsing huge JSON blobs." },
      { id: "p3", label: "Enable BI Engine / Dry-Run max_bytes_billed guard", good: true, drop: 0.66, note: "Protects budget against accidental multi-TB queries!" },
      { id: "b1", label: "Query raw JSON with LIKE '%7F%'", good: false, note: "Trap! Full substring scan reads every byte of every JSON blob." },
      { id: "b2", label: "Remove WHERE clause and filter in Python", good: false, note: "Trap! Downloading 6.2 TB to Python incurs huge scan & egress costs." },
      { id: "b3", label: "UNION ALL the same table 3 times", good: false, note: "Trap! Multiplies scanned bytes unnecessarily." },
    ],
  },
  {
    title: "Global Cloud Build Cost Audit",
    startTb: 15.0,
    endMb: 40,
    sql: `SELECT * FROM \`finops.gcp_billing_export\`\nWHERE usage_start_time > TIMESTAMP('2020-01-01');`,
    options: [
      { id: "p1", label: "Filter invoice.month = '202612' + _PARTITIONDATE", good: true, drop: 0.84, note: "Narrows 6 years of billing rows down to the active month!" },
      { id: "p2", label: "Select only service.description, cost, credits", good: true, drop: 0.74, note: "Skips nested labels & SKU metadata arrays you don't need." },
      { id: "p3", label: "CLUSTER BY project.id, service.description", good: true, drop: 0.68, note: "Accelerates per-project FinOps rollups." },
      { id: "b1", label: "Add LIMIT 10 without changing WHERE", good: false, note: "Trap! Billing export still scans all 15 TB before taking 10 rows." },
      { id: "b2", label: "UNNEST(labels) across all 6 years first", good: false, note: "Trap! Unnesting before filtering explodes intermediate rows." },
      { id: "b3", label: "Run SELECT * every 10 seconds from cron", good: false, note: "Trap! Polling unpartitioned SELECT * on cron destroys your budget." },
    ],
  },
];

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shuffleCopy(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function computeRank(gameMeta, score) {
  const t = gameMeta.thresholds;
  if (score >= t.S) return "S";
  if (score >= t.A) return "A";
  if (score >= t.B) return "B";
  return "C";
}

function formatPoints(count) {
  return `${count} ${count === 1 ? "point" : "points"}`;
}

export function getArcadeGoal(gameMeta, { previousBest = null, score = null } = {}) {
  const rank = computeRank(gameMeta, score ?? previousBest ?? 0);
  const nextRank = { C: "B", B: "A", A: "S" }[rank];
  if (nextRank) {
    const target = gameMeta.thresholds[nextRank];
    return score === null
      ? `Goal: ${target} for Rank ${nextRank}`
      : `${formatPoints(target - score)} to Rank ${nextRank} (${target})`;
  }

  if (score === null) return `Rank S · Match your best of ${previousBest}`;
  if (previousBest === null) return "Top rank on your first run!";
  if (score === previousBest) return "Top rank! You matched your personal best.";
  if (score > previousBest) return `Top rank! You beat your best by ${formatPoints(score - previousBest)}.`;
  return `Top rank! ${formatPoints(previousBest - score)} to match your best of ${previousBest}.`;
}

function formatBytesScanned(tbVal) {
  if (tbVal >= 1) return `${tbVal.toFixed(2)} TB`;
  const gb = tbVal * 1024;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = gb * 1024;
  return `${Math.max(1, Math.round(mb))} MB`;
}

export function createMiniGamesManager({
  onOpenModal,
  onCloseModal,
  onReward,
  onArcadeStart = null,
  onArcadeComplete = null,
  onGoToRoom,
  playSfx = () => {},
  prefersReducedMotion = () => false,
  getStationsCatalog = () => [],
  getIgnoreInterruptions = () => false,
  setIgnoreInterruptions = () => {},
}) {
  let stats = loadStats();
  let activeCleanup = null;
  let activeGameId = null;
  let activeStationLabel = null;
  let activeRunTokenPromise = null;
  const GRADED_GCP_GAMES = MINIGAMES_CATALOG.filter((g) => g.category === "gcp");

  function loadStats() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getStats() {
    return stats;
  }

  function syncServerProgress(completions) {
    if (!completions || typeof completions !== "object") return;
    const rankOrder = { C: 1, B: 2, A: 3, S: 4 };
    const gradedIds = new Set(GRADED_GCP_GAMES.map((g) => g.id));
    let changed = false;
    for (const [gid, rec] of Object.entries(completions)) {
      if (!gradedIds.has(gid) || !rec || typeof rec !== "object") continue;
      const prev = stats[gid] || { bestScore: 0, bestRank: null, plays: 0, cleared: false, passed: false };
      const srvScore = Math.max(0, Number(rec.best_score || rec.last_score || 0));
      const srvRank = String(rec.best_rank || rec.last_rank || "");
      const bestRank =
        srvRank && (!prev.bestRank || (rankOrder[srvRank] || 0) > (rankOrder[prev.bestRank] || 0))
          ? srvRank
          : prev.bestRank;
      const passed = Boolean(prev.passed || rec.passed);
      stats[gid] = {
        bestScore: Math.max(prev.bestScore || 0, srvScore),
        bestRank,
        plays: Math.max(prev.plays || 0, Number(rec.plays || 0)),
        cleared: Boolean(prev.cleared || passed || srvScore > 0),
        passed,
      };
      changed = true;
    }
    if (changed) saveStats();
  }

  function teardownActiveGame() {
    if (typeof activeCleanup === "function") {
      try {
        activeCleanup();
      } catch {
        // Ignore teardown errors
      }
    }
    activeCleanup = null;
    activeGameId = null;
    activeStationLabel = null;
    activeRunTokenPromise = null;
  }

  function getModalElements() {
    return {
      modal: document.getElementById("modal-arcade"),
      title: document.getElementById("arcade-modal-title"),
      subtitle: document.getElementById("arcade-modal-subtitle"),
      backBtn: document.getElementById("btn-arcade-back"),
      hubView: document.getElementById("arcade-hub-view"),
      playView: document.getElementById("arcade-play-view"),
      grid: document.getElementById("arcade-hub-grid"),
      summary: document.getElementById("arcade-hub-summary"),
    };
  }

  function recordFinish(gameMeta, score, takeawayText, extraMetrics = "") {
    const runTokenPromise = activeRunTokenPromise;
    teardownActiveGame();
    const cleanScore = Math.max(0, Math.round(score));
    const rank = computeRank(gameMeta, cleanScore);
    const isGradedGcp = gameMeta.category === "gcp";
    const passed = rank === "S" || rank === "A" || rank === "B";
    const prev = stats[gameMeta.id] || { bestScore: 0, bestRank: null, plays: 0, cleared: false, passed: false };
    const isFirstClear = !prev.cleared;
    const isNewBest = cleanScore > (prev.bestScore || 0);

    const rankOrder = { C: 1, B: 2, A: 3, S: 4 };
    const bestRank =
      !prev.bestRank || rankOrder[rank] > rankOrder[prev.bestRank] ? rank : prev.bestRank;

    stats[gameMeta.id] = {
      bestScore: Math.max(prev.bestScore || 0, cleanScore),
      bestRank,
      plays: (prev.plays || 0) + 1,
      cleared: true,
      passed: isGradedGcp ? Boolean(prev.passed || passed) : false,
    };
    saveStats();

    const base = RANK_REWARDS[rank] || RANK_REWARDS.C;
    let xp = 10;
    let cloudBalls = 0;
    if (isFirstClear) {
      xp = base.xp;
      cloudBalls = base.balls;
    } else if (isNewBest) {
      xp = Math.max(15, Math.round(base.xp * 0.6));
      cloudBalls = Math.max(1, base.balls - 1);
    }

    playSfx(rank === "S" || rank === "A" ? "gotcha" : "spin");
    if (typeof onReward === "function") {
      onReward({
        minigameId: gameMeta.id,
        title: gameMeta.title,
        rank,
        score: cleanScore,
        xp,
        cloudBalls,
        isFirstClear,
        isNewBest,
      });
    }
    if (isGradedGcp && typeof onArcadeComplete === "function") {
      Promise.resolve(runTokenPromise)
        .catch(() => null)
        .then((runToken) => {
          try {
            onArcadeComplete({
              game_id: gameMeta.id,
              score: cleanScore,
              rank,
              passed,
              ...(runToken ? { run_token: runToken } : {}),
            });
          } catch {
            // Ignore network/callback errors so result card always renders
          }
        });
    }

    const { playView, subtitle } = getModalElements();
    if (!playView) return;
    subtitle.textContent = getArcadeGoal(gameMeta, {
      previousBest: isFirstClear ? null : prev.bestScore,
      score: cleanScore,
    });
    const rankColor = (RANK_REWARDS[rank] || RANK_REWARDS.C).color;
    const modeBadgeHtml = isGradedGcp
      ? passed
        ? `<div class="mg-graded-badge" style="display:inline-block;margin:6px 0 10px;padding:4px 10px;border-radius:999px;background:rgba(52,211,153,0.16);border:1px solid rgba(52,211,153,0.45);color:#6ee7b7;font-size:12px;font-weight:700;">🏆 Graded GCP Mini-Game · +1 Real Arcade Mark (Rank ${rank})</div>`
        : `<div class="mg-graded-badge" style="display:inline-block;margin:6px 0 10px;padding:4px 10px;border-radius:999px;background:rgba(148,163,184,0.16);border:1px solid rgba(148,163,184,0.4);color:#e2e8f0;font-size:12px;font-weight:700;">🎯 Graded GCP Mini-Game · Reach Rank B+ for +1 Arcade Mark</div>`
      : `<div class="mg-easter-egg-badge" style="display:inline-block;margin:6px 0 10px;padding:4px 10px;border-radius:999px;background:rgba(250,204,21,0.16);border:1px solid rgba(250,204,21,0.45);color:#fef08a;font-size:12px;font-weight:700;">🥚 Campus Easter Egg · Fun Only (No Mark)</div>`;
    const rewardNote = !isGradedGcp
      ? `🎉 Campus Easter Egg Run Complete (Fun Only · No Mark)!`
      : isFirstClear
        ? `🎉 First Clear Reward: +${xp} Bonus XP${cloudBalls ? ` · +${cloudBalls} Deploy Token${cloudBalls > 1 ? "s" : ""}` : ""}!`
        : isNewBest
          ? `🏆 New High Score Bonus: +${xp} Bonus XP${cloudBalls ? ` · +${cloudBalls} Deploy Token${cloudBalls > 1 ? "s" : ""}` : ""}!`
          : `⚡ Practice Run Complete: +${xp} Bonus XP!`;

    playView.innerHTML = `
      <div class="mg-result-card">
        <div class="mg-result-rank" style="color:${rankColor}; border-color:${rankColor};">
          <span>RANK</span>
          <strong>${rank}</strong>
        </div>
        <h3>${gameMeta.icon} ${escapeHtml(gameMeta.title)} Complete!</h3>
        ${modeBadgeHtml}
        <div class="mg-result-score-row">
          <div class="mg-stat-box"><span>SCORE</span><strong>${cleanScore}</strong></div>
          <div class="mg-stat-box"><span>BEST</span><strong>${stats[gameMeta.id].bestScore}</strong></div>
          <div class="mg-stat-box"><span>BEST RANK</span><strong>${bestRank}</strong></div>
        </div>
        ${extraMetrics ? `<div class="mg-result-metrics">${escapeHtml(extraMetrics)}</div>` : ""}
        <div class="mg-result-reward">${escapeHtml(rewardNote)}</div>
        <div class="mg-result-takeaway">
          <strong>☁️ GCP / Campus Takeaway:</strong> ${escapeHtml(takeawayText)}
        </div>
        <div class="mg-result-actions">
          <button id="mg-btn-replay" class="btn btn-primary" type="button">↻ Play Again</button>
          <button id="mg-btn-hub" class="btn btn-secondary" type="button">🕹️ All Mini-Games</button>
          <button id="mg-btn-exit" class="btn btn-secondary" type="button">Return to Campus</button>
        </div>
      </div>
    `;
    playView.querySelector("#mg-btn-replay")?.addEventListener("click", () => {
      openMiniGame(gameMeta.id, { label: activeStationLabel });
    });
    playView.querySelector("#mg-btn-hub")?.addEventListener("click", () => {
      playSfx("click");
      openArcadeHub();
    });
    playView.querySelector("#mg-btn-exit")?.addEventListener("click", () => {
      playSfx("click");
      closeArcade();
    });
    playView.querySelector("#mg-btn-replay")?.focus();
  }

  function openArcadeHub() {
    teardownActiveGame();
    const els = getModalElements();
    if (!els.modal || !els.hubView || !els.playView || !els.grid) return;

    const uiLang = getUiLanguage();
    const visibleGames = GRADED_GCP_GAMES;
    els.title.textContent = t("arcade.title", uiLang);
    els.subtitle.textContent = t("arcade.subtitle_with_count", uiLang, { count: visibleGames.length });
    els.backBtn?.classList.add("hidden");
    els.hubView.classList.remove("hidden");
    els.playView.classList.add("hidden");
    els.playView.innerHTML = "";

    const stations = getStationsCatalog();
    const passedCount = visibleGames.filter((g) => {
      const st = stats[g.id];
      return Boolean(st?.passed || (st?.bestRank && ["S", "A", "B"].includes(st.bestRank)));
    }).length;
    const totalBest = visibleGames.reduce((sum, g) => sum + (stats[g.id]?.bestScore || 0), 0);
    if (els.summary) {
      const ignoreChecked = Boolean(getIgnoreInterruptions?.());
      els.summary.innerHTML = `
        <div class="mg-hub-stats-row">
          <span class="badge badge-xp">${escapeHtml(t("arcade.cleared", uiLang, { cleared: passedCount, total: visibleGames.length }))}</span>
          <span class="badge badge-realm">${escapeHtml(t("arcade.score", uiLang, { score: totalBest }))}</span>
          <label class="hunt-quiet-toggle"><input type="checkbox" class="hunt-quiet" ${ignoreChecked ? "checked" : ""} /> ${escapeHtml(t("dex.ignore_interruptions", uiLang))}</label>
          <span class="mg-hub-tip">${escapeHtml(t("arcade.tip", uiLang))}</span>
        </div>
        <div class="mg-easter-egg-note" style="margin-top:8px;padding:6px 10px;border-radius:8px;background:rgba(250,204,21,0.08);border:1px dashed rgba(250,204,21,0.35);color:#fef08a;font-size:12px;">
          ${escapeHtml(t("arcade.easter_egg_note", uiLang))}
        </div>
      `;
      const quietCb = els.summary.querySelector(".hunt-quiet");
      if (quietCb) {
        quietCb.addEventListener("change", () => {
          setIgnoreInterruptions?.(quietCb.checked);
        });
      }
    }

    els.grid.innerHTML = visibleGames.map((g) => {
      const st = stats[g.id] || {};
      const rankBadge = st.bestRank
        ? `<span class="mg-rank-pill rank-${st.bestRank}">${escapeHtml(t("arcade.rank_label", uiLang, { rank: st.bestRank, score: st.bestScore }))}</span>`
        : `<span class="mg-rank-pill rank-new">${escapeHtml(t("arcade.rank_new", uiLang))}</span>`;
      const stationMatch = stations.find((s) => s.minigameId === g.id);
      const goLabel = stationMatch
        ? `${stationMatch.roomCode || g.defaultRoom}${stationMatch.sceneShort ? ` (${stationMatch.sceneShort})` : ""}`
        : g.defaultRoom;
      return `
        <div class="mg-hub-card">
          <div class="mg-hub-card-head">
            <div class="mg-hub-icon-wrap">
              <span class="mg-hub-emoji">${g.icon}</span>
              <img class="mg-hub-gcp-icon" src="${escapeHtml(g.gcpIcon)}" alt="" />
            </div>
            <div class="mg-hub-meta">
              <div class="mg-hub-title">${escapeHtml(g.title)}</div>
              <div class="mg-hub-zh">${uiLang === "en-US" ? escapeHtml(g.durationLabel) : `${escapeHtml(g.zhTitle)} &bull; ${escapeHtml(g.durationLabel)}`}</div>
            </div>
            ${rankBadge}
          </div>
          <p class="mg-hub-desc">${escapeHtml(g.description)}</p>
          <div class="mg-hub-tags">
            <span class="mg-tag-badge">${escapeHtml(g.badge)}</span>
            <span class="mg-tag-loc">📍 ${escapeHtml(g.roomHint)}</span>
          </div>
          <div class="mg-hub-actions">
            <button class="btn btn-sm btn-primary" data-mg-goto="${escapeHtml(g.id)}" type="button">${escapeHtml(t("dex.run_to", uiLang, { target: goLabel }))}</button>
          </div>
        </div>
      `;
    }).join("");

    els.grid.querySelectorAll("[data-mg-goto]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mgId = btn.dataset.mgGoto;
        const g = MINIGAMES_CATALOG.find((x) => x.id === mgId);
        const match = stations.find((s) => s.minigameId === mgId);
        playSfx("click");
        closeArcade();
        if (typeof onGoToRoom === "function") {
          onGoToRoom(
            match || {
              minigameId: mgId,
              sceneId: g?.defaultScene || "cloudstarter",
              roomCode: g?.defaultRoom || "",
              label: g?.title || "Arcade Station",
            }
          );
        }
      });
    });

    if (typeof onOpenModal === "function") onOpenModal("modal-arcade");
  }

  function openMiniGame(minigameId, stationCtx = null) {
    const gameMeta = MINIGAMES_CATALOG.find((g) => g.id === minigameId) || MINIGAMES_CATALOG[0];
    teardownActiveGame();
    activeGameId = gameMeta.id;
    activeStationLabel = stationCtx && stationCtx.label ? stationCtx.label : null;
    if (gameMeta.category === "gcp" && typeof onArcadeStart === "function") {
      activeRunTokenPromise = Promise.resolve()
        .then(() => onArcadeStart({ game_id: gameMeta.id }))
        .catch(() => null);
    }

    const els = getModalElements();
    if (!els.modal || !els.hubView || !els.playView) return;

    const rawTitle = activeStationLabel || gameMeta.title;
    els.title.textContent = rawTitle.startsWith(gameMeta.icon) ? rawTitle : `${gameMeta.icon} ${rawTitle}`;
    const goal = getArcadeGoal(gameMeta, { previousBest: stats[gameMeta.id]?.bestScore });
    els.subtitle.textContent = `${goal} · ${gameMeta.controlsHint}`;
    els.backBtn?.classList.remove("hidden");
    els.hubView.classList.add("hidden");
    els.playView.classList.remove("hidden");
    els.playView.innerHTML = "";

    playSfx("arcade");
    if (typeof onOpenModal === "function") onOpenModal("modal-arcade");

    if (gameMeta.id === "vpc_firewall") startVpcFirewall(els.playView, gameMeta);
    else if (gameMeta.id === "gke_stacker") startGkeStacker(els.playView, gameMeta);
    else if (gameMeta.id === "iam_inspector") startIamInspector(els.playView, gameMeta);
    else if (gameMeta.id === "bq_optimizer") startBqOptimizer(els.playView, gameMeta);
    else if (gameMeta.id === "rooftop_hoops") startRooftopHoops(els.playView, gameMeta);
    else if (gameMeta.id === "lb_router") startLbRouter(els.playView, gameMeta);
    else if (gameMeta.id === "kms_vault") startKmsVault(els.playView, gameMeta);
    else if (gameMeta.id === "pubsub_wiring") startPubsubWiring(els.playView, gameMeta);
    else if (gameMeta.id === "tf_plan_audit") startTfPlanAudit(els.playView, gameMeta);
    else if (gameMeta.id === "swim_sprint") startSwimSprint(els.playView, gameMeta);
    else if (gameMeta.id === "canteen_rush") startCanteenRush(els.playView, gameMeta);
    else if (typeof MODULE_RUNNERS[gameMeta.id] === "function") {
      activeCleanup = MODULE_RUNNERS[gameMeta.id](els.playView, gameMeta, {
        recordFinish,
        playSfx,
        escapeHtml,
        prefersReducedMotion,
        shuffleCopy,
      });
    }
  }

  function closeArcade() {
    teardownActiveGame();
    if (typeof onCloseModal === "function") onCloseModal("modal-arcade");
  }

  // =========================================================================
  // GAME 1: ⚡ VPC Firewall / Cloud Armor Rush (Canvas 60fps 4-Lane Arcade)
  // =========================================================================
  function startVpcFirewall(container, gameMeta) {
    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-vpc-time">45s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-vpc-score">0</strong></span>
        <span class="mg-pill">🔥 Combo: <strong id="mg-vpc-combo">x1</strong></span>
        <span class="mg-pill">❤️ Backend HP: <strong id="mg-vpc-hp">❤️❤️❤️</strong></span>
      </div>
      <div class="mg-canvas-wrap">
        <canvas id="mg-vpc-canvas" width="640" height="360" aria-label="VPC Firewall Rush Arcade"></canvas>
      </div>
      <div class="mg-lane-btns">
        ${[0, 1, 2, 3].map((i) => `<button class="btn btn-sm mg-lane-btn" data-lane="${i}" type="button">[${i + 1}] Lane ${i + 1}: <span class="mg-lane-state">OPEN</span></button>`).join("")}
      </div>
      <div class="mg-legend-row">
        <span style="color:#4ade80;">● Green = Valid Traffic (KEEP OPEN)</span>
        <span style="color:#f87171;">● Red = Malicious Attack (TOGGLE SHIELD TO BLOCK!)</span>
      </div>
    `;

    const canvas = container.querySelector("#mg-vpc-canvas");
    const ctx = canvas.getContext("2d");
    const elTime = container.querySelector("#mg-vpc-time");
    const elScore = container.querySelector("#mg-vpc-score");
    const elCombo = container.querySelector("#mg-vpc-combo");
    const elHp = container.querySelector("#mg-vpc-hp");
    const laneBtns = Array.from(container.querySelectorAll("[data-lane]"));

    const LANES = 4;
    const LANE_W = canvas.width / LANES;
    const GATE_Y = canvas.height - 68;
    const shields = [false, false, false, false];
    const GOOD_TAGS = ["HTTPS 443", "Healthcheck", "Pub/Sub", "gRPC API"];
    const BAD_TAGS = ["SQLi", "DDoS Flood", "XSS Attack", "SSH Brute"];

    let packets = [];
    let sparks = [];
    let score = 0;
    let combo = 1;
    let hp = 3;
    let blockedCount = 0;
    let passedCount = 0;
    let timeLeft = 45;
    let spawnAcc = 0;
    let lastTs = performance.now();
    let rafId = null;
    let ended = false;
    let flashMsg = { text: "Cloud Armor Ready! Block RED, allow GREEN!", color: "#38bdf8", ttl: 2.2 };

    const syncButtons = () => {
      laneBtns.forEach((b, idx) => {
        const on = shields[idx];
        b.classList.toggle("is-shield-on", on);
        const st = b.querySelector(".mg-lane-state");
        if (st) st.textContent = on ? "🛡️ BLOCK" : "ALLOW";
      });
    };

    const toggleLane = (idx) => {
      if (ended || idx < 0 || idx >= LANES) return;
      shields[idx] = !shields[idx];
      playSfx("shield", { blocking: shields[idx] });
      syncButtons();
    };

    laneBtns.forEach((b) => b.addEventListener("click", () => toggleLane(Number(b.dataset.lane))));
    const onCanvasClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      toggleLane(Math.min(LANES - 1, Math.max(0, Math.floor(x / LANE_W))));
    };
    canvas.addEventListener("pointerdown", onCanvasClick);

    const onKeyDown = (e) => {
      if (e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        toggleLane(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const addBurst = (x, y, color) => {
      if (prefersReducedMotion()) return;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
        sparks.push({ x, y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, color, life: 0.45 });
      }
    };

    const finish = () => {
      if (ended) return;
      ended = true;
      recordFinish(
        gameMeta,
        score,
        "Cloud Armor WAF rules & VPC Firewall policies block SQLi/XSS/DDoS at the Google Cloud edge while keeping legitimate HTTPS and Healthcheck probes flowing.",
        `Threats Blocked: ${blockedCount} · Valid Requests Served: ${passedCount} · HP Left: ${hp}/3`
      );
    };

    const loop = (now) => {
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      timeLeft = Math.max(0, timeLeft - dt);
      elTime.textContent = `${Math.ceil(timeLeft)}s`;

      const elapsed = 45 - timeLeft;
      const spawnInterval = Math.max(0.42, 1.08 - elapsed * 0.014);
      const speed = 105 + elapsed * 2.9;

      spawnAcc += dt;
      if (spawnAcc >= spawnInterval) {
        spawnAcc = 0;
        const lane = Math.floor(Math.random() * LANES);
        const isBad = Math.random() < 0.52;
        packets.push({
          lane,
          x: lane * LANE_W + LANE_W / 2,
          y: -18,
          isBad,
          label: isBad
            ? BAD_TAGS[Math.floor(Math.random() * BAD_TAGS.length)]
            : GOOD_TAGS[Math.floor(Math.random() * GOOD_TAGS.length)],
          resolved: false,
        });
      }

      for (const pk of packets) {
        pk.y += speed * dt;
        if (!pk.resolved && pk.y >= GATE_Y - 10) {
          pk.resolved = true;
          const shielded = shields[pk.lane];
          if (pk.isBad && shielded) {
            blockedCount++;
            score += 45 * combo;
            combo = Math.min(5, combo + 1);
            playSfx("score", { streak: combo });
            addBurst(pk.x, GATE_Y, "#38bdf8");
            flashMsg = { text: `🛡️ Blocked ${pk.label}! +${45 * (combo - 1 || 1)}`, color: "#38bdf8", ttl: 0.9 };
          } else if (pk.isBad && !shielded) {
            hp = Math.max(0, hp - 1);
            combo = 1;
            playSfx("error");
            addBurst(pk.x, GATE_Y + 20, "#ef4444");
            flashMsg = { text: `💥 ${pk.label} hit Cloud Run backend! -1 HP`, color: "#f87171", ttl: 1.1 };
          } else if (!pk.isBad && !shielded) {
            passedCount++;
            score += 25 * combo;
            playSfx("packet", { hits: 1 });
            addBurst(pk.x, GATE_Y + 12, "#4ade80");
          } else {
            // Blocked good traffic!
            score = Math.max(0, score - 15);
            combo = 1;
            playSfx("error");
            flashMsg = { text: `⚠️ False Positive: blocked ${pk.label}!`, color: "#fbbf24", ttl: 1.0 };
          }
          elScore.textContent = String(score);
          elCombo.textContent = `x${combo}`;
          elHp.textContent = hp > 0 ? "❤️".repeat(hp) : "💔";
        }
      }
      packets = packets.filter((p) => !p.resolved && p.y < canvas.height + 20);

      for (const sp of sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
      }
      sparks = sparks.filter((s) => s.life > 0);
      if (flashMsg.ttl > 0) flashMsg.ttl -= dt;

      // Render Canvas
      ctx.fillStyle = "#0b1220";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < LANES; i++) {
        const lx = i * LANE_W;
        ctx.fillStyle = i % 2 === 0 ? "rgba(30, 41, 59, 0.55)" : "rgba(15, 23, 42, 0.72)";
        ctx.fillRect(lx, 0, LANE_W, canvas.height);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, canvas.height);
        ctx.stroke();

        // Lane header
        ctx.fillStyle = "rgba(148, 163, 184, 0.65)";
        ctx.font = "bold 11px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`VPC LANE ${i + 1}`, lx + LANE_W / 2, 18);

        // Cloud Armor Shield Gate
        const on = shields[i];
        ctx.fillStyle = on ? "rgba(14, 165, 233, 0.35)" : "rgba(34, 197, 94, 0.14)";
        ctx.fillRect(lx + 8, GATE_Y - 10, LANE_W - 16, 22);
        ctx.strokeStyle = on ? "#38bdf8" : "#22c55e";
        ctx.lineWidth = on ? 3 : 1.5;
        ctx.strokeRect(lx + 8, GATE_Y - 10, LANE_W - 16, 22);
        ctx.fillStyle = on ? "#e0f2fe" : "#86efac";
        ctx.font = "bold 11px Inter, sans-serif";
        ctx.fillText(on ? "🛡️ SHIELD ON" : "ALLOW PASS", lx + LANE_W / 2, GATE_Y + 5);
      }

      // Backend Cloud Run bar
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(0, canvas.height - 42, canvas.width, 42);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(0, canvas.height - 42, canvas.width, 2);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("☁️ CLOUD RUN / GKE PRODUCTION BACKEND", canvas.width / 2, canvas.height - 17);

      // Packets
      for (const pk of packets) {
        ctx.save();
        ctx.fillStyle = pk.isBad ? "#dc2626" : "#16a34a";
        ctx.strokeStyle = pk.isBad ? "#fca5a5" : "#86efac";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(pk.x - 54, pk.y - 14, 108, 28, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${pk.isBad ? "☠️" : "✅"} ${pk.label}`, pk.x, pk.y + 4);
        ctx.restore();
      }

      // Sparks
      for (const sp of sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Toast banner inside canvas
      if (flashMsg.ttl > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
        ctx.beginPath();
        ctx.roundRect(canvas.width / 2 - 175, 28, 350, 26, 6);
        ctx.fill();
        ctx.fillStyle = flashMsg.color;
        ctx.font = "bold 12px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(flashMsg.text, canvas.width / 2, 45);
        ctx.restore();
      }

      if (hp <= 0 || timeLeft <= 0) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    syncButtons();
    rafId = requestAnimationFrame(loop);
    activeCleanup = () => {
      ended = true;
      if (rafId) cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", onCanvasClick);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  // =========================================================================
  // GAME 2: 🐳 GKE Pod Autoscaler / Container Stacker (60s Bin-Packing)
  // =========================================================================
  function startGkeStacker(container, gameMeta) {
    const POD_TYPES = [
      { name: "cron-job", cpu: 1, color: "#38bdf8" },
      { name: "redis-cache", cpu: 1, color: "#22d3ee" },
      { name: "web-api", cpu: 2, color: "#34d399" },
      { name: "pubsub-sub", cpu: 2, color: "#a78bfa" },
      { name: "worker-svc", cpu: 3, color: "#f59e0b" },
      { name: "ml-infer", cpu: 4, color: "#f43f5e" },
    ];
    const NODE_CAP = 6;
    const makePod = () => {
      const p = POD_TYPES[Math.floor(Math.random() * POD_TYPES.length)];
      return { ...p };
    };

    const nodes = [[], [], [], []];
    const queue = [makePod(), makePod(), makePod(), makePod()];
    let score = 0;
    let combo = 1;
    let lives = 3;
    let clears = 0;
    let timeLeft = 60;
    let ended = false;
    let feedback = "Schedule the NEXT pod onto a GKE Node. Exact 6/6 triggers Autopilot Scale-Clear!";

    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-gke-time">60s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-gke-score">0</strong></span>
        <span class="mg-pill">⚡ Clears: <strong id="mg-gke-clears">0</strong> (x<span id="mg-gke-combo">1</span>)</span>
        <span class="mg-pill">❤️ Cluster: <strong id="mg-gke-lives">❤️❤️❤️</strong></span>
      </div>
      <div class="mg-gke-queue-bar">
        <div class="mg-gke-next-wrap">
          <span class="mg-gke-kicker">NEXT POD TO SCHEDULE</span>
          <div id="mg-gke-next"></div>
        </div>
        <div class="mg-gke-upcoming-wrap">
          <span class="mg-gke-kicker">UPCOMING QUEUE</span>
          <div id="mg-gke-upcoming" class="mg-gke-upcoming"></div>
        </div>
      </div>
      <div id="mg-gke-feedback" class="mg-feedback-banner">${escapeHtml(feedback)}</div>
      <div id="mg-gke-nodes" class="mg-gke-nodes"></div>
    `;

    const elTime = container.querySelector("#mg-gke-time");
    const elScore = container.querySelector("#mg-gke-score");
    const elClears = container.querySelector("#mg-gke-clears");
    const elCombo = container.querySelector("#mg-gke-combo");
    const elLives = container.querySelector("#mg-gke-lives");
    const elNext = container.querySelector("#mg-gke-next");
    const elUpcoming = container.querySelector("#mg-gke-upcoming");
    const elFeedback = container.querySelector("#mg-gke-feedback");
    const elNodes = container.querySelector("#mg-gke-nodes");

    const finish = () => {
      if (ended) return;
      ended = true;
      recordFinish(
        gameMeta,
        score,
        "Right-sizing Kubernetes CPU requests & using GKE Autopilot bin-packing eliminates wasted idle compute and prevents OOMKill evictions!",
        `Exact 6/6 Scale-Clears: ${clears} · Lives Remaining: ${lives}/3`
      );
    };

    const render = (flashIdx = -1, flashKind = "") => {
      elScore.textContent = String(score);
      elClears.textContent = String(clears);
      elCombo.textContent = String(combo);
      elLives.textContent = lives > 0 ? "❤️".repeat(lives) : "💔";
      elFeedback.textContent = feedback;

      const cur = queue[0];
      elNext.innerHTML = `
        <div class="mg-pod-chip is-current" style="border-color:${cur.color}; background:${cur.color}22;">
          <strong>🐳 ${escapeHtml(cur.name)}</strong>
          <span class="mg-pod-cpu" style="background:${cur.color};">${cur.cpu} vCPU</span>
        </div>`;
      elUpcoming.innerHTML = queue.slice(1).map((p) => `
        <span class="mg-pod-chip" style="border-color:${p.color};">
          ${escapeHtml(p.name)} <strong>${p.cpu}c</strong>
        </span>`).join("");

      elNodes.innerHTML = nodes.map((pods, idx) => {
        const used = pods.reduce((s, p) => s + p.cpu, 0);
        const rem = NODE_CAP - used;
        const willClear = used + cur.cpu === NODE_CAP;
        const willOom = used + cur.cpu > NODE_CAP;
        const cls = flashIdx === idx ? `is-${flashKind}` : "";
        return `
          <button class="mg-gke-node ${cls} ${willClear ? "is-exact-hint" : willOom ? "is-oom-hint" : ""}" data-node="${idx}" type="button">
            <div class="mg-gke-node-head">
              <span>Node ${idx + 1} <kbd>${idx + 1}</kbd></span>
              <strong>${used} / ${NODE_CAP} vCPU</strong>
            </div>
            <div class="mg-gke-slots">
              ${pods.map((p) => `<div class="mg-gke-pod-block" style="flex:${p.cpu}; background:${p.color};">${escapeHtml(p.name)} (${p.cpu}c)</div>`).join("")}
              ${rem > 0 ? `<div class="mg-gke-empty-slot" style="flex:${rem};">${rem} free</div>` : ""}
            </div>
            <div class="mg-gke-node-foot">
              ${willClear ? "⚡ Exact 6/6 Clear!" : willOom ? "⚠️ Would OOMKill!" : `Click or press [${idx + 1}]`}
            </div>
          </button>`;
      }).join("");

      elNodes.querySelectorAll("[data-node]").forEach((btn) => {
        btn.addEventListener("click", () => placeOnNode(Number(btn.dataset.node)));
      });
    };

    const placeOnNode = (idx) => {
      if (ended || idx < 0 || idx >= nodes.length) return;
      const pod = queue.shift();
      queue.push(makePod());
      const usedBefore = nodes[idx].reduce((s, p) => s + p.cpu, 0);
      const total = usedBefore + pod.cpu;

      if (total === NODE_CAP) {
        nodes[idx] = [];
        clears++;
        const pts = 150 * combo;
        score += pts;
        combo = Math.min(5, combo + 1);
        feedback = `⚡ AUTOPILOT SCALE-CLEAR on Node ${idx + 1}! +${pts} pts (Combo x${combo})`;
        playSfx("score", { streak: combo });
        render(idx, "clear");
      } else if (total > NODE_CAP) {
        nodes[idx] = [];
        lives = Math.max(0, lives - 1);
        combo = 1;
        feedback = `💥 OOMKill on Node ${idx + 1} (${total}/${NODE_CAP} vCPU)! Node evicted (-1 ❤️).`;
        playSfx("error");
        render(idx, "oom");
        if (lives <= 0) {
          setTimeout(finish, 450);
          return;
        }
      } else {
        nodes[idx].push(pod);
        score += 20 * pod.cpu;
        feedback = `Scheduled ${pod.name} (${pod.cpu} vCPU) on Node ${idx + 1} (${total}/${NODE_CAP} vCPU).`;
        playSfx("pod", { load: total });
        render();
      }
    };

    const onKeyDown = (e) => {
      if (e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        placeOnNode(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const timerId = setInterval(() => {
      if (ended) return;
      timeLeft = Math.max(0, timeLeft - 1);
      elTime.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) finish();
    }, 1000);

    render();
    activeCleanup = () => {
      ended = true;
      clearInterval(timerId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  // =========================================================================
  // GAME 3: 🔒 IAM Least-Privilege Inspector (45s Triage)
  // =========================================================================
  function startIamInspector(container, gameMeta) {
    let deck = shuffleCopy(IAM_CARDS);
    let cardIdx = 0;
    let score = 0;
    let streak = 0;
    let incidents = 0;
    let correctCount = 0;
    let timeLeft = 45;
    let ended = false;

    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-iam-time">45s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-iam-score">0</strong></span>
        <span class="mg-pill">🔥 Streak: <strong id="mg-iam-streak">0</strong></span>
        <span class="mg-pill">🚨 Incidents: <strong id="mg-iam-inc">0 / 3</strong></span>
      </div>
      <div id="mg-iam-card" class="mg-iam-card"></div>
      <div class="mg-iam-actions">
        <button class="btn mg-iam-btn is-approve" data-act="approve" type="button">✅ Approve <kbd>A</kbd></button>
        <button class="btn mg-iam-btn is-downgrade" data-act="downgrade" type="button">🔽 Least-Privilege <kbd>L</kbd></button>
        <button class="btn mg-iam-btn is-deny" data-act="deny" type="button">🚫 Deny <kbd>D</kbd></button>
      </div>
      <div id="mg-iam-feedback" class="mg-feedback-banner">Inspect each GCP IAM binding request carefully!</div>
    `;

    const elTime = container.querySelector("#mg-iam-time");
    const elScore = container.querySelector("#mg-iam-score");
    const elStreak = container.querySelector("#mg-iam-streak");
    const elInc = container.querySelector("#mg-iam-inc");
    const elCard = container.querySelector("#mg-iam-card");
    const elFeedback = container.querySelector("#mg-iam-feedback");

    const currentCard = () => {
      if (cardIdx >= deck.length) {
        deck = shuffleCopy(IAM_CARDS);
        cardIdx = 0;
      }
      return deck[cardIdx];
    };

    const renderCard = () => {
      const c = currentCard();
      elScore.textContent = String(score);
      elStreak.textContent = String(streak);
      elInc.textContent = `${incidents} / 3`;
      elCard.innerHTML = `
        <div class="mg-iam-stamp-top">GCP IAM ACCESS REQUEST #${cardIdx + 1}</div>
        <div class="mg-iam-field"><span>PRINCIPAL</span><code>${escapeHtml(c.principal)}</code></div>
        <div class="mg-iam-field"><span>STATED TASK</span><strong>${escapeHtml(c.task)}</strong></div>
        <div class="mg-iam-field"><span>REQUESTED ROLE</span><code class="mg-iam-role">${escapeHtml(c.requested)}</code></div>
      `;
    };

    const finish = () => {
      if (ended) return;
      ended = true;
      recordFinish(
        gameMeta,
        score,
        "Always grant predefined least-privilege roles (never basic roles/owner or roles/editor) and strictly block allUsers / allAuthenticatedUsers from sensitive resources!",
        `Correct Audits: ${correctCount} · Security Incidents: ${incidents}/3`
      );
    };

    const decide = (act) => {
      if (ended) return;
      const c = currentCard();
      if (act === c.answer) {
        streak++;
        correctCount++;
        const pts = 70 + Math.min(5, streak) * 15;
        score += pts;
        playSfx("score", { streak });
        elFeedback.className = "mg-feedback-banner is-ok";
        elFeedback.textContent = `✅ Spot on (+${pts})! ${c.betterRole ? `Downgraded → ${c.betterRole}. ` : ""}${c.reason}`;
      } else {
        streak = 0;
        incidents++;
        playSfx("error");
        elFeedback.className = "mg-feedback-banner is-err";
        const expected = c.answer === "approve" ? "APPROVE" : c.answer === "downgrade" ? `LEAST-PRIVILEGE (${c.betterRole})` : "DENY";
        elFeedback.textContent = `❌ Security Incident! Should be ${expected}: ${c.reason}`;
        if (incidents >= 3) {
          elInc.textContent = "3 / 3";
          setTimeout(finish, 650);
          return;
        }
      }
      cardIdx++;
      renderCard();
    };

    container.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("click", () => decide(btn.dataset.act));
    });

    const onKeyDown = (e) => {
      const k = (e.key || "").toLowerCase();
      if (k === "a") { e.preventDefault(); decide("approve"); }
      else if (k === "l") { e.preventDefault(); decide("downgrade"); }
      else if (k === "d") { e.preventDefault(); decide("deny"); }
    };
    window.addEventListener("keydown", onKeyDown);

    const timerId = setInterval(() => {
      if (ended) return;
      timeLeft = Math.max(0, timeLeft - 1);
      elTime.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) finish();
    }, 1000);

    renderCard();
    activeCleanup = () => {
      ended = true;
      clearInterval(timerId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  // =========================================================================
  // GAME 4: 📊 BigQuery SQL Cost Optimizer (5 Timed Rounds)
  // =========================================================================
  function startBqOptimizer(container, gameMeta) {
    const rounds = shuffleCopy(BQ_ROUNDS);
    let rIdx = 0;
    let score = 0;
    let totalSavedTb = 0;
    let roundStartTs = performance.now();
    let ended = false;
    let currentOptions = [];
    let pickedIds = new Set();
    let goodPicked = 0;
    let curTb = rounds[0].startTb;

    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">📑 Round: <strong id="mg-bq-round">1 / ${rounds.length}</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-bq-score">0</strong></span>
        <span class="mg-pill">💰 Est. Cost: <strong id="mg-bq-cost">$62.50</strong></span>
      </div>
      <div class="mg-bq-meter-wrap">
        <div class="mg-bq-meter-head">
          <span id="mg-bq-title"></span>
          <strong id="mg-bq-bytes">10.00 TB scanned</strong>
        </div>
        <div class="mg-bq-bar"><div id="mg-bq-bar-fill" class="mg-bq-bar-fill"></div></div>
      </div>
      <pre id="mg-bq-sql" class="mg-bq-sql"></pre>
      <div id="mg-bq-feedback" class="mg-feedback-banner">Pick the 3 real BigQuery optimizations (avoid cost traps)!</div>
      <div id="mg-bq-options" class="mg-bq-options"></div>
    `;

    const elRound = container.querySelector("#mg-bq-round");
    const elScore = container.querySelector("#mg-bq-score");
    const elCost = container.querySelector("#mg-bq-cost");
    const elTitle = container.querySelector("#mg-bq-title");
    const elBytes = container.querySelector("#mg-bq-bytes");
    const elFill = container.querySelector("#mg-bq-bar-fill");
    const elSql = container.querySelector("#mg-bq-sql");
    const elFeedback = container.querySelector("#mg-bq-feedback");
    const elOptions = container.querySelector("#mg-bq-options");

    const loadRound = () => {
      const rd = rounds[rIdx];
      currentOptions = shuffleCopy(rd.options);
      pickedIds = new Set();
      goodPicked = 0;
      curTb = rd.startTb;
      roundStartTs = performance.now();
      elRound.textContent = `${rIdx + 1} / ${rounds.length}`;
      elTitle.textContent = `📊 ${rd.title} (Pick 3 fixes)`;
      elSql.textContent = rd.sql;
      elFeedback.className = "mg-feedback-banner";
      elFeedback.textContent = `Slash ${rd.startTb.toFixed(1)} TB down to ~${rd.endMb} MB! Select 3 optimizations:`;
      renderState();
    };

    const renderState = () => {
      const rd = rounds[rIdx];
      const pct = Math.max(4, Math.min(100, (curTb / rd.startTb) * 100));
      const estUsd = curTb * 6.25;
      elScore.textContent = String(score);
      elBytes.textContent = `${formatBytesScanned(curTb)} scanned`;
      elCost.textContent = estUsd >= 0.01 ? `$${estUsd.toFixed(2)}` : `<$0.01`;
      elFill.style.width = `${pct}%`;
      elFill.style.background = pct <= 18 ? "#22c55e" : pct <= 55 ? "#f59e0b" : "#ef4444";

      elOptions.innerHTML = currentOptions.map((opt) => {
        const picked = pickedIds.has(opt.id);
        const cls = picked ? (opt.good ? "is-picked-good" : "is-picked-bad") : "";
        return `
          <button class="mg-bq-opt ${cls}" data-opt="${escapeHtml(opt.id)}" ${picked ? "disabled" : ""} type="button">
            ${picked ? (opt.good ? "✅ " : "❌ ") : "⚡ "}${escapeHtml(opt.label)}
          </button>`;
      }).join("");

      elOptions.querySelectorAll("[data-opt]").forEach((btn) => {
        btn.addEventListener("click", () => pickOption(btn.dataset.opt));
      });
    };

    const pickOption = (optId) => {
      if (ended || pickedIds.has(optId)) return;
      const rd = rounds[rIdx];
      const opt = currentOptions.find((o) => o.id === optId);
      if (!opt) return;
      pickedIds.add(optId);

      if (opt.good) {
        goodPicked++;
        if (goodPicked >= 3) {
          curTb = rd.endMb / (1024 * 1024);
          totalSavedTb += rd.startTb;
        } else {
          curTb = Math.max(rd.endMb / (1024 * 1024), curTb * (1 - opt.drop));
        }
        const elapsedSec = (performance.now() - roundStartTs) / 1000;
        const speedBonus = goodPicked >= 3 ? Math.max(0, Math.round(60 - elapsedSec * 2)) : 0;
        score += 75 + speedBonus;
        playSfx("score", { streak: goodPicked });
        elFeedback.className = "mg-feedback-banner is-ok";
        elFeedback.textContent = `✅ ${opt.note}${goodPicked >= 3 ? ` Round optimized (+${speedBonus} speed bonus)!` : ""}`;
        renderState();
        if (goodPicked >= 3) {
          setTimeout(() => {
            if (ended) return;
            rIdx++;
            if (rIdx >= rounds.length) {
              ended = true;
              recordFinish(
                gameMeta,
                score,
                "In BigQuery, partition pruning, clustering, and selecting only needed columns (never SELECT * + LIMIT) routinely slash query costs by 99%!",
                `Total Data Scan Eliminated: ${totalSavedTb.toFixed(1)} TB across 5 queries!`
              );
            } else {
              loadRound();
            }
          }, 850);
        }
      } else {
        score = Math.max(0, score - 40);
        curTb = Math.min(rd.startTb, curTb * 1.25);
        playSfx("error");
        elFeedback.className = "mg-feedback-banner is-err";
        elFeedback.textContent = `❌ ${opt.note} (-40 pts)`;
        renderState();
      }
    };

    loadRound();
    activeCleanup = () => {
      ended = true;
    };
  }

  // =========================================================================
  // GAME 5: 🏀 9/F Rooftop Basketball Free-Throw Shootout (45s Canvas Physics)
  // =========================================================================
  function startRooftopHoops(container, gameMeta) {
    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-hoops-time">45s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-hoops-score">0</strong></span>
        <span class="mg-pill">🔥 Streak: <strong id="mg-hoops-streak">0 (x1)</strong></span>
        <span class="mg-pill">🏀 Makes: <strong id="mg-hoops-makes">0 / 0</strong></span>
      </div>
      <div class="mg-canvas-wrap">
        <canvas id="mg-hoops-canvas" width="640" height="360" aria-label="9/F Rooftop Hoops Shootout"></canvas>
      </div>
      <div class="mg-hoops-controls">
        <button id="mg-hoops-shoot" class="btn btn-primary" type="button">🏀 SHOOT! (Space / Click Court)</button>
      </div>
    `;

    const canvas = container.querySelector("#mg-hoops-canvas");
    const ctx = canvas.getContext("2d");
    const elTime = container.querySelector("#mg-hoops-time");
    const elScore = container.querySelector("#mg-hoops-score");
    const elStreak = container.querySelector("#mg-hoops-streak");
    const elMakes = container.querySelector("#mg-hoops-makes");
    const btnShoot = container.querySelector("#mg-hoops-shoot");

    const RIM_X = 500;
    const RIM_Y = 142;
    const START_X = 128;
    const START_Y = 264;

    let timeLeft = 45;
    let score = 0;
    let streak = 0;
    let makes = 0;
    let attempts = 0;
    let meterPos = 0.5;
    let meterDir = 1;
    let ball = null;
    let netSwing = 0;
    let callout = { text: "9/F LW998 Rooftop Court! Hit GREEN for SWISH!", color: "#fde047", ttl: 2.0 };
    let lastTs = performance.now();
    let rafId = null;
    let ended = false;

    const getMultiplier = () => (streak >= 5 ? 3 : streak >= 2 ? 2 : 1);

    const shoot = () => {
      if (ended || ball) return;
      attempts++;
      const err = meterPos - 0.5; // 0 = dead center sweet spot
      const absErr = Math.abs(err);
      const sweetHalf = Math.max(0.065, 0.115 - Math.min(4, streak) * 0.01);
      const makeHalf = sweetHalf + 0.085;

      let outcome = "miss";
      if (absErr <= sweetHalf) outcome = "swish";
      else if (absErr <= makeHalf) outcome = "bank";

      const targetX = outcome === "swish" ? RIM_X : outcome === "bank" ? RIM_X + 12 : RIM_X + (err < 0 ? -42 : 44);
      const targetY = outcome === "miss" ? RIM_Y + 8 : RIM_Y - 2;
      const flightTime = 0.72;
      const g = 980;
      const vx = (targetX - START_X) / flightTime;
      const vy = (targetY - START_Y - 0.5 * g * flightTime * flightTime) / flightTime;

      ball = {
        x: START_X,
        y: START_Y,
        vx,
        vy,
        t: 0,
        flightTime,
        outcome,
        scored: false,
        rot: 0,
      };
      playSfx("toss");
    };

    const onKeyDown = (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        shoot();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    btnShoot.addEventListener("click", shoot);
    canvas.addEventListener("pointerdown", shoot);

    const finish = () => {
      if (ended) return;
      ended = true;
      const pct = attempts > 0 ? Math.round((makes / attempts) * 100) : 0;
      recordFinish(
        gameMeta,
        score,
        "Short active breaks on the 9/F LW998 Rooftop Court reset focus before tackling tough Cloud Run & Kubernetes debugging labs!",
        `Shots Made: ${makes}/${attempts} (${pct}%)`
      );
    };

    const loop = (now) => {
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      timeLeft = Math.max(0, timeLeft - dt);
      elTime.textContent = `${Math.ceil(timeLeft)}s`;

      // Oscillate timing bar when ready to shoot
      if (!ball) {
        const barSpeed = 1.25 + Math.min(5, streak) * 0.16;
        meterPos += meterDir * barSpeed * dt;
        if (meterPos >= 1) { meterPos = 1; meterDir = -1; }
        else if (meterPos <= 0) { meterPos = 0; meterDir = 1; }
      } else {
        ball.t += dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.vy += 980 * dt;
        ball.rot += 9 * dt;

        if (!ball.scored && ball.t >= ball.flightTime) {
          ball.scored = true;
          if (ball.outcome === "swish" || ball.outcome === "bank") {
            makes++;
            streak++;
            const mult = getMultiplier();
            const pts = (ball.outcome === "swish" ? 100 : 65) * mult;
            score += pts;
            netSwing = 1.0;
            ball.vx *= 0.15;
            ball.vy = 130;
            playSfx("basket", { bank: ball.outcome === "bank" });
            callout = {
              text: `${ball.outcome === "swish" ? "🔥 SWISH!" : "🏀 BANK IN!"} +${pts}${mult > 1 ? ` (ON FIRE x${mult}!)` : ""}`,
              color: ball.outcome === "swish" ? "#facc15" : "#4ade80",
              ttl: 1.15,
            };
          } else {
            streak = 0;
            ball.vx = -ball.vx * 0.45;
            ball.vy = -180;
            playSfx("rim");
            callout = { text: "CLANK! Watch the green sweet-spot!", color: "#f87171", ttl: 1.0 };
          }
          elScore.textContent = String(score);
          elStreak.textContent = `${streak} (x${getMultiplier()})`;
          elMakes.textContent = `${makes} / ${attempts}`;
        }
        if (ball.y > canvas.height + 24 || ball.t > 1.35) {
          ball = null;
        }
      }

      if (netSwing > 0) netSwing = Math.max(0, netSwing - dt * 2.4);
      if (callout.ttl > 0) callout.ttl -= dt;

      // Draw 9/F Sunset Rooftop Sky & Tseung Kwan O Skyline
      const sky = ctx.createLinearGradient(0, 0, 0, 265);
      sky.addColorStop(0, "#1e1b4b");
      sky.addColorStop(0.55, "#7c2d12");
      sky.addColorStop(1, "#f59e0b");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, canvas.width, 265);

      // Distant skyline silhouettes
      ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
      const bldgs = [[30, 80, 42], [85, 115, 36], [140, 72, 50], [210, 128, 38], [270, 92, 46], [340, 110, 44], [405, 85, 52]];
      for (const [bx, bh, bw] of bldgs) {
        ctx.fillRect(bx, 265 - bh, bw, bh);
      }

      // 9/F Rooftop Court Floor
      ctx.fillStyle = "#0f766e";
      ctx.fillRect(0, 265, canvas.width, 95);
      ctx.fillStyle = "#115e59";
      ctx.fillRect(0, 265, canvas.width, 6);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, 295);
      ctx.lineTo(590, 295);
      ctx.stroke();

      // Hoop Pole, Backboard, Rim & Animated Swish Net
      ctx.fillStyle = "#334155";
      ctx.fillRect(548, 96, 12, 174);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(536, 86, 10, 76);
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2;
      ctx.strokeRect(536, 118, 10, 26);

      // Net strings
      const sway = prefersReducedMotion() ? 0 : Math.sin(netSwing * Math.PI * 3) * netSwing * 10;
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.6;
      for (let i = 0; i <= 4; i++) {
        const rx = RIM_X - 20 + i * 10;
        ctx.beginPath();
        ctx.moveTo(rx, RIM_Y);
        ctx.lineTo(RIM_X - 12 + i * 6 + sway, RIM_Y + 34);
        ctx.stroke();
      }
      // Orange Rim
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(RIM_X - 22, RIM_Y);
      ctx.lineTo(RIM_X + 24, RIM_Y);
      ctx.stroke();

      // Shooter silhouette at free-throw line
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(START_X - 14, 232, 18, 38);
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(START_X - 5, 222, 10, 0, Math.PI * 2);
      ctx.fill();

      // Basketball (ready in hand or flying!)
      const bx = ball ? ball.x : START_X;
      const by = ball ? ball.y : START_Y - 12;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(ball ? ball.rot : 0);
      ctx.fillStyle = "#ea580c";
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-11, 0); ctx.lineTo(11, 0);
      ctx.moveTo(0, -11); ctx.lineTo(0, 11);
      ctx.stroke();
      ctx.restore();

      // Shot Timing Bar along bottom of court
      const barX = 120;
      const barY = 316;
      const barW = 400;
      const barH = 22;
      const sweetHalf = Math.max(0.065, 0.115 - Math.min(4, streak) * 0.01);
      const makeHalf = sweetHalf + 0.085;

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 8);
      ctx.fill();
      // Amber make zone
      ctx.fillStyle = "rgba(245, 158, 11, 0.45)";
      ctx.fillRect(barX + (0.5 - makeHalf) * barW, barY + 2, makeHalf * 2 * barW, barH - 4);
      // Green swish sweet spot
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(barX + (0.5 - sweetHalf) * barW, barY + 2, sweetHalf * 2 * barW, barH - 4);
      // Moving indicator needle
      const nx = barX + meterPos * barW;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(nx - 3, barY - 4, 6, barH + 8);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(barX, barY, barW, barH);

      // Callout
      if (callout.ttl > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
        ctx.beginPath();
        ctx.roundRect(canvas.width / 2 - 175, 18, 350, 28, 7);
        ctx.fill();
        ctx.fillStyle = callout.color;
        ctx.font = "bold 13px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(callout.text, canvas.width / 2, 36);
        ctx.restore();
      }

      if (timeLeft <= 0 && !ball) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    activeCleanup = () => {
      ended = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      btnShoot.removeEventListener("click", shoot);
      canvas.removeEventListener("pointerdown", shoot);
    };
  }

  // =========================================================================
  // GAME 6: 🌐 Cloud Load Balancer Router (45s Real-Time Global Traffic Router)
  // =========================================================================
  function startLbRouter(container, gameMeta) {
    const REGIONS = [
      { id: "asia-east2", label: "asia-east2", city: "Hong Kong", flag: "🇭🇰" },
      { id: "us-central1", label: "us-central1", city: "Iowa, US", flag: "🇺🇸" },
      { id: "europe-west1", label: "europe-west1", city: "Belgium, EU", flag: "🇪🇺" },
    ];
    const ORIGINS = [
      { code: "HK", flag: "🇭🇰", city: "Hong Kong User", latencies: [12, 165, 195] },
      { code: "US", flag: "🇺🇸", city: "US West User", latencies: [160, 22, 128] },
      { code: "EU", flag: "🇪🇺", city: "London / EU User", latencies: [190, 118, 16] },
    ];
    const PATHS = ["GET /api/campus-map", "POST /v1/cloudmon/catch", "GET /api/dex", "POST /v1/gemma/chat", "GET /healthz"];

    const regionUnhealthyUntil = [0, 0, 0];
    let timeLeft = 45;
    let score = 0;
    let combo = 1;
    let slaHearts = 3;
    let routedCount = 0;
    let perfectCount = 0;
    let ended = false;
    let feedback = "Route each global request to the NEAREST HEALTHY (green) Cloud Run backend!";
    let feedbackCls = "";
    let reqDeadline = 0;
    let reqDuration = 4500;
    let currentReq = null;

    const nextRequest = () => {
      const orig = ORIGINS[Math.floor(Math.random() * ORIGINS.length)];
      const path = PATHS[Math.floor(Math.random() * PATHS.length)];
      reqDuration = Math.max(2500, 4400 - (45 - timeLeft) * 38);
      reqDeadline = performance.now() + reqDuration;
      currentReq = { orig, path };
    };

    const isHealthy = (idx, now = performance.now()) => now >= regionUnhealthyUntil[idx];

    const triggerRandomOutage = () => {
      const now = performance.now();
      const healthyIndices = [0, 1, 2].filter((i) => isHealthy(i, now));
      // Guarantee at least 1 region is always healthy!
      if (healthyIndices.length <= 1) return;
      const pick = healthyIndices[Math.floor(Math.random() * healthyIndices.length)];
      regionUnhealthyUntil[pick] = now + 3800 + Math.floor(Math.random() * 2400);
    };

    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-lb-time">45s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-lb-score">0</strong></span>
        <span class="mg-pill">⚡ Combo: <strong id="mg-lb-combo">x1</strong></span>
        <span class="mg-pill">❤️ SLA: <strong id="mg-lb-sla">❤️❤️❤️</strong></span>
      </div>
      <div id="mg-lb-req" class="mg-lb-req-card"></div>
      <div id="mg-lb-feedback" class="mg-feedback-banner">${escapeHtml(feedback)}</div>
      <div id="mg-lb-regions" class="mg-lb-regions"></div>
    `;

    const elTime = container.querySelector("#mg-lb-time");
    const elScore = container.querySelector("#mg-lb-score");
    const elCombo = container.querySelector("#mg-lb-combo");
    const elSla = container.querySelector("#mg-lb-sla");
    const elReq = container.querySelector("#mg-lb-req");
    const elFeedback = container.querySelector("#mg-lb-feedback");
    const elRegions = container.querySelector("#mg-lb-regions");

    const finish = () => {
      if (ended) return;
      ended = true;
      recordFinish(
        gameMeta,
        score,
        "Google Cloud External Application Load Balancers use Anycast IP + live health checks to automatically route users to the lowest-latency healthy region and fail over around 503 outages!",
        `Requests Routed: ${routedCount} · Low-Latency Perfects: ${perfectCount} · SLA Left: ${slaHearts}/3`
      );
    };

    const renderUi = () => {
      if (ended || !currentReq) return;
      const now = performance.now();
      const pct = Math.max(0, Math.min(100, ((reqDeadline - now) / reqDuration) * 100));
      elScore.textContent = String(score);
      elCombo.textContent = `x${combo}`;
      elSla.textContent = slaHearts > 0 ? "❤️".repeat(slaHearts) : "💔";
      elFeedback.className = `mg-feedback-banner ${feedbackCls}`;
      elFeedback.textContent = feedback;

      elReq.innerHTML = `
        <div class="mg-lb-req-top">
          <span class="mg-lb-origin">${currentReq.orig.flag} ${escapeHtml(currentReq.orig.city)}</span>
          <code class="mg-lb-path">${escapeHtml(currentReq.path)}</code>
        </div>
        <div class="mg-bq-bar"><div class="mg-bq-bar-fill" style="width:${pct.toFixed(1)}%; background:${pct > 45 ? "#38bdf8" : pct > 22 ? "#f59e0b" : "#ef4444"};"></div></div>
      `;

      elRegions.innerHTML = REGIONS.map((reg, idx) => {
        const ok = isHealthy(idx, now);
        const lat = currentReq.orig.latencies[idx];
        const remOutage = ok ? 0 : Math.ceil((regionUnhealthyUntil[idx] - now) / 1000);
        return `
          <button class="mg-lb-region-btn ${ok ? "is-healthy" : "is-unhealthy"}" data-reg="${idx}" type="button">
            <div class="mg-lb-reg-head">
              <span>${reg.flag} ${escapeHtml(reg.label)}</span>
              <kbd>${idx + 1}</kbd>
            </div>
            <div class="mg-lb-reg-city">${escapeHtml(reg.city)}</div>
            <div class="mg-lb-reg-status">
              ${ok ? `✅ 200 OK · <strong>${lat}ms</strong>` : `🔥 503 OVERLOAD (${remOutage}s)`}
            </div>
          </button>`;
      }).join("");

      elRegions.querySelectorAll("[data-reg]").forEach((btn) => {
        btn.addEventListener("click", () => routeTo(Number(btn.dataset.reg)));
      });
    };

    const routeTo = (idx) => {
      if (ended || !currentReq || idx < 0 || idx > 2) return;
      const now = performance.now();
      if (!isHealthy(idx, now)) {
        slaHearts = Math.max(0, slaHearts - 1);
        combo = 1;
        feedback = `💥 Sent request to 503 Unhealthy ${REGIONS[idx].label}! SLA -1 ❤️`;
        feedbackCls = "is-err";
        playSfx("error");
        if (slaHearts <= 0) { finish(); return; }
        nextRequest();
        renderUi();
        return;
      }

      const healthyLats = [0, 1, 2]
        .filter((i) => isHealthy(i, now))
        .map((i) => currentReq.orig.latencies[i]);
      const bestLat = Math.min(...healthyLats);
      const chosenLat = currentReq.orig.latencies[idx];
      routedCount++;

      if (chosenLat === bestLat) {
        perfectCount++;
        const pts = 85 * combo;
        score += pts;
        combo = Math.min(5, combo + 1);
        feedback = `⚡ Low-Latency Perfect! ${REGIONS[idx].label} (${chosenLat}ms) +${pts} pts`;
        feedbackCls = "is-ok";
        playSfx("packet", { hits: combo });
      } else {
        const pts = 45;
        score += pts;
        combo = 1;
        feedback = `✅ Healthy Failover to ${REGIONS[idx].label} (${chosenLat}ms; nearest healthy was ${bestLat}ms) +${pts}`;
        feedbackCls = "";
        playSfx("click");
      }
      nextRequest();
      renderUi();
    };

    const onKeyDown = (e) => {
      if (e.key >= "1" && e.key <= "3") {
        e.preventDefault();
        routeTo(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    nextRequest();
    triggerRandomOutage();
    renderUi();

    let outageTick = 0;
    const tickId = setInterval(() => {
      if (ended) return;
      const now = performance.now();
      if (now >= reqDeadline) {
        slaHearts = Math.max(0, slaHearts - 1);
        combo = 1;
        feedback = "⏱️ Request timed out (504 Gateway Timeout)! SLA -1 ❤️";
        feedbackCls = "is-err";
        playSfx("error");
        if (slaHearts <= 0) { finish(); return; }
        nextRequest();
      }
      outageTick++;
      if (outageTick % 12 === 0) triggerRandomOutage();
      renderUi();
    }, 150);

    const secId = setInterval(() => {
      if (ended) return;
      timeLeft = Math.max(0, timeLeft - 1);
      elTime.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) finish();
    }, 1000);

    activeCleanup = () => {
      ended = true;
      clearInterval(tickId);
      clearInterval(secId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  // =========================================================================
  // GAME 7: 🔑 Secret & KMS Vault Guardian (45s Rapid Code-Scan Triage)
  // =========================================================================
  function startKmsVault(container, gameMeta) {
    const SNIPPETS = [
      {
        file: "deploy/app.env.yaml",
        lines: [
          "env_variables:",
          "  GCP_PROJECT: hkdi-cloud-prod",
          "  GEMINI_API_KEY: \"AIzaSyD9-HKDI-LiveLeak99x\"",
          "  LOG_LEVEL: info",
          "  REGION: asia-east2",
        ],
        badLine: 2,
        reason: "Hardcoded AIzaSy API key in YAML! Store in Secret Manager & mount as secret env.",
      },
      {
        file: "infra/cloudsql.tf",
        lines: [
          "resource \"google_sql_user\" \"app\" {",
          "  name     = \"rpg_backend\"",
          "  instance = google_sql_database_instance.main.name",
          "  password = \"prod123\"",
          "}",
        ],
        badLine: 3,
        reason: "Plaintext db_password = \"prod123\" in Terraform! Use Secret Manager / IAM DB auth.",
      },
      {
        file: "infra/kms_key.tf",
        lines: [
          "resource \"google_kms_crypto_key\" \"vault\" {",
          "  name            = \"student-records-cmek\"",
          "  key_ring        = google_kms_key_ring.ring.id",
          "  rotation_period = \"0s\"",
          "}",
        ],
        badLine: 3,
        reason: "rotation_period = \"0s\" disables automatic Cloud KMS key rotation! Use 7776000s (90d).",
      },
      {
        file: "scripts/auth_sa.py",
        lines: [
          "import os",
          "PRIVATE_KEY = \"-----BEGIN RSA PRIVATE KEY-----\\nMIIEpAIBAAK...\"",
          "PROJECT_ID = os.environ.get(\"GCP_PROJECT\")",
          "def init_client():",
          "    return build_client(PROJECT_ID)",
        ],
        badLine: 1,
        reason: "Hardcoded service account private key! Use Workload Identity Federation / ADC.",
      },
      {
        file: "cloudbuild.yaml",
        lines: [
          "steps:",
          "  - name: gcr.io/cloud-builders/docker",
          "    env:",
          "      - \"GITHUB_TOKEN=ghp_hkdiLiveToken429900\"",
          "    args: ['build', '-t', '$_IMAGE', '.']",
        ],
        badLine: 3,
        reason: "Hardcoded GitHub PAT in cloudbuild.yaml! Use availableSecrets with Secret Manager.",
      },
      {
        file: "infra/kms_iam.tf",
        lines: [
          "resource \"google_kms_crypto_key_iam_member\" \"enc\" {",
          "  crypto_key_id = google_kms_crypto_key.vault.id",
          "  role          = \"roles/cloudkms.cryptoKeyEncrypterDecrypter\"",
          "  member        = \"allUsers\"",
          "}",
        ],
        badLine: 3,
        reason: "allUsers granted Cloud KMS decrypt access! Restrict strictly to the app service account.",
      },
      {
        file: "backend/secrets.py",
        lines: [
          "from google.cloud import secretmanager",
          "def get_secret(name):",
          "    client = secretmanager.SecretManagerServiceClient()",
          "    return client.access_secret_version(name=name).payload.data",
          "# Zero hardcoded keys — fetched via ADC",
        ],
        badLine: -1,
        reason: "Clean! Uses Secret Manager client with Application Default Credentials (no static keys).",
      },
      {
        file: "infra/kms_good.tf",
        lines: [
          "resource \"google_kms_crypto_key\" \"vault\" {",
          "  name            = \"exam-cmek\"",
          "  key_ring        = google_kms_key_ring.ring.id",
          "  rotation_period = \"7776000s\" # 90 days",
          "}",
        ],
        badLine: -1,
        reason: "Clean! Proper 90-day automatic Cloud KMS CMEK key rotation configured.",
      },
      {
        file: "cloudrun/service.yaml",
        lines: [
          "env:",
          "  - name: API_TOKEN",
          "    valueFrom:",
          "      secretKeyRef:",
          "        name: prod-api-token",
        ],
        badLine: -1,
        reason: "Clean! Cloud Run mounts the secret securely via Secret Manager secretKeyRef.",
      },
      {
        file: "github/workflows/deploy.yml",
        lines: [
          "- uses: google-github-actions/auth@v2",
          "  with:",
          "    workload_identity_provider: ${{ vars.WIF_PROVIDER }}",
          "    service_account: ${{ vars.DEPLOY_SA }}",
          "# Keyless OIDC auth — zero JSON key files!",
        ],
        badLine: -1,
        reason: "Clean! Keyless Workload Identity Federation (OIDC) eliminates exported JSON keys.",
      },
    ];

    let deck = shuffleCopy(SNIPPETS);
    let idx = 0;
    let timeLeft = 45;
    let score = 0;
    let streak = 0;
    let incidents = 0;
    let audited = 0;
    let ended = false;

    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-kms-time">45s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-kms-score">0</strong></span>
        <span class="mg-pill">🔥 Streak: <strong id="mg-kms-streak">0</strong></span>
        <span class="mg-pill">🚨 Breaches: <strong id="mg-kms-inc">0 / 3</strong></span>
      </div>
      <div id="mg-kms-code" class="mg-kms-code-card"></div>
      <div class="mg-iam-actions" style="grid-template-columns: repeat(2, 1fr);">
        <button class="btn mg-iam-btn is-approve" id="mg-kms-safe" type="button">✅ Safe / Approved <kbd>S</kbd></button>
        <button class="btn mg-iam-btn is-deny" id="mg-kms-revoke" type="button">🔐 Revoke &amp; Migrate to Secret Manager <kbd>R</kbd></button>
      </div>
      <div id="mg-kms-feedback" class="mg-feedback-banner">Click the exact leaked line for a Pinpoint Bonus, or press S (Safe) / R (Revoke)!</div>
    `;

    const elTime = container.querySelector("#mg-kms-time");
    const elScore = container.querySelector("#mg-kms-score");
    const elStreak = container.querySelector("#mg-kms-streak");
    const elInc = container.querySelector("#mg-kms-inc");
    const elCode = container.querySelector("#mg-kms-code");
    const elFeedback = container.querySelector("#mg-kms-feedback");

    const cur = () => {
      if (idx >= deck.length) {
        deck = shuffleCopy(SNIPPETS);
        idx = 0;
      }
      return deck[idx];
    };

    const finish = () => {
      if (ended) return;
      ended = true;
      recordFinish(
        gameMeta,
        score,
        "Never commit API keys, DB passwords, or RSA private keys to repos! Always use Secret Manager, keyless Workload Identity Federation, and 90-day Cloud KMS key rotation.",
        `Configs Audited: ${audited} · Breaches: ${incidents}/3`
      );
    };

    const renderCard = () => {
      const sn = cur();
      elScore.textContent = String(score);
      elStreak.textContent = String(streak);
      elInc.textContent = `${incidents} / 3`;
      elCode.innerHTML = `
        <div class="mg-kms-file-head">📄 ${escapeHtml(sn.file)} <span>(Click any leaked line or use buttons below)</span></div>
        <div class="mg-kms-lines">
          ${sn.lines.map((ln, li) => `
            <button class="mg-kms-line" data-line="${li}" type="button">
              <span class="mg-kms-ln">${li + 1}</span>
              <code>${escapeHtml(ln)}</code>
            </button>`).join("")}
        </div>
      `;
      elCode.querySelectorAll("[data-line]").forEach((btn) => {
        btn.addEventListener("click", () => decide("line", Number(btn.dataset.line)));
      });
    };

    const decide = (mode, lineIdx = -1) => {
      if (ended) return;
      const sn = cur();
      const isLeaked = sn.badLine >= 0;
      let ok = false;
      let bonus = 0;

      if (mode === "safe" && !isLeaked) {
        ok = true;
        bonus = 75;
      } else if (mode === "revoke" && isLeaked) {
        ok = true;
        bonus = 75;
      } else if (mode === "line" && isLeaked && lineIdx === sn.badLine) {
        ok = true;
        bonus = 110;
      }

      if (ok) {
        audited++;
        streak++;
        const pts = bonus + Math.min(5, streak) * 15;
        score += pts;
        playSfx("score", { streak });
        elFeedback.className = "mg-feedback-banner is-ok";
        elFeedback.textContent = `✅ ${mode === "line" ? "Pinpoint Leak Caught" : isLeaked ? "Secret Revoked" : "Approved"} (+${pts})! ${sn.reason}`;
      } else {
        streak = 0;
        incidents++;
        playSfx("error");
        elFeedback.className = "mg-feedback-banner is-err";
        elFeedback.textContent = `❌ Audit Miss! ${sn.reason}`;
        if (incidents >= 3) {
          elInc.textContent = "3 / 3";
          setTimeout(finish, 650);
          return;
        }
      }
      idx++;
      renderCard();
    };

    container.querySelector("#mg-kms-safe").addEventListener("click", () => decide("safe"));
    container.querySelector("#mg-kms-revoke").addEventListener("click", () => decide("revoke"));
    const onKeyDown = (e) => {
      const k = (e.key || "").toLowerCase();
      if (k === "s") { e.preventDefault(); decide("safe"); }
      else if (k === "r") { e.preventDefault(); decide("revoke"); }
    };
    window.addEventListener("keydown", onKeyDown);

    const timerId = setInterval(() => {
      if (ended) return;
      timeLeft = Math.max(0, timeLeft - 1);
      elTime.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) finish();
    }, 1000);

    renderCard();
    activeCleanup = () => {
      ended = true;
      clearInterval(timerId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  // =========================================================================
  // GAME 8: 📨 Pub/Sub DLQ Pipeline (45s Interactive Queue Balancer)
  // =========================================================================
  function startPubsubWiring(container, gameMeta) {
    const GOOD_MSGS = [
      { id: "msg-201", payload: "{\"order_id\":\"HK-882\",\"items\":2,\"status\":\"paid\"}", kind: "Valid Order" },
      { id: "msg-204", payload: "{\"sensor\":\"LW332-temp\",\"celsius\":22.4,\"ok\":true}", kind: "IoT Telemetry" },
      { id: "msg-209", payload: "{\"trainer\":\"student01\",\"badge\":\"7F\",\"xp\":50}", kind: "Badge Event" },
      { id: "msg-215", payload: "{\"room\":\"B002\",\"drink\":\"espresso\",\"qty\":1}", kind: "Cafe Event" },
      { id: "msg-220", payload: "{\"job\":\"bq-rollup\",\"partition\":\"2026-12-31\"}", kind: "Cron Trigger" },
    ];
    const POISON_MSGS = [
      { id: "msg-666", payload: "{order_id: BROKEN_JSON,,,<<<}", kind: "Malformed JSON" },
      { id: "msg-667", payload: "{\"order_id\":null,\"price\":-99999}", kind: "Null Key / Negative" },
      { id: "msg-668", payload: "{\"ts\":\"NaN-undefined\",\"retries\":99}", kind: "Poison Loop" },
      { id: "msg-669", payload: "{\"blob\":\"[25MB OVER 10MB PUBSUB LIMIT]\"}", kind: "Oversized Payload" },
      { id: "msg-670", payload: "SELECT * FROM users; -- binary garbage", kind: "Invalid Schema" },
    ];

    const makeMsg = () => {
      const poison = Math.random() < 0.45;
      const src = poison
        ? POISON_MSGS[Math.floor(Math.random() * POISON_MSGS.length)]
        : GOOD_MSGS[Math.floor(Math.random() * GOOD_MSGS.length)];
      return { ...src, poison, uid: Math.random().toString(36).slice(2, 6) };
    };

    const queue = [makeMsg(), makeMsg(), makeMsg()];
    let backlog = 22;
    let timeLeft = 45;
    let score = 0;
    let streak = 0;
    let acked = 0;
    let dlqCount = 0;
    let ended = false;
    let feedback = "Ack valid JSON events (A) to Cloud Run; shunt malformed poison pills (D) to Dead-Letter Topic!";
    let feedbackCls = "";

    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-ps-time">45s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-ps-score">0</strong></span>
        <span class="mg-pill">🔥 Streak: <strong id="mg-ps-streak">0</strong></span>
        <span class="mg-pill">📥 Backlog: <strong id="mg-ps-back">22%</strong></span>
      </div>
      <div class="mg-bq-meter-wrap">
        <div class="mg-bq-bar"><div id="mg-ps-bar" class="mg-bq-bar-fill" style="width:22%; background:#38bdf8;"></div></div>
      </div>
      <div id="mg-ps-front" class="mg-iam-card"></div>
      <div id="mg-ps-queue" class="mg-ps-queue-strip"></div>
      <div class="mg-iam-actions" style="grid-template-columns: repeat(2, 1fr);">
        <button class="btn mg-iam-btn is-approve" id="mg-ps-ack" type="button">✅ Ack → Cloud Run Worker <kbd>A</kbd></button>
        <button class="btn mg-iam-btn is-deny" id="mg-ps-dlq" type="button">☠️ Route → Dead-Letter Topic <kbd>D</kbd></button>
      </div>
      <div id="mg-ps-feedback" class="mg-feedback-banner">${escapeHtml(feedback)}</div>
    `;

    const elTime = container.querySelector("#mg-ps-time");
    const elScore = container.querySelector("#mg-ps-score");
    const elStreak = container.querySelector("#mg-ps-streak");
    const elBack = container.querySelector("#mg-ps-back");
    const elBar = container.querySelector("#mg-ps-bar");
    const elFront = container.querySelector("#mg-ps-front");
    const elQueue = container.querySelector("#mg-ps-queue");
    const elFeedback = container.querySelector("#mg-ps-feedback");

    const finish = () => {
      if (ended) return;
      ended = true;
      recordFinish(
        gameMeta,
        score,
        "Configuring a Pub/Sub Dead-Letter Topic (DLQ) with max delivery attempts stops malformed poison-pill messages from crash-looping Cloud Run subscribers and blowing up your unacked backlog!",
        `Valid Acked: ${acked} · Poison Pills Shunted to DLQ: ${dlqCount}`
      );
    };

    const render = () => {
      if (queue.length === 0) queue.push(makeMsg());
      const head = queue[0];
      elScore.textContent = String(score);
      elStreak.textContent = String(streak);
      elBack.textContent = `${Math.round(backlog)}%`;
      elBar.style.width = `${Math.min(100, Math.round(backlog))}%`;
      elBar.style.background = backlog >= 75 ? "#ef4444" : backlog >= 50 ? "#f59e0b" : "#22c55e";
      elFeedback.className = `mg-feedback-banner ${feedbackCls}`;
      elFeedback.textContent = feedback;

      elFront.innerHTML = `
        <div class="mg-iam-stamp-top">PUB/SUB HEAD MESSAGE · ${escapeHtml(head.id)}-${escapeHtml(head.uid)}</div>
        <div class="mg-iam-field"><span>RAW PAYLOAD</span><code style="font-size:13.5px; color:#f8fafc;">${escapeHtml(head.payload)}</code></div>
      `;
      elQueue.innerHTML = `<span class="mg-gke-kicker">NEXT IN TOPIC:</span> ` + queue.slice(1, 5).map((m) =>
        `<span class="mg-tag-badge">${escapeHtml(m.id)}</span>`
      ).join(" ");
    };

    const routeMsg = (toDlq) => {
      if (ended || queue.length === 0) return;
      const head = queue.shift();
      if (queue.length < 3) queue.push(makeMsg());

      const correct = (toDlq && head.poison) || (!toDlq && !head.poison);
      if (correct) {
        streak++;
        if (toDlq) dlqCount++; else acked++;
        const mult = streak >= 6 ? 3 : streak >= 3 ? 2 : 1;
        const pts = 55 * mult;
        score += pts;
        backlog = Math.max(5, backlog - 8);
        if (streak > 0 && streak % 5 === 0) {
          backlog = Math.max(5, backlog - 16);
          feedback = `🚀 Auto-Scaling Burst (Streak ${streak})! Backlog drained & +${pts} pts!`;
          playSfx("spin");
        } else {
          feedback = toDlq
            ? `☠️ Poison Pill (${head.kind}) quarantined to Dead-Letter Topic! +${pts}`
            : `✅ Valid Event (${head.kind}) Acked by Cloud Run! +${pts}`;
          playSfx("packet", { hits: mult });
        }
        feedbackCls = "is-ok";
      } else {
        streak = 0;
        backlog = Math.min(100, backlog + 18);
        feedback = head.poison
          ? `💥 Poison Pill crashed Cloud Run worker! Backlog spiked +18%!`
          : `⚠️ Valid order dropped into DLQ by mistake! Backlog +18%`;
        feedbackCls = "is-err";
        playSfx("error");
        if (backlog >= 100) { render(); finish(); return; }
      }
      render();
    };

    container.querySelector("#mg-ps-ack").addEventListener("click", () => routeMsg(false));
    container.querySelector("#mg-ps-dlq").addEventListener("click", () => routeMsg(true));
    const onKeyDown = (e) => {
      const k = (e.key || "").toLowerCase();
      if (k === "a") { e.preventDefault(); routeMsg(false); }
      else if (k === "d") { e.preventDefault(); routeMsg(true); }
    };
    window.addEventListener("keydown", onKeyDown);

    const tickId = setInterval(() => {
      if (ended) return;
      const rate = 2.6 + (45 - timeLeft) * 0.06;
      backlog = Math.min(100, backlog + rate);
      if (queue.length < 5 && Math.random() < 0.5) queue.push(makeMsg());
      render();
      if (backlog >= 100) finish();
    }, 850);

    const secId = setInterval(() => {
      if (ended) return;
      timeLeft = Math.max(0, timeLeft - 1);
      elTime.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) finish();
    }, 1000);

    render();
    activeCleanup = () => {
      ended = true;
      clearInterval(tickId);
      clearInterval(secId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  // =========================================================================
  // GAME 9: 🏗️ Terraform Plan Spot-the-Bug (5-Round Timed Diff Audit)
  // =========================================================================
  function startTfPlanAudit(container, gameMeta) {
    const PLANS = [
      {
        title: "Production VPC Firewall Update",
        diff: `  # google_compute_firewall.allow_ssh will be created\n+ resource "google_compute_firewall" "allow_ssh" {\n+   allow { protocol = "tcp", ports = ["22"] }\n+   source_ranges = ["0.0.0.0/0"]\n+   target_tags   = ["prod-db"]\n  }`,
        choices: [
          { label: "source_ranges = [\"0.0.0.0/0\"] opens SSH port 22 to the entire internet!", correct: true },
          { label: "target_tags = [\"prod-db\"] is invalid HCL syntax", correct: false },
          { label: "TCP protocol cannot be used in GCP firewalls", correct: false },
          { label: "✅ Safe to terraform apply", correct: false },
        ],
        explain: "Never open SSH (22) to 0.0.0.0/0! Use Identity-Aware Proxy (IAP 35.235.240.0/20) instead.",
      },
      {
        title: "Cloud SQL Primary Database Upgrade",
        diff: `  # google_sql_database_instance.prod must be replaced\n-/+ resource "google_sql_database_instance" "prod" {\n~   region              = "asia-east2" -> "us-central1" # forces replacement\n    deletion_protection = false\n  }\nPlan: 1 to add, 0 to change, 1 to destroy.`,
        choices: [
          { label: "-/+ forces replacement will DESTROY the prod Cloud SQL database!", correct: true },
          { label: "Cloud SQL cannot run in asia-east2", correct: false },
          { label: "Terraform cannot change regions in HCL", correct: false },
          { label: "✅ Safe to terraform apply", correct: false },
        ],
        explain: "Always check for -/+ destroy-and-replace and keep deletion_protection = true on prod databases!",
      },
      {
        title: "Student Exam Archive Bucket Policy",
        diff: `  # google_storage_bucket_iam_member.public will be created\n+ resource "google_storage_bucket_iam_member" "public" {\n+   bucket = "hkdi-exam-submissions-2026"\n+   role   = "roles/storage.objectViewer"\n+   member = "allUsers"\n  }`,
        choices: [
          { label: "member = \"allUsers\" makes private student exam files public worldwide!", correct: true },
          { label: "roles/storage.objectViewer is deprecated", correct: false },
          { label: "Bucket names cannot contain numbers", correct: false },
          { label: "✅ Safe to terraform apply", correct: false },
        ],
        explain: "Enable Public Access Prevention on private GCS buckets and never bind allUsers to exam data.",
      },
      {
        title: "Cloud Storage Uniform Access Audit",
        diff: `  # google_storage_bucket.media will be created\n+ resource "google_storage_bucket" "media" {\n+   name                        = "hkiit-lab-artifacts"\n+   location                    = "ASIA-EAST2"\n+   uniform_bucket_level_access = false\n  }`,
        choices: [
          { label: "uniform_bucket_level_access = false leaves legacy fine-grained ACL drift open!", correct: true },
          { label: "ASIA-EAST2 is not a valid GCS location", correct: false },
          { label: "Buckets require at least 2 regions", correct: false },
          { label: "✅ Safe to terraform apply", correct: false },
        ],
        explain: "Google Cloud best practice is uniform_bucket_level_access = true so IAM governs every object uniformly.",
      },
      {
        title: "Cloud Run Revision Scale-Out",
        diff: `  # google_cloud_run_v2_service.api will be updated in-place\n~ resource "google_cloud_run_v2_service" "api" {\n    name     = "pocket-rpg-api"\n    location = "asia-east2"\n~   scaling { max_instance_count = 5 -> 10 }\n  }\nPlan: 0 to add, 1 to change, 0 to destroy.`,
        choices: [
          { label: "Changing max_instance_count destroys the Cloud Run service", correct: false },
          { label: "Cloud Run cannot scale above 5 instances", correct: false },
          { label: "Updating in-place causes mandatory 10-minute downtime", correct: false },
          { label: "✅ Safe to terraform apply (zero-destroy in-place scale update!)", correct: true },
        ],
        explain: "0 to destroy + clean in-place Cloud Run max_instance_count bump — 100% safe to apply!",
      },
    ];

    const rounds = shuffleCopy(PLANS);
    let rIdx = 0;
    let score = 0;
    let correctCount = 0;
    let roundStart = performance.now();
    let locked = false;
    let ended = false;
    let curChoices = [];

    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">🏗️ Plan: <strong id="mg-tf-round">1 / ${rounds.length}</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-tf-score">0</strong></span>
        <span class="mg-pill">✅ Caught: <strong id="mg-tf-ok">0</strong></span>
      </div>
      <div id="mg-tf-title" class="mg-bq-meter-head"></div>
      <pre id="mg-tf-diff" class="mg-bq-sql"></pre>
      <div id="mg-tf-feedback" class="mg-feedback-banner">Audit this terraform plan diff — press 1–4 or click your verdict!</div>
      <div id="mg-tf-choices" class="mg-bq-options" style="grid-template-columns: 1fr;"></div>
    `;

    const elRound = container.querySelector("#mg-tf-round");
    const elScore = container.querySelector("#mg-tf-score");
    const elOk = container.querySelector("#mg-tf-ok");
    const elTitle = container.querySelector("#mg-tf-title");
    const elDiff = container.querySelector("#mg-tf-diff");
    const elFeedback = container.querySelector("#mg-tf-feedback");
    const elChoices = container.querySelector("#mg-tf-choices");

    const loadRound = () => {
      const rd = rounds[rIdx];
      locked = false;
      roundStart = performance.now();
      curChoices = shuffleCopy(rd.choices);
      elRound.textContent = `${rIdx + 1} / ${rounds.length}`;
      elScore.textContent = String(score);
      elOk.textContent = String(correctCount);
      elTitle.innerHTML = `<strong>🏗️ ${escapeHtml(rd.title)}</strong><span>Pick the right audit verdict (keys 1–4)</span>`;
      elDiff.textContent = rd.diff;
      elFeedback.className = "mg-feedback-banner";
      elFeedback.textContent = "Inspect every +, ~, and -/+ line carefully before applying!";
      elChoices.innerHTML = curChoices.map((ch, ci) => `
        <button class="mg-bq-opt" data-tf="${ci}" type="button"><kbd>${ci + 1}</kbd> ${escapeHtml(ch.label)}</button>
      `).join("");
      elChoices.querySelectorAll("[data-tf]").forEach((btn) => {
        btn.addEventListener("click", () => pick(Number(btn.dataset.tf)));
      });
    };

    const pick = (ci) => {
      if (ended || locked || ci < 0 || ci >= curChoices.length) return;
      locked = true;
      const rd = rounds[rIdx];
      const ch = curChoices[ci];
      const btns = Array.from(elChoices.querySelectorAll("[data-tf]"));
      btns.forEach((b, i) => {
        b.disabled = true;
        if (curChoices[i].correct) b.classList.add("is-picked-good");
        else if (i === ci) b.classList.add("is-picked-bad");
      });

      if (ch.correct) {
        correctCount++;
        const speedBonus = Math.max(0, Math.round(70 - (performance.now() - roundStart) / 300));
        const pts = 150 + speedBonus;
        score += pts;
        playSfx("score", { streak: correctCount });
        elFeedback.className = "mg-feedback-banner is-ok";
        elFeedback.textContent = `✅ Sharp IaC Review (+${pts})! ${rd.explain}`;
      } else {
        playSfx("error");
        elFeedback.className = "mg-feedback-banner is-err";
        elFeedback.textContent = `❌ Missed! ${rd.explain}`;
      }
      elScore.textContent = String(score);
      elOk.textContent = String(correctCount);

      setTimeout(() => {
        if (ended) return;
        rIdx++;
        if (rIdx >= rounds.length) {
          ended = true;
          recordFinish(
            gameMeta,
            score,
            "Always read terraform plan diffs line by line — watching for -/+ replacements, 0.0.0.0/0 rules, and allUsers bindings prevents major production outages!",
            `Plans Audited Correctly: ${correctCount} / ${rounds.length}`
          );
        } else {
          loadRound();
        }
      }, 1150);
    };

    const onKeyDown = (e) => {
      if (e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        pick(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    loadRound();
    activeCleanup = () => {
      ended = true;
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  // =========================================================================
  // GAME 10: 🏊 D114 Pool Lap Sprint (30s Canvas Rhythm Sports Break)
  // =========================================================================
  function startSwimSprint(container, gameMeta) {
    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-swim-time">30s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-swim-score">0</strong></span>
        <span class="mg-pill">🏊 Laps: <strong id="mg-swim-laps">0</strong></span>
        <span class="mg-pill">⚡ Speed: <strong id="mg-swim-spd">0.0 m/s</strong></span>
      </div>
      <div class="mg-canvas-wrap">
        <canvas id="mg-swim-canvas" width="640" height="320" aria-label="D114 Pool Lap Sprint"></canvas>
      </div>
      <div class="mg-iam-actions" style="grid-template-columns: repeat(2, 1fr);">
        <button id="mg-swim-left" class="btn btn-primary" type="button">🏊 Left Stroke <kbd>A</kbd> / <kbd>←</kbd></button>
        <button id="mg-swim-right" class="btn btn-primary" type="button">🏊 Right Stroke <kbd>D</kbd> / <kbd>→</kbd></button>
      </div>
    `;

    const canvas = container.querySelector("#mg-swim-canvas");
    const ctx = canvas.getContext("2d");
    const elTime = container.querySelector("#mg-swim-time");
    const elScore = container.querySelector("#mg-swim-score");
    const elLaps = container.querySelector("#mg-swim-laps");
    const elSpd = container.querySelector("#mg-swim-spd");
    const btnLeft = container.querySelector("#mg-swim-left");
    const btnRight = container.querySelector("#mg-swim-right");

    let timeLeft = 30;
    let score = 0;
    let laps = 0;
    let posM = 2; // 0..50 meters across D114 pool
    let dir = 1; // +1 going right, -1 going left
    let vel = 0;
    let expectedSide = "left";
    let rhythmPhase = 0;
    let armPhase = 0;
    let ripples = [];
    let callout = { text: "Alternate A / D (or ← / →) in rhythm with the green pace ring!", color: "#fde047", ttl: 2.2 };
    let lastTs = performance.now();
    let rafId = null;
    let ended = false;

    const stroke = (side) => {
      if (ended) return;
      // Check rhythm ring sweet spot (cos near +1 means ring aligns with green circle)
      const pulse = (Math.sin(rhythmPhase) + 1) * 0.5;
      const inSweetSpot = pulse >= 0.48;
      if (side === expectedSide) {
        expectedSide = side === "left" ? "right" : "left";
        const boost = inSweetSpot ? 4.4 : 2.8;
        vel = Math.min(9.5, vel + boost);
        const pts = inSweetSpot ? 35 : 20;
        score += pts;
        armPhase += 1;
        playSfx("splash", { left: side === "left", perfect: inSweetSpot });
        if (!prefersReducedMotion()) {
          const sx = 64 + (posM / 50) * (canvas.width - 128);
          ripples.push({ x: sx, y: 162, r: 8, life: 0.65 });
        }
        if (inSweetSpot) {
          callout = { text: `⚡ Smooth ${side.toUpperCase()} Stroke! +${pts}`, color: "#4ade80", ttl: 0.55 };
        }
      } else {
        vel = Math.max(0.5, vel * 0.65);
        playSfx("error");
        callout = { text: `Alternate strokes! Next: ${expectedSide.toUpperCase()}`, color: "#fbbf24", ttl: 0.6 };
      }
      elScore.textContent = String(score);
    };

    const onKeyDown = (e) => {
      if (e.repeat) return;
      if (e.code === "KeyA" || e.code === "ArrowLeft") { e.preventDefault(); stroke("left"); }
      else if (e.code === "KeyD" || e.code === "ArrowRight") { e.preventDefault(); stroke("right"); }
    };
    const onLeftClick = () => stroke("left");
    const onRightClick = () => stroke("right");
    window.addEventListener("keydown", onKeyDown);
    btnLeft.addEventListener("click", onLeftClick);
    btnRight.addEventListener("click", onRightClick);

    const finish = () => {
      if (ended) return;
      ended = true;
      recordFinish(
        gameMeta,
        score,
        "Taking an energizing lap at HKDI's 1/F D114 Indoor Swimming Pool keeps your mind sharp for big GCP architecture builds!",
        `50m Laps Completed: ${laps} · Total Distance: ${Math.round(laps * 50 + (dir > 0 ? posM : 50 - posM))}m`
      );
    };

    const loop = (now) => {
      if (ended) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      timeLeft = Math.max(0, timeLeft - dt);
      elTime.textContent = `${Math.ceil(timeLeft)}s`;

      rhythmPhase += dt * 7.2;
      posM += dir * vel * dt;
      vel = Math.max(0, vel - 3.6 * dt);

      if (dir === 1 && posM >= 49.5) {
        posM = 49.5;
        dir = -1;
        laps++;
        score += 150;
        vel = Math.max(vel, 6.2);
        playSfx("gotcha");
        callout = { text: `🌊 FLIP-TURN BOOST! Lap ${laps} complete (+150)!`, color: "#facc15", ttl: 1.1 };
      } else if (dir === -1 && posM <= 0.5) {
        posM = 0.5;
        dir = 1;
        laps++;
        score += 150;
        vel = Math.max(vel, 6.2);
        playSfx("gotcha");
        callout = { text: `🌊 FLIP-TURN BOOST! Lap ${laps} complete (+150)!`, color: "#facc15", ttl: 1.1 };
      }

      elScore.textContent = String(score);
      elLaps.textContent = String(laps);
      elSpd.textContent = `${vel.toFixed(1)} m/s`;
      if (callout.ttl > 0) callout.ttl -= dt;
      for (const rp of ripples) { rp.r += 34 * dt; rp.life -= dt; }
      ripples = ripples.filter((rp) => rp.life > 0);

      // Draw D114 Indoor Swimming Pool
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // Pool basin
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(44, 52, canvas.width - 88, 216);
      // Water shimmer bands
      const sh = prefersReducedMotion() ? 0 : Math.sin(rhythmPhase * 0.5) * 8;
      ctx.fillStyle = "rgba(125, 211, 252, 0.22)";
      for (let x = 60; x < canvas.width - 70; x += 56) {
        ctx.fillRect(x + sh, 66, 26, 188);
      }
      // Lane ropes (red/white alternating segments)
      for (const ly of [118, 206]) {
        for (let x = 44; x < canvas.width - 44; x += 18) {
          ctx.fillStyle = Math.floor(x / 18) % 2 === 0 ? "#ef4444" : "#f8fafc";
          ctx.fillRect(x, ly, 16, 5);
        }
      }
      // Distance markers
      ctx.fillStyle = "#334155";
      ctx.font = "bold 11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("0m WALL", 44, 42);
      ctx.fillText("25m · D114 HKDI INDOOR POOL", canvas.width / 2, 42);
      ctx.fillText("50m TURN", canvas.width - 44, 42);

      // Ripples
      for (const rp of ripples) {
        ctx.save();
        ctx.strokeStyle = `rgba(224, 242, 254, ${Math.max(0, rp.life).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Swimmer sprite in center lane
      const sx = 64 + (posM / 50) * (canvas.width - 128);
      const sy = 162;
      ctx.save();
      ctx.translate(sx, sy);
      if (dir < 0) ctx.scale(-1, 1);
      // Kick splash
      ctx.fillStyle = "rgba(240, 249, 255, 0.78)";
      ctx.beginPath();
      ctx.ellipse(-22, 0, 10 + vel, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Body & swimsuit
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.roundRect(-14, -7, 26, 14, 6);
      ctx.fill();
      // Arms alternating
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      const armOffset = (armPhase % 2 === 0 ? 1 : -1) * 9;
      ctx.beginPath();
      ctx.moveTo(4, -6); ctx.lineTo(14 + armOffset * 0.4, -13);
      ctx.moveTo(4, 6); ctx.lineTo(14 - armOffset * 0.4, 13);
      ctx.stroke();
      // Swim cap
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(15, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rhythm Pace Ring HUD at bottom
      const ringX = canvas.width / 2;
      const ringY = 294;
      const pulse = (Math.sin(rhythmPhase) + 1) * 0.5;
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.roundRect(ringX - 150, ringY - 18, 300, 32, 9);
      ctx.fill();
      ctx.fillStyle = pulse >= 0.48 ? "#22c55e" : "#64748b";
      ctx.beginPath();
      ctx.arc(ringX - 115, ringY - 2, 7 + pulse * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`NEXT STROKE: ${expectedSide === "left" ? "⬅️ LEFT (A)" : "➡️ RIGHT (D)"}`, ringX + 14, ringY + 2);

      if (callout.ttl > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.beginPath();
        ctx.roundRect(canvas.width / 2 - 175, 58, 350, 26, 6);
        ctx.fill();
        ctx.fillStyle = callout.color;
        ctx.font = "bold 12px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(callout.text, canvas.width / 2, 75);
        ctx.restore();
      }

      if (timeLeft <= 0) { finish(); return; }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    activeCleanup = () => {
      ended = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      btnLeft.removeEventListener("click", onLeftClick);
      btnRight.removeEventListener("click", onRightClick);
    };
  }

  // =========================================================================
  // GAME 11: 🍜 LW007 Food+ Canteen Rush (45s Queue & Order Dash)
  // =========================================================================
  function startCanteenRush(container, gameMeta) {
    const MENU = [
      { key: 1, id: "ramen", icon: "🍜", name: "Ramen" },
      { key: 2, id: "milktea", icon: "🧋", name: "Milk Tea" },
      { key: 3, id: "curry", icon: "🍛", name: "Curry Rice" },
      { key: 4, id: "toast", icon: "🥪", name: "Toast" },
    ];
    const STUDENTS = ["Chloe (IT114115)", "Marcus (HKDI)", "Wing (HKIIT)", "Yan (Fashion)", "Kevin (LW332)", "Suki (Media)"];

    const makeOrder = () => {
      const len = Math.random() < 0.45 ? 3 : 2;
      const items = [];
      for (let i = 0; i < len; i++) {
        items.push(MENU[Math.floor(Math.random() * MENU.length)]);
      }
      return {
        student: STUDENTS[Math.floor(Math.random() * STUDENTS.length)],
        items,
        step: 0,
        patience: 100,
      };
    };

    const orders = [makeOrder(), makeOrder(), makeOrder()];
    let timeLeft = 45;
    let score = 0;
    let combo = 1;
    let served = 0;
    let hearts = 3;
    let ended = false;
    let feedback = "Serve the highlighted front student's ticket in exact order using keys 1–4!";
    let feedbackCls = "";

    container.innerHTML = `
      <div class="mg-hud-bar">
        <span class="mg-pill">⏱ <strong id="mg-food-time">45s</strong></span>
        <span class="mg-pill">⭐ Score: <strong id="mg-food-score">0</strong></span>
        <span class="mg-pill">🔥 Rush: <strong id="mg-food-combo">x1</strong></span>
        <span class="mg-pill">❤️ Rep: <strong id="mg-food-hp">❤️❤️❤️</strong></span>
      </div>
      <div id="mg-food-queue" class="mg-food-queue"></div>
      <div id="mg-food-feedback" class="mg-feedback-banner">${escapeHtml(feedback)}</div>
      <div class="mg-lane-btns">
        ${MENU.map((m) => `
          <button class="btn mg-food-btn" data-menu="${m.id}" type="button">
            <span class="mg-food-emoji">${m.icon}</span>
            <span>${escapeHtml(m.name)} <kbd>${m.key}</kbd></span>
          </button>`).join("")}
      </div>
    `;

    const elTime = container.querySelector("#mg-food-time");
    const elScore = container.querySelector("#mg-food-score");
    const elCombo = container.querySelector("#mg-food-combo");
    const elHp = container.querySelector("#mg-food-hp");
    const elQueue = container.querySelector("#mg-food-queue");
    const elFeedback = container.querySelector("#mg-food-feedback");

    const finish = () => {
      if (ended) return;
      ended = true;
      recordFinish(
        gameMeta,
        score,
        "Serving LW007 Food+ lunch rush orders in FIFO order works just like a Cloud Pub/Sub message queue — fast concurrent workers keep wait latency low!",
        `Students Served: ${served} · Reputation Left: ${hearts}/3`
      );
    };

    const render = () => {
      elScore.textContent = String(score);
      elCombo.textContent = `x${combo}`;
      elHp.textContent = hearts > 0 ? "❤️".repeat(hearts) : "💔";
      elFeedback.className = `mg-feedback-banner ${feedbackCls}`;
      elFeedback.textContent = feedback;

      elQueue.innerHTML = orders.map((ord, oi) => `
        <div class="mg-food-ticket ${oi === 0 ? "is-front" : ""}">
          <div class="mg-food-ticket-head">
            <strong>${oi === 0 ? "▶ " : ""}${escapeHtml(ord.student)}</strong>
            <span>${Math.round(ord.patience)}%</span>
          </div>
          <div class="mg-food-items">
            ${ord.items.map((it, ii) => `
              <span class="mg-food-item-pill ${ii < ord.step ? "is-done" : ii === ord.step && oi === 0 ? "is-next" : ""}">
                ${it.icon} ${escapeHtml(it.name)}
              </span>`).join("")}
          </div>
          <div class="mg-bq-bar" style="height:8px;"><div class="mg-bq-bar-fill" style="width:${Math.max(0, ord.patience)}%; background:${ord.patience > 45 ? "#22c55e" : ord.patience > 22 ? "#f59e0b" : "#ef4444"};"></div></div>
        </div>
      `).join("");
    };

    const serveItem = (menuId) => {
      if (ended || orders.length === 0) return;
      const front = orders[0];
      const need = front.items[front.step];
      if (need && need.id === menuId) {
        front.step++;
        if (front.step >= front.items.length) {
          served++;
          const pts = 110 * combo;
          score += pts;
          combo = Math.min(5, combo + 1);
          feedback = `🍽️ Order up for ${front.student}! +${pts} pts (Rush x${combo})`;
          feedbackCls = "is-ok";
          playSfx("score", { streak: combo });
          orders.shift();
          orders.push(makeOrder());
        } else {
          playSfx("click");
          feedback = `✅ Plated ${need.icon} ${need.name} — next item!`;
          feedbackCls = "";
        }
      } else {
        combo = 1;
        front.patience = Math.max(0, front.patience - 14);
        feedback = `❌ Wrong item! ${front.student} wants ${need.icon} ${need.name} next!`;
        feedbackCls = "is-err";
        playSfx("error");
      }
      render();
    };

    container.querySelectorAll("[data-menu]").forEach((btn) => {
      btn.addEventListener("click", () => serveItem(btn.dataset.menu));
    });
    const onKeyDown = (e) => {
      if (e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        serveItem(MENU[Number(e.key) - 1].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const tickId = setInterval(() => {
      if (ended) return;
      const drain = 2.0 + (45 - timeLeft) * 0.04;
      for (let i = 0; i < orders.length; i++) {
        orders[i].patience -= i === 0 ? drain * 1.15 : drain * 0.55;
      }
      if (orders[0] && orders[0].patience <= 0) {
        const lost = orders.shift();
        orders.push(makeOrder());
        hearts = Math.max(0, hearts - 1);
        combo = 1;
        feedback = `😞 ${lost.student} got tired waiting for lunch! -1 ❤️`;
        feedbackCls = "is-err";
        playSfx("error");
        if (hearts <= 0) { render(); finish(); return; }
      }
      render();
    }, 350);

    const secId = setInterval(() => {
      if (ended) return;
      timeLeft = Math.max(0, timeLeft - 1);
      elTime.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) finish();
    }, 1000);

    render();
    activeCleanup = () => {
      ended = true;
      clearInterval(tickId);
      clearInterval(secId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener(UI_LANG_EVENT, () => {
      const els = getModalElements();
      if (els.modal && !els.modal.classList.contains("hidden") && els.hubView && !els.hubView.classList.contains("hidden")) {
        openArcadeHub();
      }
    });
  }

  return {
    openArcadeHub,
    openMiniGame,
    closeArcade,
    getStats,
    syncServerProgress,
    getActiveGameId: () => activeGameId,
  };
}
