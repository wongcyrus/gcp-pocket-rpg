// HKIIT Cloud Guardians — GCP Infrastructure & Data Learning Mini-Games Module
// Standalone ES module providing 3 interactive GCP drills:
//   1. cloudrun_scaler — Cloud Run Autoscaler & Cold-Start Tuner
//   2. gcs_lifecycle   — Cloud Storage Tier & FinOps Sorter
//   3. cloudsql_ha     — Cloud SQL HA & Read Replica Commander

export const INFRA_MINIGAMES_CATALOG = Object.freeze([
  {
    id: "cloudrun_scaler",
    category: "gcp",
    title: "Cloud Run Autoscaler & Cold-Start Tuner",
    zhTitle: "Cloud Run 自動擴縮與冷啟動調校",
    icon: "🚀",
    gcpIcon: "./assets/gcp-icons/run.svg",
    badge: "Cloud Run · Serverless",
    roomHint: "3/F LW332 · 7/F D723",
    defaultScene: "harbor",
    defaultRoom: "LW332",
    durationLabel: "6 Scenarios",
    controlsHint: "Press 1–4 or click the optimal Cloud Run scaling & concurrency flags",
    description: "Tune min-instances, concurrency (1 vs 80), CPU boost & CPU throttling across 6 real traffic workloads!",
    thresholds: { S: 1050, A: 750, B: 450 },
  },
  {
    id: "gcs_lifecycle",
    category: "gcp",
    title: "Cloud Storage Tier & FinOps Sorter",
    zhTitle: "Cloud Storage 儲存級別與生命周期調度",
    icon: "🗄️",
    gcpIcon: "./assets/gcp-icons/storage.svg",
    badge: "Cloud Storage · FinOps",
    roomHint: "2/F Deck · 8/F LW895",
    defaultScene: "floor_2f",
    defaultRoom: "2/F Deck",
    durationLabel: "45s FinOps Rush",
    controlsHint: "Press 1–4 (Standard / Nearline 30d / Coldline 90d / Archive 365d) to classify incoming datasets",
    description: "Route live datasets to Standard, Nearline, Coldline or Archive buckets! Avoid early-deletion penalties and retrieval traps.",
    thresholds: { S: 950, A: 650, B: 360 },
  },
  {
    id: "cloudsql_ha",
    category: "gcp",
    title: "Cloud SQL HA & Read Replica Commander",
    zhTitle: "Cloud SQL 高可用與讀寫分離指揮官",
    icon: "🛡️",
    gcpIcon: "./assets/gcp-icons/sql.svg",
    badge: "Cloud SQL · AlloyDB",
    roomHint: "7/F D724 · 8/F LW896",
    defaultScene: "forest",
    defaultRoom: "D724",
    durationLabel: "6 Incidents",
    controlsHint: "Press 1–4 or click the right Cloud SQL HA / Read Replica / Auth Proxy remediation",
    description: "Survive zonal outages, analytics read-storms & connection spikes using Regional HA Standby, Read Replicas & Auth Proxy!",
    thresholds: { S: 1050, A: 750, B: 450 },
  },
]);

function fallbackEscapeHtml(str) {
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

// =========================================================================
// GAME 1: 🚀 Cloud Run Autoscaler & Cold-Start Tuner (6 Scenarios)
// =========================================================================
const CLOUDRUN_SCENARIOS = [
  {
    title: "High-Throughput Campus Portal REST API (9:00 AM Flash Traffic)",
    workload: "Stateless Node.js / Go JSON API · 2,400 req/s morning spike · Strict <120ms p99 SLA",
    problem: "Cold starts spike p99 latency to 2,800ms during the 9:00 AM timetable rush, while single-request containers waste 95% of idle CPU waiting on I/O.",
    beforeGauges: { latencyLabel: "2,800ms (SLA Breach!)", latencyPct: 92, costLabel: "$420/mo", costPct: 78, riskLabel: "High Cold-Start Queueing", riskPct: 84 },
    afterGauges: { latencyLabel: "42ms (Warm + Boosted)", latencyPct: 14, costLabel: "$68/mo", costPct: 24, riskLabel: "Low (80x Multiplexed I/O)", riskPct: 12 },
    choices: [
      {
        flags: "--concurrency=80 --min-instances=2 --cpu-boost",
        summary: "High I/O multiplexing + warm baseline + startup CPU boost",
        correct: true,
        explain: "Stateless I/O-bound REST APIs handle up to 80 concurrent requests per container easily; --min-instances=2 eliminates cold starts on initial bursts and --cpu-boost halves container startup time!",
      },
      {
        flags: "--concurrency=1 --min-instances=0 --no-cpu-boost",
        summary: "Single request per container + cold scale-from-zero",
        correct: false,
        explain: "Setting --concurrency=1 on a lightweight REST API forces 2,400 separate container cold-starts during a spike, causing massive queueing and cost!",
      },
      {
        flags: "--concurrency=1000 --min-instances=50 --no-cpu-throttling",
        summary: "Always-on 50 warm instances + 1,000 concurrency",
        correct: false,
        explain: "Over-provisioning 50 always-on CPU instances wastes thousands of dollars in idle compute and risks memory exhaustion at 1,000 concurrency.",
      },
      {
        flags: "--max-instances=1 --concurrency=80 --cpu-throttling",
        summary: "Pin service to 1 max instance to cap spend",
        correct: false,
        explain: "Capping --max-instances=1 throttles the entire campus at 80 concurrent requests and returns 429 Too Many Requests!",
      },
    ],
  },
  {
    title: "CPU-Bound FFmpeg Video Transcoder & PDF Renderer",
    workload: "Heavy 4-vCPU / 4 GiB container · Each request saturates 100% CPU & 3.2 GiB RAM for 8 seconds",
    problem: "When multiple video jobs land on the same container instance, memory spikes above 4 GiB triggering Linux OOMKills and CPU thrashing!",
    beforeGauges: { latencyLabel: "Timeout / Crash", latencyPct: 88, costLabel: "$190/mo", costPct: 52, riskLabel: "CRITICAL OOMKill & CPU Starvation", riskPct: 96 },
    afterGauges: { latencyLabel: "7.8s Predictable", latencyPct: 22, costLabel: "$115/mo", costPct: 30, riskLabel: "Isolated 1-Job-Per-Container", riskPct: 10 },
    choices: [
      {
        flags: "--concurrency=1 --cpu=4 --memory=4Gi --max-instances=25",
        summary: "Strict single-request isolation per container instance",
        correct: true,
        explain: "CPU- and memory-intensive workloads (FFmpeg, Puppeteer, Terraform, ML inference) must use --concurrency=1 so requests never fight for CPU or trigger OOMKills in the same instance!",
      },
      {
        flags: "--concurrency=80 --cpu=1 --memory=512Mi",
        summary: "Default 80 concurrency on minimal 512Mi container",
        correct: false,
        explain: "80 concurrent video transcodes on 512Mi RAM immediately crashes the container with exit code 137 (Out of Memory)!",
      },
      {
        flags: "--concurrency=250 --min-instances=10 --cpu-throttling",
        summary: "Pack 250 jobs per container with 10 warm instances",
        correct: false,
        explain: "High concurrency on CPU-bound workloads causes severe context-switching and OOM crashes.",
      },
      {
        flags: "--concurrency=80 --no-cpu-throttling --min-instances=0",
        summary: "Keep 80 concurrency and disable CPU throttling",
        correct: false,
        explain: "Instance-based billing (--no-cpu-throttling) does not prevent 80 simultaneous jobs from exhausting container RAM.",
      },
    ],
  },
  {
    title: "Async Background Worker ( HTTP 202 Accepted + Post-Response Processing )",
    workload: "Webhook acknowledges customer upload in 50ms, then runs a 12-second async BigQuery & GCS audit task in a background thread",
    problem: "Background threads freeze mid-execution the instant the HTTP 202 response finishes, leaving audit uploads half-written!",
    beforeGauges: { latencyLabel: "Stalled Threads", latencyPct: 90, costLabel: "$45/mo", costPct: 28, riskLabel: "99% Background Task Freeze!", riskPct: 95 },
    afterGauges: { latencyLabel: "50ms Ack + Full Run", latencyPct: 15, costLabel: "$72/mo", costPct: 34, riskLabel: "CPU Allocated Across Lifecycle", riskPct: 12 },
    choices: [
      {
        flags: "--no-cpu-throttling --concurrency=20 --min-instances=1",
        summary: "CPU always allocated (instance-based billing) for async work",
        correct: true,
        explain: "By default, Cloud Run throttles CPU to near-zero outside active HTTP request cycles! Passing --no-cpu-throttling keeps CPU allocated so background threads and async tasks finish cleanly.",
      },
      {
        flags: "--cpu-throttling --concurrency=1 --min-instances=0",
        summary: "Request-only CPU allocation + single concurrency",
        correct: false,
        explain: "With --cpu-throttling (default), Cloud Run suspends CPU the millisecond the HTTP 202 response is returned, freezing your background thread!",
      },
      {
        flags: "--cpu-boost --cpu-throttling --max-instances=100",
        summary: "Startup CPU boost only + request-scoped CPU",
        correct: false,
        explain: "--cpu-boost only accelerates container cold startup; it does not keep CPU active after the HTTP response completes.",
      },
      {
        flags: "--concurrency=1000 --session-affinity --cpu-throttling",
        summary: "Sticky sessions with default request-scoped CPU",
        correct: false,
        explain: "Session affinity routes repeat users to the same instance, but CPU is still throttled to zero when no request is open.",
      },
    ],
  },
  {
    title: "Sporadic Student GitHub Webhook & Nightly Dev Preview",
    workload: "Receives ~15 webhook calls per day during lab hours · Completely idle overnight and on weekends · 800ms cold start is acceptable",
    problem: "Team left --min-instances=5 running 24/7 across 12 student microservice repos, burning the monthly lab budget on 0 req/s idle containers!",
    beforeGauges: { latencyLabel: "35ms", latencyPct: 12, costLabel: "$1,380/mo (Idle Burn!)", costPct: 96, riskLabel: "Budget Exhaustion Risk", riskPct: 88 },
    afterGauges: { latencyLabel: "620ms (Within SLA)", latencyPct: 28, costLabel: "$0.40/mo (Scale-to-Zero!)", costPct: 6, riskLabel: "Zero Idle Waste", riskPct: 8 },
    choices: [
      {
        flags: "--min-instances=0 --cpu-throttling --max-instances=5",
        summary: "Scale-to-zero when idle + request-based billing",
        correct: true,
        explain: "For sporadic dev webhooks that tolerate sub-second cold starts, --min-instances=0 with request-scoped CPU (--cpu-throttling) scales down to 0 instances and costs $0 while idle!",
      },
      {
        flags: "--min-instances=5 --no-cpu-throttling --concurrency=80",
        summary: "Keep 5 instances warm 24/7 with full CPU allocation",
        correct: false,
        explain: "5 always-on instances with --no-cpu-throttling charges for 3,600 instance-hours/month even when zero webhooks arrive!",
      },
      {
        flags: "--min-instances=10 --cpu-boost --max-instances=100",
        summary: "10 warm instances + high autoscaling ceiling",
        correct: false,
        explain: "10 warm instances for a 15-request/day dev webhook wastes 99.9% of allocated compute.",
      },
      {
        flags: "--min-instances=2 --concurrency=1 --no-cpu-throttling",
        summary: "2 dedicated always-on single-tenant instances",
        correct: false,
        explain: "Always-on instances are unnecessary when occasional 600ms cold starts are completely acceptable.",
      },
    ],
  },
  {
    title: "Protecting a Legacy Downstream ERP with a 20-Connection Cap",
    workload: "Cloud Run proxy service calling an on-prem campus ERP database that hard-rejects more than 20 total connections",
    problem: "During a promotion campaign, Cloud Run autoscales to 60 instances (each opening 1 DB connection), crashing the legacy ERP with connection exhaustion!",
    beforeGauges: { latencyLabel: "502 Bad Gateway", latencyPct: 90, costLabel: "$95/mo", costPct: 42, riskLabel: "Downstream ERP Meltdown (60/20 Conns)", riskPct: 95 },
    afterGauges: { latencyLabel: "85ms Controlled", latencyPct: 24, costLabel: "$48/mo", costPct: 22, riskLabel: "Downstream Capped at 15/20 Conns", riskPct: 14 },
    choices: [
      {
        flags: "--max-instances=15 --concurrency=40 --min-instances=1",
        summary: "Hard cap max-instances below downstream ERP limit",
        correct: true,
        explain: "Setting --max-instances=15 guarantees Cloud Run never spawns more than 15 instances, protecting fragile downstream databases and controlling cost spikes!",
      },
      {
        flags: "--max-instances=1000 --concurrency=1 --min-instances=0",
        summary: "Unbounded 1,000 instances with 1 request per instance",
        correct: false,
        explain: "1,000 instances × 1 connection immediately overwhelms the 20-connection ERP limit!",
      },
      {
        flags: "--min-instances=30 --max-instances=100 --cpu-boost",
        summary: "Pre-warm 30 instances minimum",
        correct: false,
        explain: "Even at idle, 30 minimum instances exceed the legacy ERP's 20-connection ceiling!",
      },
      {
        flags: "--concurrency=1 --no-cpu-throttling --max-instances=200",
        summary: "200 single-request always-allocated instances",
        correct: false,
        explain: "200 instances is 10x higher than the downstream database can survive.",
      },
    ],
  },
  {
    title: "Heavy Java Spring Boot / Python ML Container Cold-Start Spike",
    workload: "Classpath / model initialization takes 4.5s on 1 vCPU at startup, but steady-state request handling uses only 0.2 vCPU",
    problem: "Whenever autoscaling adds a new instance during traffic bursts, the first request waits 4.5s for JVM/Python warmup even though steady-state CPU is tiny!",
    beforeGauges: { latencyLabel: "4,500ms Cold Start", latencyPct: 94, costLabel: "$82/mo", costPct: 38, riskLabel: "Autoscaler Warmup Stall", riskPct: 86 },
    afterGauges: { latencyLabel: "1,100ms Startup (4x Faster)", latencyPct: 20, costLabel: "$85/mo", costPct: 40, riskLabel: "Fast Burst Scale-Out", riskPct: 14 },
    choices: [
      {
        flags: "--cpu-boost --min-instances=1 --concurrency=40",
        summary: "Enable Startup CPU Boost + 1 warm instance baseline",
        correct: true,
        explain: "Startup CPU Boost (--cpu-boost) temporarily doubles/increases vCPU during container initialization and for 10s after startup, slashing JVM/Python cold-start times without paying for oversized steady-state vCPUs!",
      },
      {
        flags: "--no-cpu-boost --min-instances=0 --concurrency=1",
        summary: "Disable CPU boost and force every request onto a new instance",
        correct: false,
        explain: "Disabling startup CPU boost with --concurrency=1 exposes almost every burst user to the full 4.5s cold start!",
      },
      {
        flags: "--cpu=8 --min-instances=20 --no-cpu-throttling",
        summary: "Permanently provision 8 vCPUs across 20 instances 24/7",
        correct: false,
        explain: "Paying for 160 permanent vCPUs 24/7 just to speed up startup is a huge FinOps anti-pattern when --cpu-boost only charges during the brief startup window!",
      },
      {
        flags: "--max-instances=1 --no-cpu-boost --cpu-throttling",
        summary: "Block autoscaling beyond 1 instance so no new cold starts happen",
        correct: false,
        explain: "Preventing scale-out causes 503/429 outages as soon as traffic exceeds a single container.",
      },
    ],
  },
];

export function startCloudRunScaler(container, gameMeta, helpers = {}) {
  const playSfx = helpers.playSfx || (() => {});
  const escapeHtml = helpers.escapeHtml || fallbackEscapeHtml;
  const recordFinish = helpers.recordFinish || (() => {});

  const rounds = shuffleCopy(CLOUDRUN_SCENARIOS);
  let rIdx = 0;
  let score = 0;
  let combo = 1;
  let correctCount = 0;
  let roundStart = performance.now();
  let locked = false;
  let ended = false;
  let curChoices = [];

  container.innerHTML = `
    <div class="mg-hud-bar">
      <span class="mg-pill">🚀 Scenario: <strong id="mg-crun-round">1 / ${rounds.length}</strong></span>
      <span class="mg-pill">⭐ Score: <strong id="mg-crun-score">0</strong></span>
      <span class="mg-pill">🔥 Combo: <strong id="mg-crun-combo">x1</strong></span>
      <span class="mg-pill">✅ Tuned: <strong id="mg-crun-ok">0 / ${rounds.length}</strong></span>
    </div>
    <div id="mg-crun-card" class="mg-iam-card" style="margin-bottom:10px; gap:8px;"></div>
    <div id="mg-crun-gauges" style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:10px;"></div>
    <div id="mg-crun-feedback" class="mg-feedback-banner">Pick the optimal Cloud Run flags (keys 1–4) to balance p99 latency, FinOps cost & container stability!</div>
    <div id="mg-crun-choices" class="mg-bq-options" style="grid-template-columns:1fr;"></div>
  `;

  const elRound = container.querySelector("#mg-crun-round");
  const elScore = container.querySelector("#mg-crun-score");
  const elCombo = container.querySelector("#mg-crun-combo");
  const elOk = container.querySelector("#mg-crun-ok");
  const elCard = container.querySelector("#mg-crun-card");
  const elGauges = container.querySelector("#mg-crun-gauges");
  const elFeedback = container.querySelector("#mg-crun-feedback");
  const elChoices = container.querySelector("#mg-crun-choices");

  const renderGauges = (g, isOptimized = false) => {
    const barColor = (pct) => (pct <= 30 ? "#22c55e" : pct <= 60 ? "#f59e0b" : "#ef4444");
    elGauges.innerHTML = `
      <div style="background:rgba(15,23,42,0.9); border:1px solid rgba(56,189,248,0.35); border-radius:8px; padding:8px 10px;">
        <div class="mg-bq-meter-head" style="font-size:11px;">
          <span>⏱ p99 Cold-Start</span>
          <strong style="color:${isOptimized ? "#4ade80" : "#fca5a5"};">${escapeHtml(g.latencyLabel)}</strong>
        </div>
        <div class="mg-bq-bar" style="height:10px;"><div class="mg-bq-bar-fill" style="width:${g.latencyPct}%; background:${barColor(g.latencyPct)};"></div></div>
      </div>
      <div style="background:rgba(15,23,42,0.9); border:1px solid rgba(56,189,248,0.35); border-radius:8px; padding:8px 10px;">
        <div class="mg-bq-meter-head" style="font-size:11px;">
          <span>💰 Monthly Cost</span>
          <strong style="color:${isOptimized ? "#4ade80" : "#fde047"};">${escapeHtml(g.costLabel)}</strong>
        </div>
        <div class="mg-bq-bar" style="height:10px;"><div class="mg-bq-bar-fill" style="width:${g.costPct}%; background:${barColor(g.costPct)};"></div></div>
      </div>
      <div style="background:rgba(15,23,42,0.9); border:1px solid rgba(56,189,248,0.35); border-radius:8px; padding:8px 10px;">
        <div class="mg-bq-meter-head" style="font-size:11px;">
          <span>⚠️ Contention / Risk</span>
          <strong style="color:${isOptimized ? "#4ade80" : "#fca5a5"};">${escapeHtml(g.riskLabel)}</strong>
        </div>
        <div class="mg-bq-bar" style="height:10px;"><div class="mg-bq-bar-fill" style="width:${g.riskPct}%; background:${barColor(g.riskPct)};"></div></div>
      </div>
    `;
  };

  const loadRound = () => {
    const rd = rounds[rIdx];
    locked = false;
    roundStart = performance.now();
    curChoices = shuffleCopy(rd.choices);

    elRound.textContent = `${rIdx + 1} / ${rounds.length}`;
    elScore.textContent = String(score);
    elCombo.textContent = `x${combo}`;
    elOk.textContent = `${correctCount} / ${rounds.length}`;

    elCard.innerHTML = `
      <div class="mg-iam-stamp-top">CLOUD RUN SERVICE TELEMETRY · SCENARIO #${rIdx + 1}</div>
      <div style="font-size:14px; font-weight:800; color:#f8fafc;">🚀 ${escapeHtml(rd.title)}</div>
      <div class="mg-iam-field"><span>WORKLOAD PROFILE</span><code>${escapeHtml(rd.workload)}</code></div>
      <div class="mg-iam-field"><span>PRODUCTION SYMPTOM</span><strong style="color:#fde68a; font-size:12.5px;">${escapeHtml(rd.problem)}</strong></div>
    `;

    renderGauges(rd.beforeGauges, false);

    elFeedback.className = "mg-feedback-banner";
    elFeedback.textContent = "Select the optimal gcloud run deploy scaling & concurrency flags (keys 1–4):";

    elChoices.innerHTML = curChoices.map((ch, idx) => `
      <button class="mg-bq-opt" data-crun="${idx}" type="button" style="display:flex; flex-direction:column; gap:3px;">
        <div><kbd>${idx + 1}</kbd> <code style="color:#7dd3fc; font-weight:700;">gcloud run services update api ${escapeHtml(ch.flags)}</code></div>
        <span style="font-size:11px; color:#cbd5e1; padding-left:22px;">${escapeHtml(ch.summary)}</span>
      </button>
    `).join("");

    elChoices.querySelectorAll("[data-crun]").forEach((btn) => {
      btn.addEventListener("click", () => pickChoice(Number(btn.dataset.crun)));
    });
  };

  const pickChoice = (idx) => {
    if (ended || locked || idx < 0 || idx >= curChoices.length) return;
    locked = true;
    const rd = rounds[rIdx];
    const picked = curChoices[idx];
    const btns = Array.from(elChoices.querySelectorAll("[data-crun]"));

    btns.forEach((b, i) => {
      b.disabled = true;
      if (curChoices[i].correct) b.classList.add("is-picked-good");
      else if (i === idx) b.classList.add("is-picked-bad");
    });

    if (picked.correct) {
      correctCount++;
      const elapsedSec = (performance.now() - roundStart) / 1000;
      const speedBonus = Math.max(0, Math.round(45 - elapsedSec * 3));
      const pts = 140 * Math.min(3, combo) + speedBonus;
      score += pts;
      combo = Math.min(4, combo + 1);
      playSfx("score", { streak: combo });
      renderGauges(rd.afterGauges, true);
      elFeedback.className = "mg-feedback-banner is-ok";
      elFeedback.textContent = `✅ Optimal Tuning (+${pts} pts)! ${picked.explain}`;
    } else {
      combo = 1;
      score = Math.max(0, score - 25);
      playSfx("error");
      elFeedback.className = "mg-feedback-banner is-err";
      elFeedback.textContent = `❌ Suboptimal Flag Choice (-25 pts)! ${picked.explain}`;
    }

    elScore.textContent = String(score);
    elCombo.textContent = `x${combo}`;
    elOk.textContent = `${correctCount} / ${rounds.length}`;

    setTimeout(() => {
      if (ended) return;
      rIdx++;
      if (rIdx >= rounds.length) {
        ended = true;
        recordFinish(
          gameMeta,
          score,
          "In Cloud Run, match --concurrency=80 to stateless I/O APIs, --concurrency=1 to CPU/memory-heavy jobs, --cpu-boost to heavy runtimes, --no-cpu-throttling to async background workers, and --min-instances=0 for scale-to-zero savings!",
          `Workloads Tuned Correctly: ${correctCount} / ${rounds.length}`
        );
      } else {
        loadRound();
      }
    }, 1250);
  };

  const onKeyDown = (e) => {
    if (e.key >= "1" && e.key <= "4") {
      e.preventDefault();
      pickChoice(Number(e.key) - 1);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  loadRound();

  return () => {
    ended = true;
    window.removeEventListener("keydown", onKeyDown);
  };
}

// =========================================================================
// GAME 2: 🗄️ Cloud Storage Tier & FinOps Sorter (45s FinOps Rush)
// =========================================================================
const GCS_TIERS = [
  { key: 1, id: "standard", label: "Standard", minDays: "0d min", freq: "Hot / Daily", color: "#38bdf8", rate: "$0.020/GB · $0 retrieval" },
  { key: 2, id: "nearline", label: "Nearline", minDays: "30d min", freq: "~1x / month", color: "#34d399", rate: "$0.010/GB · $0.01/GB retrieval" },
  { key: 3, id: "coldline", label: "Coldline", minDays: "90d min", freq: "~1x / quarter", color: "#f59e0b", rate: "$0.004/GB · $0.02/GB retrieval" },
  { key: 4, id: "archive", label: "Archive", minDays: "365d min", freq: "≤1x / year", color: "#a78bfa", rate: "$0.0012/GB · $0.05/GB retrieval" },
];

const GCS_DATASETS = [
  // STANDARD (Hot access or short retention < 30 days)
  {
    name: "CloudMon Sprites & Live Web Tiles CDN Origin",
    access: "10,000 req/day hot HTTP reads",
    retention: "Updated continuously (overwritten every 7 days)",
    sizeTb: 2.4,
    tier: "standard",
    reason: "Standard has $0 retrieval fees and no minimum duration! Putting hot daily assets or 7-day temporary files in Nearline/Coldline triggers massive retrieval & early-deletion penalties.",
  },
  {
    name: "Vertex AI Training Scratch Checkpoints",
    access: "Read/written every 15 minutes during GPU training",
    retention: "Deleted after 5 days once model converges",
    sizeTb: 8.5,
    tier: "standard",
    reason: "Deleted in 5 days! Nearline/Coldline/Archive charge 30/90/365-day early-deletion penalties if objects are deleted early.",
  },
  {
    name: "HKDI Campus Portal Active User Avatars",
    access: "45,000 reads/day across student sessions",
    retention: "Active production media",
    sizeTb: 1.8,
    tier: "standard",
    reason: "Frequently accessed production media belongs in Standard Storage to avoid per-GB data retrieval fees.",
  },
  {
    name: "CI/CD Ephemeral Build Artifacts & PR Previews",
    access: "Downloaded 20x/day by Cloud Build runners",
    retention: "Auto-deleted after 14 days via Object Lifecycle",
    sizeTb: 3.2,
    tier: "standard",
    reason: "14-day retention is shorter than Nearline's 30-day minimum storage duration!",
  },
  // NEARLINE (30d min, ~1x/month access)
  {
    name: "Monthly FinOps Billing Audit CSV Exports",
    access: "Accessed once a month for finance reconciliation",
    retention: "Kept for 45 days",
    sizeTb: 12.0,
    tier: "nearline",
    reason: "Nearline (30-day minimum duration) cuts storage price in half vs Standard for data read once a month and kept ≥30 days!",
  },
  {
    name: "Semester Course Video Raw Masters (Post-Editing)",
    access: "Reviewed ~1x per month by media lecturers",
    retention: "Kept for 60 days after publishing",
    sizeTb: 24.0,
    tier: "nearline",
    reason: "Retained 60 days (>30d min, <90d Coldline min) and touched monthly — textbook Nearline workload!",
  },
  {
    name: "Monthly BigQuery Snapshot Export Bundles",
    access: "Spot-checked once every 30 days",
    retention: "Retained 40 days before rotation",
    sizeTb: 16.5,
    tier: "nearline",
    reason: "40-day retention fits Nearline's 30-day minimum without triggering Coldline's 90-day early deletion fee.",
  },
  // COLDLINE (90d min, ~1x/quarter access)
  {
    name: "Quarterly Disaster Recovery (DR) Database Snapshots",
    access: "Tested 1x per quarter (every 120 days) during DR drills",
    retention: "Retained for 180 days",
    sizeTb: 48.0,
    tier: "coldline",
    reason: "Coldline (90-day minimum duration) is purpose-built for quarterly DR backups accessed once every ~90–120 days!",
  },
  {
    name: "Past-Term Student Project Submission Bundles",
    access: "Queried 1x per quarter for external academic moderation",
    retention: "Retained for 150 days",
    sizeTb: 30.0,
    tier: "coldline",
    reason: "150-day retention (>90d min, <365d Archive min) with quarterly reads makes Coldline the sweet spot.",
  },
  {
    name: "Quarterly Security Forensics Packet Captures",
    access: "Audited once every 95 days by SOC team",
    retention: "Retained for 120 days",
    sizeTb: 64.0,
    tier: "coldline",
    reason: "Coldline saves 80% storage cost over Standard for 120-day quarterly security captures.",
  },
  // ARCHIVE (365d min, <=1x/year compliance)
  {
    name: "7-Year Regulatory & Financial Compliance Audit Logs",
    access: "Rarely touched (<1x per year, online millisecond access when needed)",
    retention: "2,555 days (7 years mandatory retention)",
    sizeTb: 180.0,
    tier: "archive",
    reason: "Archive Storage ($0.0012/GB/mo, 365-day min) is Google Cloud's lowest-cost tier for multi-year regulatory compliance logs!",
  },
  {
    name: "Historical 10-Year Campus Accreditation Records",
    access: "Accessed once every 3 years during accreditation review",
    retention: "3,650 days (10 years)",
    sizeTb: 95.0,
    tier: "archive",
    reason: "Archive tier slashes 10-year retention costs by 94% vs Standard while keeping millisecond first-byte latency (no tape thaw delay!).",
  },
  {
    name: "Cold Genomic & Climate Research Raw Telemetry Vault",
    access: "Untouched for 2+ years unless a paper is re-verified",
    retention: "1,095 days (3 years)",
    sizeTb: 250.0,
    tier: "archive",
    reason: "Multi-year cold research archives over 365 days belong in Archive Storage.",
  },
];

export function startGcsLifecycle(container, gameMeta, helpers = {}) {
  const playSfx = helpers.playSfx || (() => {});
  const escapeHtml = helpers.escapeHtml || fallbackEscapeHtml;
  const recordFinish = helpers.recordFinish || (() => {});

  let deck = shuffleCopy(GCS_DATASETS);
  let dIdx = 0;
  let timeLeft = 45;
  let score = 0;
  let combo = 1;
  let hearts = 3;
  let sortedCount = 0;
  let savedTb = 0;
  let patience = 100;
  let ended = false;
  let feedback = "Route each dataset to the right GCS Storage Class (keys 1–4)! Watch out for minimum duration & retrieval traps.";
  let feedbackCls = "";

  container.innerHTML = `
    <div class="mg-hud-bar">
      <span class="mg-pill">⏱ <strong id="mg-gcs-time">45s</strong></span>
      <span class="mg-pill">⭐ Score: <strong id="mg-gcs-score">0</strong></span>
      <span class="mg-pill">🔥 FinOps Streak: <strong id="mg-gcs-combo">x1</strong></span>
      <span class="mg-pill">❤️ Budget HP: <strong id="mg-gcs-hp">❤️❤️❤️</strong></span>
    </div>
    <div class="mg-bq-meter-wrap">
      <div class="mg-bq-meter-head">
        <span>📦 Incoming Dataset Queue Timer (Lifecycle SLA)</span>
        <strong id="mg-gcs-patience">100%</strong>
      </div>
      <div class="mg-bq-bar"><div id="mg-gcs-bar" class="mg-bq-bar-fill" style="width:100%; background:#22c55e;"></div></div>
    </div>
    <div id="mg-gcs-card" class="mg-iam-card" style="margin-bottom:10px;"></div>
    <div id="mg-gcs-feedback" class="mg-feedback-banner">${escapeHtml(feedback)}</div>
    <div class="mg-lane-btns">
      ${GCS_TIERS.map((t) => `
        <button class="btn mg-food-btn" data-tier="${t.id}" type="button" style="border-color:${t.color};">
          <strong style="color:${t.color}; font-size:13px;">[${t.key}] ${escapeHtml(t.label)}</strong>
          <span style="font-size:11px; color:#f8fafc;">${escapeHtml(t.minDays)} · ${escapeHtml(t.freq)}</span>
          <span style="font-size:10px; color:#94a3b8;">${escapeHtml(t.rate)}</span>
        </button>
      `).join("")}
    </div>
  `;

  const elTime = container.querySelector("#mg-gcs-time");
  const elScore = container.querySelector("#mg-gcs-score");
  const elCombo = container.querySelector("#mg-gcs-combo");
  const elHp = container.querySelector("#mg-gcs-hp");
  const elPatience = container.querySelector("#mg-gcs-patience");
  const elBar = container.querySelector("#mg-gcs-bar");
  const elCard = container.querySelector("#mg-gcs-card");
  const elFeedback = container.querySelector("#mg-gcs-feedback");

  const currentDataset = () => {
    if (dIdx >= deck.length) {
      deck = shuffleCopy(GCS_DATASETS);
      dIdx = 0;
    }
    return deck[dIdx];
  };

  const finish = () => {
    if (ended) return;
    ended = true;
    recordFinish(
      gameMeta,
      score,
      "Cloud Storage Object Lifecycle Management automatically transitions objects from Standard (0d min, $0 retrieval) → Nearline (30d min) → Coldline (90d min) → Archive (365d min), avoiding early-deletion penalties and hot-retrieval fee traps!",
      `Datasets Classified: ${sortedCount} · Volume Optimized: ${savedTb.toFixed(1)} TB · Budget HP: ${hearts}/3`
    );
  };

  const render = () => {
    const ds = currentDataset();
    elScore.textContent = String(score);
    elCombo.textContent = `x${combo}`;
    elHp.textContent = hearts > 0 ? "❤️".repeat(hearts) : "💔";
    elPatience.textContent = `${Math.max(0, Math.round(patience))}%`;
    elBar.style.width = `${Math.max(0, Math.min(100, patience))}%`;
    elBar.style.background = patience > 48 ? "#22c55e" : patience > 22 ? "#f59e0b" : "#ef4444";
    elFeedback.className = `mg-feedback-banner ${feedbackCls}`;
    elFeedback.textContent = feedback;

    elCard.innerHTML = `
      <div class="mg-iam-stamp-top">GCS OBJECT LIFECYCLE INGESTION · DATASET #${sortedCount + 1} (${ds.sizeTb.toFixed(1)} TB)</div>
      <div style="font-size:14px; font-weight:800; color:#f8fafc;">🗄️ ${escapeHtml(ds.name)}</div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <div class="mg-iam-field"><span>ACCESS FREQUENCY</span><code>${escapeHtml(ds.access)}</code></div>
        <div class="mg-iam-field"><span>RETENTION PERIOD</span><code class="mg-iam-role">${escapeHtml(ds.retention)}</code></div>
      </div>
    `;
  };

  const chooseTier = (tierId) => {
    if (ended) return;
    const ds = currentDataset();
    const chosenMeta = GCS_TIERS.find((t) => t.id === tierId);
    const expectedMeta = GCS_TIERS.find((t) => t.id === ds.tier);

    if (tierId === ds.tier) {
      sortedCount++;
      savedTb += ds.sizeTb;
      const pts = 85 * combo;
      score += pts;
      combo = Math.min(5, combo + 1);
      patience = 100;
      feedback = `✅ Routed to ${expectedMeta.label} (+${pts} pts)! ${ds.reason}`;
      feedbackCls = "is-ok";
      playSfx("score", { streak: combo });
      dIdx++;
      render();
    } else {
      combo = 1;
      hearts = Math.max(0, hearts - 1);
      patience = 100;
      feedback = `❌ FinOps Penalty on ${chosenMeta?.label || tierId} (Should be ${expectedMeta?.label})! ${ds.reason}`;
      feedbackCls = "is-err";
      playSfx("error");
      dIdx++;
      render();
      if (hearts <= 0) {
        setTimeout(finish, 550);
      }
    }
  };

  container.querySelectorAll("[data-tier]").forEach((btn) => {
    btn.addEventListener("click", () => chooseTier(btn.dataset.tier));
  });

  const onKeyDown = (e) => {
    if (e.key >= "1" && e.key <= "4") {
      e.preventDefault();
      chooseTier(GCS_TIERS[Number(e.key) - 1].id);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  const tickId = setInterval(() => {
    if (ended) return;
    const drain = 3.6 + (45 - timeLeft) * 0.06;
    patience -= drain;
    if (patience <= 0) {
      patience = 100;
      hearts = Math.max(0, hearts - 1);
      combo = 1;
      const missed = currentDataset();
      const exp = GCS_TIERS.find((t) => t.id === missed.tier);
      feedback = `⏱️ Ingestion SLA expired for "${missed.name}" (Needed ${exp?.label})! -1 ❤️`;
      feedbackCls = "is-err";
      playSfx("error");
      dIdx++;
      if (hearts <= 0) {
        render();
        finish();
        return;
      }
    }
    render();
  }, 300);

  const secId = setInterval(() => {
    if (ended) return;
    timeLeft = Math.max(0, timeLeft - 1);
    elTime.textContent = `${timeLeft}s`;
    if (timeLeft <= 0) finish();
  }, 1000);

  render();

  return () => {
    ended = true;
    clearInterval(tickId);
    clearInterval(secId);
    window.removeEventListener("keydown", onKeyDown);
  };
}

// =========================================================================
// GAME 3: 🛡️ Cloud SQL HA & Read Replica Commander (6 Incidents)
// =========================================================================
const CLOUDSQL_INCIDENTS = [
  {
    title: "Zone A Power & Network Blackout (asia-east2-a Down!)",
    alert: "CRITICAL: Primary Cloud SQL instance in asia-east2-a is unreachable! Write transactions are failing with connection timeout.",
    topology: {
      primary: { status: "🔥 ZONE A OUTAGE", ok: false },
      standby: { status: "🟢 SYNC STANDBY READY (Zone B)", ok: true },
      replica: { status: "🟢 ASYNC READ REPLICA", ok: true },
      proxy: { status: "🟢 AUTH PROXY ROUTING", ok: true },
    },
    choices: [
      {
        label: "Trigger / rely on Regional HA Automatic Failover to Synchronous Standby in Zone B (zero data loss, same IP)",
        correct: true,
        explain: "Cloud SQL Regional HA uses synchronous replication to a standby in another zone (Zone B) and automatically fails over with RPO = 0!",
      },
      {
        label: "Manually promote an asynchronous Read Replica to replace Primary",
        correct: false,
        explain: "Trap! Read Replicas use asynchronous replication (risking data loss of in-flight writes) and require re-pointing connection endpoints—use Regional HA Standby for zonal failover!",
      },
      {
        label: "Wait for Google Cloud to repair Zone A hardware before accepting writes",
        correct: false,
        explain: "Waiting for physical zone recovery violates high-availability SLAs when a synchronous Zone B standby is ready.",
      },
      {
        label: "Export SQL dump to Cloud Storage and create a brand-new instance",
        correct: false,
        explain: "Restoring a dump takes hours and loses recent transactions since the last export.",
      },
    ],
  },
  {
    title: "Looker Studio & BI Analytics SELECT Storm (99% Primary CPU)",
    alert: "WARNING: 250 students running heavy GROUP BY analytics queries in Looker Studio have pinned Primary DB CPU at 99%, starving checkout writes!",
    topology: {
      primary: { status: "⚠️ 99% CPU (SELECT STORM)", ok: false },
      standby: { status: "🟢 STANDBY (Idle / No Reads)", ok: true },
      replica: { status: "🟢 READ REPLICA POOL (12% CPU)", ok: true },
      proxy: { status: "🟢 AUTH PROXY", ok: true },
    },
    choices: [
      {
        label: "Offload Looker & BI reporting SELECT queries to the Read Replica endpoint",
        correct: true,
        explain: "Read Replicas horizontally scale read-heavy analytics and BI traffic so the Primary instance stays dedicated to low-latency OLTP writes!",
      },
      {
        label: "Route BI SELECT queries to the Regional HA Standby instance in Zone B",
        correct: false,
        explain: "Trap! In Cloud SQL Regional HA, the failover Standby instance does NOT serve read traffic—only Read Replicas serve read queries!",
      },
      {
        label: "Disable binary logging and HA to free up 10% CPU on Primary",
        correct: false,
        explain: "Disabling binary logging breaks Point-in-Time Recovery (PITR), Read Replicas, and high availability!",
      },
      {
        label: "Grant Looker users roles/cloudsql.admin so queries run with higher priority",
        correct: false,
        explain: "IAM admin roles do not speed up SQL CPU execution and violate least privilege.",
      },
    ],
  },
  {
    title: "Security Audit Alert: Public IP with 0.0.0.0/0 Authorized Networks",
    alert: "HIGH SEVERITY: Security Command Center flagged Cloud SQL instance exposing Public IPv4 with Authorized Network 0.0.0.0/0 and static password!",
    topology: {
      primary: { status: "🟢 PRIMARY (Zone A)", ok: true },
      standby: { status: "🟢 STANDBY (Zone B)", ok: true },
      replica: { status: "🟢 READ REPLICA", ok: true },
      proxy: { status: "🚨 PUBLIC 0.0.0.0/0 EXPOSED!", ok: false },
    },
    choices: [
      {
        label: "Remove 0.0.0.0/0, switch to Private IP (VPC peering/PSC) + Cloud SQL Auth Proxy with IAM Database Authentication",
        correct: true,
        explain: "Removing 0.0.0.0/0 closes the broad allowlist. Private IP provides the network path, the proxy encrypts traffic to Cloud SQL with TLS, and IAM database authentication replaces the static password with short-lived tokens.",
      },
      {
        label: "Keep 0.0.0.0/0 open but change the PostgreSQL port from 5432 to 15432",
        correct: false,
        explain: "Security by obscurity (changing ports) does not stop internet scanners or credential stuffing.",
      },
      {
        label: "Keep 0.0.0.0/0 and commit the SSL client key into the public GitHub repo",
        correct: false,
        explain: "Committing SSL private keys to Git exposes the database to anyone with repo access.",
      },
      {
        label: "Promote the Read Replica because replicas cannot be attacked",
        correct: false,
        explain: "Promoting a replica does not fix the misconfigured network firewall.",
      },
    ],
  },
  {
    title: "Human Error: Junior Admin Ran DROP TABLE student_grades in Prod!",
    alert: "SEV-1 DATA LOSS: Accidental DROP TABLE executed at 14:32:10 UTC! Notice: Regional HA immediately replicated the DROP to the Zone B Standby!",
    topology: {
      primary: { status: "💥 TABLE DROPPED (14:32:10)", ok: false },
      standby: { status: "💥 DROP REPLICATED SYNC!", ok: false },
      replica: { status: "💥 DROP REPLICATED ASYNC!", ok: false },
      proxy: { status: "🟢 PITR BINLOGS INTACT", ok: true },
    },
    choices: [
      {
        label: "Run Point-in-Time Recovery (PITR) using automated backups + binary logs to clone the DB to 14:32:05 UTC",
        correct: true,
        explain: "HA failover cannot undo a logical DROP TABLE (because synchronous replication copies the DROP immediately!). Point-in-Time Recovery (PITR) replays binary logs up to the exact second before the mistake!",
      },
      {
        label: "Trigger Regional HA failover to the Zone B Standby instance",
        correct: false,
        explain: "Trap! Synchronous replication already mirrored the DROP TABLE statement onto the Zone B Standby milliseconds after it ran!",
      },
      {
        label: "Restart the Cloud SQL Auth Proxy container",
        correct: false,
        explain: "Restarting the connection proxy cannot recover dropped database tables.",
      },
      {
        label: "Add 3 more Read Replicas to reconstruct the missing rows",
        correct: false,
        explain: "New Read Replicas clone the current state (where the table is already dropped).",
      },
    ],
  },
  {
    title: "Serverless Connection Storm: 200 Cloud Run Instances Exhaust max_connections",
    alert: "ERROR: FATAL: remaining connection slots are reserved for superuser! 200 autoscaled Cloud Run instances opened 5 connections each (1,000 > 400 max_connections).",
    topology: {
      primary: { status: "⚠️ 400/400 CONNS EXHAUSTED", ok: false },
      standby: { status: "🟢 STANDBY (Zone B)", ok: true },
      replica: { status: "🟢 READ REPLICA", ok: true },
      proxy: { status: "⚠️ 1,000 UNPOOLED CONNS!", ok: false },
    },
    choices: [
      {
        label: "Configure connection pooling (PgBouncer / SQLAlchemy pool sizing) + cap Cloud Run --max-instances with Cloud SQL Auth Proxy",
        correct: true,
        explain: "Combining application/PgBouncer connection pooling with bounded Cloud Run --max-instances prevents serverless bursts from exhausting Cloud SQL max_connections!",
      },
      {
        label: "Set max_connections = 9999999 on a tiny db-f1-micro instance",
        correct: false,
        explain: "Each idle PostgreSQL/MySQL connection consumes RAM; unbounded connections on a small instance cause immediate OOM crashes!",
      },
      {
        label: "Open a brand-new database connection on every single HTTP request without closing it",
        correct: false,
        explain: "Leaking unclosed connections per request is the #1 cause of connection exhaustion in serverless apps.",
      },
      {
        label: "Delete the Regional HA Standby to double max_connections",
        correct: false,
        explain: "Removing HA standby does not increase primary RAM or connection limits.",
      },
    ],
  },
  {
    title: "Full Regional Disaster Drill: Entire asia-east2 Region Unreachable!",
    alert: "DR DRILL: Simulated regional black-swan outage takes down both Zone A and Zone B in asia-east2! Business continuity requires recovery in asia-southeast1 (Singapore).",
    topology: {
      primary: { status: "🔥 REGION DOWN (HK Zone A)", ok: false },
      standby: { status: "🔥 REGION DOWN (HK Zone B)", ok: false },
      replica: { status: "🟢 CROSS-REGION REPLICA (SG)", ok: true },
      proxy: { status: "🔄 READY TO RE-POINT DNS/VIP", ok: true },
    },
    choices: [
      {
        label: "Promote the Cross-Region Read Replica in asia-southeast1 to a standalone Primary instance and redirect traffic",
        correct: true,
        explain: "While Regional HA protects against single-zone failures within one region, promoting a Cross-Region Replica is the right architecture for full regional disaster recovery!",
      },
      {
        label: "Wait for Regional HA automatic failover inside asia-east2",
        correct: false,
        explain: "Regional HA only fails over between zones in the SAME region (asia-east2-a ↔ asia-east2-b); if the entire region is down, you need Cross-Region Replica promotion!",
      },
      {
        label: "Enable --cpu-boost on Cloud Run in Hong Kong",
        correct: false,
        explain: "Compute flags cannot restore a database in an unreachable region.",
      },
      {
        label: "Switch Cloud Storage bucket class from Standard to Archive",
        correct: false,
        explain: "Storage classes do not fail over relational database regions.",
      },
    ],
  },
];

export function startCloudSqlHa(container, gameMeta, helpers = {}) {
  const playSfx = helpers.playSfx || (() => {});
  const escapeHtml = helpers.escapeHtml || fallbackEscapeHtml;
  const recordFinish = helpers.recordFinish || (() => {});

  const rounds = shuffleCopy(CLOUDSQL_INCIDENTS);
  let rIdx = 0;
  let score = 0;
  let combo = 1;
  let resolvedCount = 0;
  let roundStart = performance.now();
  let locked = false;
  let ended = false;
  let curChoices = [];

  container.innerHTML = `
    <div class="mg-hud-bar">
      <span class="mg-pill">🛡️ Incident: <strong id="mg-sql-round">1 / ${rounds.length}</strong></span>
      <span class="mg-pill">⭐ Score: <strong id="mg-sql-score">0</strong></span>
      <span class="mg-pill">🔥 Streak: <strong id="mg-sql-combo">x1</strong></span>
      <span class="mg-pill">✅ Resolved: <strong id="mg-sql-ok">0 / ${rounds.length}</strong></span>
    </div>
    <div id="mg-sql-topo" style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; margin-bottom:10px;"></div>
    <div id="mg-sql-card" class="mg-iam-card" style="margin-bottom:10px; gap:6px;"></div>
    <div id="mg-sql-feedback" class="mg-feedback-banner">Diagnose the live Cloud SQL cluster topology and select the right SRE remediation (keys 1–4)!</div>
    <div id="mg-sql-choices" class="mg-bq-options" style="grid-template-columns:1fr;"></div>
  `;

  const elRound = container.querySelector("#mg-sql-round");
  const elScore = container.querySelector("#mg-sql-score");
  const elCombo = container.querySelector("#mg-sql-combo");
  const elOk = container.querySelector("#mg-sql-ok");
  const elTopo = container.querySelector("#mg-sql-topo");
  const elCard = container.querySelector("#mg-sql-card");
  const elFeedback = container.querySelector("#mg-sql-feedback");
  const elChoices = container.querySelector("#mg-sql-choices");

  const renderTopology = (topo, allHealed = false) => {
    const nodes = [
      { title: "Primary DB (Zone A)", icon: "🗄️", data: topo.primary },
      { title: "HA Standby (Zone B)", icon: "🛡️", data: topo.standby },
      { title: "Read Replica Pool", icon: "📖", data: topo.replica },
      { title: "Auth Proxy / Guard", icon: "🔐", data: topo.proxy },
    ];
    elTopo.innerHTML = nodes.map((n) => {
      const ok = allHealed || n.data.ok;
      const border = ok ? "#22c55e" : "#ef4444";
      const bg = ok ? "rgba(22, 163, 74, 0.16)" : "rgba(220, 38, 38, 0.22)";
      const statusText = allHealed ? "✅ HEALTHY / SLA OK" : n.data.status;
      return `
        <div style="padding:8px 10px; border-radius:8px; border:1.5px solid ${border}; background:${bg}; display:flex; flex-direction:column; gap:4px;">
          <div style="font-size:11px; font-weight:800; color:#f8fafc;">${n.icon} ${escapeHtml(n.title)}</div>
          <div style="font-size:10.5px; font-weight:700; color:${ok ? "#86efac" : "#fecaca"};">${escapeHtml(statusText)}</div>
        </div>
      `;
    }).join("");
  };

  const loadRound = () => {
    const rd = rounds[rIdx];
    locked = false;
    roundStart = performance.now();
    curChoices = shuffleCopy(rd.choices);

    elRound.textContent = `${rIdx + 1} / ${rounds.length}`;
    elScore.textContent = String(score);
    elCombo.textContent = `x${combo}`;
    elOk.textContent = `${resolvedCount} / ${rounds.length}`;

    renderTopology(rd.topology, false);

    elCard.innerHTML = `
      <div class="mg-iam-stamp-top">CLOUD SQL SRE PAGER · INCIDENT #${rIdx + 1}</div>
      <div style="font-size:14px; font-weight:800; color:#f8fafc;">🚨 ${escapeHtml(rd.title)}</div>
      <div style="font-size:12px; color:#fecaca; font-family:var(--font-mono); background:rgba(2,6,23,0.65); padding:6px 8px; border-radius:6px; border:1px solid rgba(248,113,113,0.35);">
        ${escapeHtml(rd.alert)}
      </div>
    `;

    elFeedback.className = "mg-feedback-banner";
    elFeedback.textContent = "Press 1–4 or click the best Cloud SQL architecture action:";

    elChoices.innerHTML = curChoices.map((ch, idx) => `
      <button class="mg-bq-opt" data-sql="${idx}" type="button">
        <kbd>${idx + 1}</kbd> ${escapeHtml(ch.label)}
      </button>
    `).join("");

    elChoices.querySelectorAll("[data-sql]").forEach((btn) => {
      btn.addEventListener("click", () => pickChoice(Number(btn.dataset.sql)));
    });
  };

  const pickChoice = (idx) => {
    if (ended || locked || idx < 0 || idx >= curChoices.length) return;
    locked = true;
    const rd = rounds[rIdx];
    const picked = curChoices[idx];
    const btns = Array.from(elChoices.querySelectorAll("[data-sql]"));

    btns.forEach((b, i) => {
      b.disabled = true;
      if (curChoices[i].correct) b.classList.add("is-picked-good");
      else if (i === idx) b.classList.add("is-picked-bad");
    });

    if (picked.correct) {
      resolvedCount++;
      const elapsedSec = (performance.now() - roundStart) / 1000;
      const speedBonus = Math.max(0, Math.round(45 - elapsedSec * 3));
      const pts = 140 * Math.min(3, combo) + speedBonus;
      score += pts;
      combo = Math.min(4, combo + 1);
      playSfx("score", { streak: combo });
      renderTopology(rd.topology, true);
      elFeedback.className = "mg-feedback-banner is-ok";
      elFeedback.textContent = `✅ Incident Resolved (+${pts} pts)! ${picked.explain}`;
    } else {
      combo = 1;
      score = Math.max(0, score - 25);
      playSfx("error");
      elFeedback.className = "mg-feedback-banner is-err";
      elFeedback.textContent = `❌ Outage Prolonged (-25 pts)! ${picked.explain}`;
    }

    elScore.textContent = String(score);
    elCombo.textContent = `x${combo}`;
    elOk.textContent = `${resolvedCount} / ${rounds.length}`;

    setTimeout(() => {
      if (ended) return;
      rIdx++;
      if (rIdx >= rounds.length) {
        ended = true;
        recordFinish(
          gameMeta,
          score,
          "In Cloud SQL, use Regional HA (synchronous Zone B standby) for zero-RPO zonal failover, Read Replicas to offload analytics SELECT storms, PITR binary logs to recover from accidental DROP TABLEs, and Cloud SQL Auth Proxy + Private IP for zero-trust security!",
          `DB Incidents Resolved: ${resolvedCount} / ${rounds.length}`
        );
      } else {
        loadRound();
      }
    }, 1250);
  };

  const onKeyDown = (e) => {
    if (e.key >= "1" && e.key <= "4") {
      e.preventDefault();
      pickChoice(Number(e.key) - 1);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  loadRound();

  return () => {
    ended = true;
    window.removeEventListener("keydown", onKeyDown);
  };
}

export const INFRA_MINIGAME_RUNNERS = Object.freeze({
  cloudrun_scaler: startCloudRunScaler,
  gcs_lifecycle: startGcsLifecycle,
  cloudsql_ha: startCloudSqlHa,
});
