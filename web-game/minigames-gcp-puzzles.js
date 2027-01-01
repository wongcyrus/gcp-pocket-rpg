export const PUZZLE_MINIGAMES_CATALOG = Object.freeze([
  {
    id: "cloud_pairs",
    category: "gcp",
    title: "Cloud Pairs",
    zhTitle: "雲端服務記憶配對",
    icon: "🧩",
    gcpIcon: "./assets/gcp-icons/gcp-cloud.svg",
    badge: "GCP · Memory",
    roomHint: "G/F B001 · 9/F B940",
    defaultScene: "cloudstarter",
    defaultRoom: "B001",
    durationLabel: "6 Pairs",
    controlsHint: "Match a service (1–6) to a job (A–F). Click or use the keys.",
    description: "Study the board, hide the cards, then match six Google Cloud services to their jobs. Can you clear it without a miss?",
    thresholds: { S: 1040, A: 800, B: 400 },
  },
  {
    id: "cdn_cache",
    category: "gcp",
    title: "Cloud CDN Cache Dash",
    zhTitle: "雲端快取調度挑戰",
    icon: "⚡",
    gcpIcon: "./assets/gcp-icons/cdn.svg",
    badge: "Cloud CDN · Strategy",
    roomHint: "2/F Deck · 8/F LW897",
    defaultScene: "floor_2f",
    defaultRoom: "2/F Deck",
    durationLabel: "20 Requests",
    controlsHint: "Click a slot or press 1–3 to replace its file. Keep files needed soon!",
    description: "Run a tiny edge cache for the campus festival. Look five requests ahead and turn three slots into a streak of cache hits.",
    thresholds: { S: 1000, A: 800, B: 500 },
  },
]);

function bindKeys(container) {
  const onKey = (event) => {
    if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toUpperCase();
    if (!/^[1-6A-F]$/.test(key)) return;
    const button = container.querySelector(`[data-key="${key}"]:enabled`);
    if (button) {
      event.preventDefault();
      button.click();
    }
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}

const SERVICES = [
  ["storage", "Cloud Storage", "Store objects in buckets"],
  ["bigquery", "BigQuery", "Run SQL on a data warehouse"],
  ["pubsub", "Pub/Sub", "Publish messages to topics"],
  ["dns", "Cloud DNS", "Host DNS zones"],
  ["scheduler", "Cloud Scheduler", "Trigger jobs on a cron schedule"],
  ["secretmanager", "Secret Manager", "Store versioned secrets"],
  ["logging", "Cloud Logging", "Search application logs"],
  ["artifactregistry", "Artifact Registry", "Store container images"],
  ["cloudbuild", "Cloud Build", "Build images from source"],
  ["gke", "GKE", "Manage Kubernetes clusters"],
  ["compute", "Compute Engine", "Launch virtual machines"],
  ["firestore", "Firestore", "Sync NoSQL documents"],
].map(([icon, service, job]) => ({ icon, service, job }));

export function createPairBoard(shuffleCopy) {
  const deck = shuffleCopy(SERVICES).slice(0, 6);
  const cards = [...deck, ...shuffleCopy(deck)];
  const matched = new Set();
  let picks = [];
  let misses = 0;

  return {
    cards,
    matched,
    get misses() { return misses; },
    get score() { return Math.max(0, 1200 - 80 * misses); },
    isUp(i) { return matched.has(i) || picks.includes(i); },
    canPick(i) {
      return !!cards[i] && !matched.has(i) && (picks.length !== 1 || (i < 6) !== (picks[0] < 6));
    },
    pick(i) {
      if (!this.canPick(i)) return;
      if (picks.length === 2) picks = [];
      picks.push(i);
      if (picks.length === 1) return "first";
      if (cards[picks[0]] !== cards[i]) {
        misses++;
        return "miss";
      }
      for (const index of picks) matched.add(index);
      return "match";
    },
  };
}

function startCloudPairs(container, game, { shuffleCopy, playSfx, recordFinish }) {
  const board = createPairBoard(shuffleCopy);
  const keys = "123456ABCDEF";
  container.innerHTML = `
    <div class="mg-hud-bar">
      <span class="mg-pill">Pairs <strong data-pairs>0 / 6</strong></span>
      <span class="mg-pill">Score <strong data-score>${board.score}</strong></span>
      <button class="btn btn-primary" type="button" data-start>Hide cards &amp; play</button>
    </div>
    <div class="mg-feedback-banner" role="status">Study both rows. When ready, hide the cards. Each miss costs 80 points.</div>
    <div class="mg-puzzle-label">Services · 1–6</div>
    <div class="mg-pair-grid"></div>
    <div class="mg-puzzle-label">Jobs · A–F</div>
    <div class="mg-pair-grid"></div>`;
  const start = container.querySelector("[data-start]");
  const grids = container.querySelectorAll(".mg-pair-grid");
  const feedback = container.querySelector('[role="status"]');
  const buttons = board.cards.map((card, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mg-puzzle-tile";
    button.dataset.key = keys[i];
    button.addEventListener("click", () => {
      const result = board.pick(i);
      if (!result) return;
      if (board.matched.size === board.cards.length) {
        recordFinish(game, board.score,
          `${card.service} was your last match: ${card.job}. Try a new mix of services on your next run.`,
          `6 pairs · ${board.misses} misses${board.misses === 0 ? " · Perfect recall!" : ""}`);
        return;
      }
      if (result === "match") playSfx("score", { streak: board.matched.size / 2 });
      else playSfx(result === "miss" ? "error" : "flip");
      feedback.className = `mg-feedback-banner ${result === "match" ? "is-ok" : result === "miss" ? "is-err" : ""}`;
      feedback.textContent = result === "match" ? `Matched! ${card.service} · ${card.job}`
        : result === "miss" ? "Not a pair. Remember their positions and pick again."
          : i < 6 ? `${card.service} — find its job.` : `${card.job} — find the service.`;
      render();
      const next = (result === "first" && i < 6) ? grids[1] : grids[0];
      next.querySelector("button:enabled")?.focus({ preventScroll: true });
    });
    grids[i < 6 ? 0 : 1].append(button);
    return button;
  });

  function render() {
    container.querySelector("[data-pairs]").textContent = `${board.matched.size / 2} / 6`;
    container.querySelector("[data-score]").textContent = board.score;
    buttons.forEach((button, i) => {
      const card = board.cards[i];
      const matched = board.matched.has(i);
      const up = !start.hidden || board.isUp(i);
      button.disabled = !start.hidden || !board.canPick(i);
      button.classList.toggle("is-up", up);
      button.classList.toggle("is-matched", matched);
      const icon = up && i < 6 ? `<img src="./assets/gcp-icons/${card.icon}.svg" alt="">` : "";
      button.innerHTML = `<kbd>${keys[i]}${matched ? " ✓" : ""}</kbd>${icon}
        <span>${up ? (i < 6 ? card.service : card.job) : "?"}</span>`;
    });
  }
  start.addEventListener("click", () => {
    start.hidden = true;
    feedback.textContent = "Pick one service and one job. You can start on either side.";
    playSfx("flip");
    render();
    buttons[0].focus({ preventScroll: true });
  });
  render();
  start.focus();
  return bindKeys(container);
}

const FILES = { Logo: "🎨", Song: "🎵", Map: "🗺️", Video: "🎬", Photo: "📸" };

export function createCacheRun(shuffleCopy) {
  const files = Object.keys(FILES);
  const requests = [];
  for (let wave = 0; wave < 4; wave++) {
    const burst = shuffleCopy(files);
    if (burst[0] === requests.at(-1)) [burst[0], burst[1]] = [burst[1], burst[0]];
    requests.push(...burst);
  }
  const slots = shuffleCopy(files.filter((file) => file !== requests[0])).slice(0, 3);
  return { requests, slots, cursor: 0, hits: 0 };
}

export function fillCacheSlot(run, slot) {
  const { requests, cursor } = run;
  if (!run.slots[slot] || cursor >= requests.length) return run;
  const slots = [...run.slots];
  slots[slot] = requests[cursor];
  let next = cursor + 1;
  while (next < requests.length && slots.includes(requests[next])) next++;
  return { requests, slots, cursor: next, hits: run.hits + next - cursor - 1 };
}

function startCacheDash(container, game, { shuffleCopy, playSfx, recordFinish }) {
  let run = createCacheRun(shuffleCopy);
  const tile = (file) => `<span aria-hidden="true">${FILES[file]}</span>${file}`;
  container.innerHTML = `
    <div class="mg-hud-bar">
      <span class="mg-pill">Request <strong data-request></strong></span>
      <span class="mg-pill">Hits <strong data-hits>0</strong></span>
      <span class="mg-pill">Score <strong data-score>0</strong></span>
    </div>
    <div class="mg-cache-lane">
      <div><div class="mg-puzzle-label">Miss</div><div data-current></div></div>
      <div><div class="mg-puzzle-label">Up next →</div><div data-queue></div></div>
    </div>
    <div class="mg-puzzle-label">Edge cache · choose a file to evict</div>
    <div class="mg-cache-slots">
      ${[1, 2, 3].map((key) => `<button type="button" class="mg-puzzle-tile" data-key="${key}"></button>`).join("")}
    </div>
    <div class="mg-feedback-banner" role="status">Swap in the missing file. Hits play automatically for +100 each. Try to keep the next few files.</div>
    <div class="mg-cache-trail" aria-label="Request history">${"<span>·</span>".repeat(run.requests.length)}</div>
    <p class="mg-cache-note">✓ Hit · ↓ Origin fetch · Puzzle rules: three slots, no expiry. Cloud CDN manages real cache evictions for you.</p>`;
  const buttons = container.querySelectorAll("[data-key]");
  const trail = container.querySelectorAll(".mg-cache-trail span");
  const feedback = container.querySelector('[role="status"]');

  function render() {
    container.querySelector("[data-request]").textContent = `${run.cursor + 1} / ${run.requests.length}`;
    container.querySelector("[data-hits]").textContent = run.hits;
    container.querySelector("[data-score]").textContent = run.hits * 100;
    container.querySelector("[data-current]").innerHTML = `<div>${tile(run.requests[run.cursor])}</div>`;
    const upcoming = run.requests.slice(run.cursor + 1, run.cursor + 6);
    container.querySelector("[data-queue]").innerHTML = upcoming.map((file) => `<div>${tile(file)}</div>`).join("") || "Final request";
    buttons.forEach((button, i) => {
      button.innerHTML = `<kbd>${i + 1} · Evict</kbd>${tile(run.slots[i])}`;
    });
  }

  buttons.forEach((button, i) => button.addEventListener("click", () => {
    const prev = run;
    run = fillCacheSlot(prev, i);
    const streak = run.hits - prev.hits;
    if (run.cursor === run.requests.length) {
      recordFinish(game, run.hits * 100,
        "A fresh, cacheable response at the edge can serve repeat requests without another trip to the origin.",
        `${run.hits} hits · ${run.cursor - run.hits} origin fetches · ${run.hits * 5}% hit rate`);
      return;
    }
    for (let j = prev.cursor; j < run.cursor; j++) {
      trail[j].textContent = j === prev.cursor ? "↓" : "✓";
      trail[j].className = j === prev.cursor ? "is-fetch" : "is-hit";
    }
    playSfx("packet", { hits: streak });
    feedback.className = `mg-feedback-banner${streak ? " is-ok" : ""}`;
    feedback.textContent = `Fetched ${run.slots[i]} in place of ${prev.slots[i]}. ` +
      (streak ? `${streak} hit${streak === 1 ? "" : "s"} in a row! +${streak * 100}` : "Another miss. Evict a file you won't need soon.");
    render();
  }));
  render();
  buttons[0].focus();
  return bindKeys(container);
}

export const PUZZLE_MINIGAME_RUNNERS = Object.freeze({
  cloud_pairs: startCloudPairs,
  cdn_cache: startCacheDash,
});
