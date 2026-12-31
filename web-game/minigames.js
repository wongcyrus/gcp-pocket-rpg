// GCP Pocket Monster RPG — 5 Playable GCP & HKDI/IVE Campus Mini-Games
// Standalone ES module: Hub Modal + 5 interactive games + localStorage high scores

const STORAGE_KEY = "gcp_rpg_minigames_v1";

export const MINIGAMES_CATALOG = Object.freeze([
  {
    id: "vpc_firewall",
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
    title: "BigQuery SQL Optimizer",
    zhTitle: "BigQuery 成本優化賽",
    icon: "📊",
    gcpIcon: "./assets/gcp-icons/bigquery.svg",
    badge: "BigQuery FinOps",
    roomHint: "7/F D723 LRC · 8/F LW884",
    defaultScene: "forest",
    defaultRoom: "D723",
    durationLabel: "5 Rounds",
    controlsHint: "Pick the 3 real GCP optimizations per query to slash 10 TB scans",
    description: "Slash runaway 10 TB BigQuery scans down to megabytes by picking real partitioning & clustering fixes!",
    thresholds: { S: 1150, A: 850, B: 500 },
  },
  {
    id: "rooftop_hoops",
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
    description: "Take a study break on the HKDI/IVE 9/F Rooftop Court! Time your arc for swish streaks and 🔥 ON FIRE combos.",
    thresholds: { S: 900, A: 600, B: 320 },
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
    task: "Run read-only SQL reports on course BigQuery dataset",
    requested: "roles/bigquery.dataViewer",
    answer: "approve",
    reason: "Read-only dataset viewer grants query access without allowing table deletion.",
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
    task: "Read BigQuery summary views for a Looker chart",
    requested: "roles/bigquery.admin",
    answer: "downgrade",
    betterRole: "roles/bigquery.dataViewer",
    reason: "Dashboards only read data — downgrade bigquery.admin to roles/bigquery.dataViewer.",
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
  onGoToRoom,
  playSfx = () => {},
  prefersReducedMotion = () => false,
  getStationsCatalog = () => [],
}) {
  let stats = loadStats();
  let activeCleanup = null;
  let activeGameId = null;
  let activeStationLabel = null;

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
    teardownActiveGame();
    const cleanScore = Math.max(0, Math.round(score));
    const rank = computeRank(gameMeta, cleanScore);
    const prev = stats[gameMeta.id] || { bestScore: 0, bestRank: null, plays: 0, cleared: false };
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

    const { playView } = getModalElements();
    if (!playView) return;
    const rankColor = (RANK_REWARDS[rank] || RANK_REWARDS.C).color;
    const rewardNote = isFirstClear
      ? `🎉 First Clear Reward: +${xp} Bonus XP${cloudBalls ? ` · +${cloudBalls} CloudBall${cloudBalls > 1 ? "s" : ""}` : ""}!`
      : isNewBest
        ? `🏆 New High Score Bonus: +${xp} Bonus XP${cloudBalls ? ` · +${cloudBalls} CloudBall${cloudBalls > 1 ? "s" : ""}` : ""}!`
        : `⚡ Practice Run Complete: +${xp} Bonus XP!`;

    playView.innerHTML = `
      <div class="mg-result-card">
        <div class="mg-result-rank" style="color:${rankColor}; border-color:${rankColor};">
          <span>RANK</span>
          <strong>${rank}</strong>
        </div>
        <h3>${gameMeta.icon} ${escapeHtml(gameMeta.title)} Complete!</h3>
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
      playSfx("click");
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
  }

  function openArcadeHub() {
    teardownActiveGame();
    const els = getModalElements();
    if (!els.modal || !els.hubView || !els.playView || !els.grid) return;

    els.title.textContent = "🕹️ HKDI & HKIIT Cloud Arcade";
    els.subtitle.textContent = "5 Playable GCP & Campus Mini-Games · Earn Bonus XP & CloudBalls!";
    els.backBtn?.classList.add("hidden");
    els.hubView.classList.remove("hidden");
    els.playView.classList.add("hidden");
    els.playView.innerHTML = "";

    const stations = getStationsCatalog();
    const clearedCount = MINIGAMES_CATALOG.filter((g) => stats[g.id]?.cleared).length;
    const totalBest = MINIGAMES_CATALOG.reduce((sum, g) => sum + (stats[g.id]?.bestScore || 0), 0);
    if (els.summary) {
      els.summary.innerHTML = `
        <span class="badge badge-xp">🏆 Cleared: ${clearedCount} / ${MINIGAMES_CATALOG.length}</span>
        <span class="badge badge-realm">⭐ Arcade Score: ${totalBest}</span>
        <span class="mg-hub-tip">Tip: You can also walk up to glowing 🕹️ Arcade Cabinets inside campus rooms!</span>
      `;
    }

    els.grid.innerHTML = MINIGAMES_CATALOG.map((g) => {
      const st = stats[g.id] || {};
      const rankBadge = st.bestRank
        ? `<span class="mg-rank-pill rank-${st.bestRank}">Rank ${st.bestRank} · ${st.bestScore}</span>`
        : `<span class="mg-rank-pill rank-new">NEW</span>`;
      const stationMatch = stations.find((s) => s.minigameId === g.id);
      const goLabel = stationMatch
        ? `📍 ${stationMatch.roomCode || stationMatch.sceneShort || g.defaultRoom}`
        : `📍 ${g.defaultRoom}`;
      return `
        <div class="mg-hub-card">
          <div class="mg-hub-card-head">
            <div class="mg-hub-icon-wrap">
              <span class="mg-hub-emoji">${g.icon}</span>
              <img class="mg-hub-gcp-icon" src="${escapeHtml(g.gcpIcon)}" alt="" />
            </div>
            <div class="mg-hub-meta">
              <div class="mg-hub-title">${escapeHtml(g.title)}</div>
              <div class="mg-hub-zh">${escapeHtml(g.zhTitle)} &bull; ${escapeHtml(g.durationLabel)}</div>
            </div>
            ${rankBadge}
          </div>
          <p class="mg-hub-desc">${escapeHtml(g.description)}</p>
          <div class="mg-hub-tags">
            <span class="mg-tag-badge">${escapeHtml(g.badge)}</span>
            <span class="mg-tag-loc">📍 ${escapeHtml(g.roomHint)}</span>
          </div>
          <div class="mg-hub-actions">
            <button class="btn btn-sm btn-primary" data-mg-play="${escapeHtml(g.id)}" type="button">▶ Play Now</button>
            <button class="btn btn-sm btn-secondary" data-mg-goto="${escapeHtml(g.id)}" type="button">${escapeHtml(goLabel)}</button>
          </div>
        </div>
      `;
    }).join("");

    els.grid.querySelectorAll("[data-mg-play]").forEach((btn) => {
      btn.addEventListener("click", () => {
        playSfx("click");
        openMiniGame(btn.dataset.mgPlay);
      });
    });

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

    const els = getModalElements();
    if (!els.modal || !els.hubView || !els.playView) return;

    const rawTitle = activeStationLabel || gameMeta.title;
    els.title.textContent = rawTitle.startsWith(gameMeta.icon) ? rawTitle : `${gameMeta.icon} ${rawTitle}`;
    els.subtitle.textContent = `${gameMeta.controlsHint}`;
    els.backBtn?.classList.remove("hidden");
    els.hubView.classList.add("hidden");
    els.playView.classList.remove("hidden");
    els.playView.innerHTML = "";

    if (typeof onOpenModal === "function") onOpenModal("modal-arcade");

    if (gameMeta.id === "vpc_firewall") startVpcFirewall(els.playView, gameMeta);
    else if (gameMeta.id === "gke_stacker") startGkeStacker(els.playView, gameMeta);
    else if (gameMeta.id === "iam_inspector") startIamInspector(els.playView, gameMeta);
    else if (gameMeta.id === "bq_optimizer") startBqOptimizer(els.playView, gameMeta);
    else if (gameMeta.id === "rooftop_hoops") startRooftopHoops(els.playView, gameMeta);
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
      playSfx("click");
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
            playSfx("spin");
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
            playSfx("click");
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
        playSfx("gotcha");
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
        playSfx("click");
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
        playSfx("spin");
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
        playSfx(goodPicked >= 3 ? "gotcha" : "spin");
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
      playSfx("click");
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
            playSfx(ball.outcome === "swish" ? "gotcha" : "spin");
            callout = {
              text: `${ball.outcome === "swish" ? "🔥 SWISH!" : "🏀 BANK IN!"} +${pts}${mult > 1 ? ` (ON FIRE x${mult}!)` : ""}`,
              color: ball.outcome === "swish" ? "#facc15" : "#4ade80",
              ttl: 1.15,
            };
          } else {
            streak = 0;
            ball.vx = -ball.vx * 0.45;
            ball.vy = -180;
            playSfx("error");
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

  return {
    openArcadeHub,
    openMiniGame,
    closeArcade,
    getStats,
    getActiveGameId: () => activeGameId,
  };
}
