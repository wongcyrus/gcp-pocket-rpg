import { isSafeHttpUrl, csvSafeCell as csvSafe, paginateRows } from "./utils.js";
import { roomEndpoint } from "./campus-room.js";
import { createAuthSession, refreshFirebaseToken } from "./auth-session.js";

(() => {
  "use strict";

  const API_BASE = (window.POCKET_RPG_API_BASE || "").replace(/\/+$/, "");
  const roomConfigured = !!roomEndpoint(window.POCKET_RPG_ROOM_URL);
  const authSession = createAuthSession();
  let roomRevision = 0;
  let roomActionPending = false;
  let campusRoomState = { open: false, ends_at: 0, mode: "closed" };

  const state = {
    authConfig: { auth_mode: "firebase", api_key: "" },
    idToken: sessionStorage.getItem("gcp_rpg_id_token") || "",
    refreshToken: sessionStorage.getItem("gcp_rpg_refresh_token") || "",
    email: sessionStorage.getItem("gcp_rpg_trainer_email") || "",
    devUser: localStorage.getItem("gcp_rpg_admin_dev_user") || "admin-local",
    activeTab: "grades",
    gradesRows: [],
    gradesDetailed: false,
    gradesPage: 1,
    gradesPageSize: 50,
    oralRows: [],
    oralPage: 1,
    oralPageSize: 50,
    geminiSpendRows: [],
    geminiSpendMeta: { total_calls: 0, total_tokens: 0, total_cost_usd: 0, active_model: "gemini-decision-2" },
    trialsRows: [],
    trialsPage: 1,
    trialsPageSize: 50,
    configData: null,
    students: [],
    studentsPage: 1,
    studentsPageSize: 50,
    auditItems: [],
  };

  function renderPager(containerId, pageInfo, onPageChange, onPageSizeChange) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (pageInfo.total === 0) {
      el.innerHTML = '<span class="muted-text">0 records</span>';
      return;
    }
    const sizeOpts = [25, 50, 100, 250]
      .map(
        (n) =>
          `<option value="${n}" ${pageInfo.pageSize === n ? "selected" : ""}>${n}</option>`
      )
      .join("");
    const atFirst = pageInfo.page <= 1;
    const atLast = pageInfo.page >= pageInfo.totalPages;
    el.innerHTML = `
      <span>Showing <strong>${pageInfo.start}–${pageInfo.end}</strong> of <strong>${pageInfo.total}</strong> rows</span>
      <div class="pager-controls">
        <label class="pager-size-label">Rows/page <select class="pager-size-select">${sizeOpts}</select></label>
        <button type="button" class="btn btn-sm btn-secondary" data-page="1" ${atFirst ? "disabled" : ""}>« First</button>
        <button type="button" class="btn btn-sm btn-secondary" data-page="${pageInfo.page - 1}" ${atFirst ? "disabled" : ""}>‹ Prev</button>
        <span class="pager-status">Page ${pageInfo.page} / ${pageInfo.totalPages}</span>
        <button type="button" class="btn btn-sm btn-secondary" data-page="${pageInfo.page + 1}" ${atLast ? "disabled" : ""}>Next ›</button>
        <button type="button" class="btn btn-sm btn-secondary" data-page="${pageInfo.totalPages}" ${atLast ? "disabled" : ""}>Last »</button>
      </div>`;
    el.querySelectorAll("button[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = Number(btn.dataset.page);
        if (Number.isFinite(next) && next !== pageInfo.page) onPageChange(next);
      });
    });
    const sel = el.querySelector(".pager-size-select");
    if (sel) {
      sel.addEventListener("change", () => {
        onPageSizeChange(Number(sel.value) || 50);
      });
    }
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isLocalAuth() {
    return state.authConfig.auth_mode === "local";
  }

  function setAuthBanner(kind, msg) {
    const el = document.getElementById("admin-auth-banner");
    el.className = `banner banner-${kind}`;
    el.textContent = msg;
  }

  let toastTimer = null;
  function showToast(kind, msg) {
    const el = document.getElementById("admin-toast");
    el.className = `banner banner-${kind}`;
    el.textContent = msg;
    el.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 5000);
  }

  function buildAuthHeaders(extra = {}) {
    const headers = { "Content-Type": "application/json", ...extra };
    if (isLocalAuth()) {
      if (state.devUser) headers["X-Dev-User"] = state.devUser;
    } else if (state.idToken) {
      headers["Authorization"] = `Bearer ${state.idToken}`;
    }
    return headers;
  }

  async function apiFetch(path, options = {}, _retried = false, session = authSession.signal) {
    session.throwIfAborted();
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: buildAuthHeaders(options.headers || {}),
    });
    session.throwIfAborted();
    if (res.status === 401 && !_retried && !isLocalAuth() && state.refreshToken) {
      const ok = await refreshFirebaseToken(state, session);
      session.throwIfAborted();
      if (ok) return apiFetch(path, options, true, session);
    }
    const text = await res.text();
    session.throwIfAborted();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { detail: text };
    }
    if (!res.ok) {
      const err = new Error(data.detail || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function fetchAuthConfig() {
    const res = await fetch(`${API_BASE}/api/auth/config`);
    if (!res.ok) throw new Error(`Auth config unavailable (${res.status})`);
    const data = await res.json();
    state.authConfig = {
      auth_mode: data.auth_mode || "firebase",
      api_key: data.api_key || "",
    };
    const local = isLocalAuth();
    document.getElementById("field-admin-email").classList.toggle("hidden", local);
    document.getElementById("field-admin-password").classList.toggle("hidden", local);
    document.getElementById("input-admin-email").required = !local;
    document.getElementById("input-admin-password").required = !local;
    document.getElementById("field-admin-devuser").classList.toggle("hidden", !local);
    document.getElementById("input-admin-devuser").value = state.devUser;
  }

  async function signInFirebase(email, password) {
    const session = authSession.change();
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
      state.authConfig.api_key
    )}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    const data = await res.json();
    session.throwIfAborted();
    if (!res.ok) {
      throw new Error((data.error && data.error.message) || `Sign-in failed (${res.status})`);
    }
    authSession.change();
    state.idToken = data.idToken || "";
    state.refreshToken = data.refreshToken || "";
    state.email = data.email || email;
    sessionStorage.setItem("gcp_rpg_id_token", state.idToken);
    sessionStorage.setItem("gcp_rpg_refresh_token", state.refreshToken);
    sessionStorage.setItem("gcp_rpg_trainer_email", state.email);
  }

  function showGate(msg, kind = "info") {
    roomRevision++;
    roomActionPending = false;
    document.getElementById("campus-room-admin").classList.add("hidden");
    document.getElementById("admin-auth-gate").classList.remove("hidden");
    document.getElementById("admin-dashboard").classList.add("hidden");
    document.getElementById("admin-user-pill").classList.add("hidden");
    document.getElementById("btn-admin-refresh").classList.add("hidden");
    document.getElementById("btn-admin-signout").classList.add("hidden");
    setAuthBanner(kind, msg);
  }

  function showDashboard(label) {
    document.getElementById("admin-auth-gate").classList.add("hidden");
    document.getElementById("admin-dashboard").classList.remove("hidden");
    const pill = document.getElementById("admin-user-pill");
    pill.textContent = `🛠 ${label}`;
    pill.classList.remove("hidden");
    document.getElementById("btn-admin-refresh").classList.remove("hidden");
    document.getElementById("btn-admin-signout").classList.remove("hidden");
  }

  function signOutAdmin() {
    authSession.change();
    state.idToken = "";
    state.refreshToken = "";
    state.email = "";
    sessionStorage.removeItem("gcp_rpg_id_token");
    sessionStorage.removeItem("gcp_rpg_refresh_token");
    sessionStorage.removeItem("gcp_rpg_trainer_email");
    showGate("Signed out. Sign in with an authorized instructor account.", "info");
  }

  async function verifyAdminAndLoad() {
    const me = await apiFetch("/api/auth/me");
    if (!me || !me.is_admin) {
      showGate(
        "Access denied (403): sign in with an authorized instructor account. Email-based access requires a verified email.",
        "error"
      );
      return false;
    }
    showDashboard(me.email || me.uid || "Admin");
    await loadAllActive(true);
    return true;
  }

  // --- KPI Overview ---
  async function loadOverview(refresh = false) {
    const data = await apiFetch(`/api/admin/overview?refresh=${refresh ? "true" : "false"}`);
    const c = data.counts || {};
    const f = data.flags || {};
    document.getElementById("kpi-trainers").textContent = String(c.total_trainers || 0);
    document.getElementById("kpi-projects").textContent = String(c.connected_projects || 0);
    document.getElementById("kpi-locks").textContent = String(c.active_locks || 0);
    document.getElementById("kpi-caught").textContent = String(c.total_caught_marks || 0);
    const oralKpi = document.getElementById("kpi-oral-passed");
    if (oralKpi) oralKpi.textContent = String(c.total_oral_passed || 0);
    const conceptsKpi = document.getElementById("kpi-concepts-spoken");
    if (conceptsKpi) conceptsKpi.textContent = String(c.total_concepts_spoken || 0);
    const arcadeKpi = document.getElementById("kpi-arcade-passed");
    if (arcadeKpi) arcadeKpi.textContent = String(c.total_arcade_passed || 0);
    const spendKpi = document.getElementById("kpi-gemini-spend");
    if (spendKpi) spendKpi.textContent = `$${Number(c.total_gemini_cost_usd || 0).toFixed(4)}`;
    const spendMeta = document.getElementById("kpi-gemini-meta");
    if (spendMeta) {
      spendMeta.textContent = `${Number(c.total_gemini_calls || 0)} calls · ${Number(c.total_gemini_tokens || 0).toLocaleString()} tok`;
    }
    document.getElementById("kpi-trials").textContent = `${c.passed_trials || 0} / ${c.failed_trials || 0}`;
    document.getElementById("kpi-games").textContent = `${c.enabled_games || 0} / ${c.total_games || 0}`;

    const pills = [];
    pills.push(f.exam_mode ? '<span class="pill pill-blue">Exam Mode</span>' : '<span class="pill pill-green">RPG Mode</span>');
    if (f.submissions_paused) pills.push('<span class="pill pill-red">Paused</span>');
    if (f.allow_student_reset) pills.push('<span class="pill pill-amber">Self-Reset On</span>');
    document.getElementById("kpi-flags").innerHTML = pills.join(" ");
  }

  // --- Tab 1: Gradebook ---
  async function loadGrades(refresh = false) {
    const game = document.getElementById("filter-grade-game").value;
    const mode = document.getElementById("filter-grade-mode").value;
    const timeWeight = document.getElementById("filter-grade-time-weight").value || "0.25";
    const overall = mode === "overall";
    const detailed = mode === "detailed";
    const qs = new URLSearchParams({
      game,
      overall: String(overall),
      detailed: String(detailed),
      time_bonus_weight: timeWeight,
      refresh: String(refresh),
    });
    const data = await apiFetch(`/api/admin/grades?${qs.toString()}`);
    state.gradesRows = Array.isArray(data.rows) ? data.rows : [];
    state.gradesDetailed = Boolean(data.detailed);
    state.gradesPage = 1;

    const gameSel = document.getElementById("filter-grade-game");
    const prevVal = gameSel.value;
    const games = Array.isArray(data.games) ? data.games : [];
    gameSel.innerHTML = ['<option value="">All Games</option>']
      .concat(games.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`))
      .join("");
    if (games.includes(prevVal)) gameSel.value = prevVal;

    renderGradesTable();
  }

  function getFilteredGradeRows() {
    const q = (document.getElementById("filter-grade-search").value || "").trim().toLowerCase();
    const anomOnly = document.getElementById("filter-grade-anomalies").checked;
    return state.gradesRows.filter((r) => {
      if (anomOnly && !(Number(r.anomaly_count || 0) > 0 || Boolean(r.anomaly_flags))) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.trainer_email || "").toLowerCase().includes(q) ||
        String(r.user_id || "").toLowerCase().includes(q) ||
        String(r.gcp_project_id || "").toLowerCase().includes(q) ||
        String(r.task_id || "").toLowerCase().includes(q)
      );
    });
  }

  function renderGradesTable() {
    const allRows = getFilteredGradeRows();
    const pageInfo = paginateRows(allRows, state.gradesPage, state.gradesPageSize);
    state.gradesPage = pageInfo.page;
    const rows = pageInfo.items;
    const thead = document.getElementById("grades-thead");
    const tbody = document.getElementById("grades-tbody");
    document.getElementById("grades-meta").textContent = allRows.length
      ? `Showing ${pageInfo.start}–${pageInfo.end} of ${allRows.length} matched rows (${state.gradesRows.length} loaded · exports include all matched rows)`
      : `Showing 0 of ${state.gradesRows.length} rows`;

    if (state.gradesDetailed) {
      thead.innerHTML = `<tr>
        <th>Trainer</th><th>Game</th><th>Task</th><th>Status</th><th>Time Rank</th><th>Base / Bonus / Final</th>
        <th>Hint</th><th>Trials</th><th>Solve (s)</th><th>Flags</th><th>Completed</th>
      </tr>`;
      tbody.innerHTML = rows.length
        ? rows
            .map(
              (r) => `<tr>
                <td><div>${escapeHtml(r.trainer_email)}</div><div class="mono muted-text">${escapeHtml(r.gcp_project_id)}</div></td>
                <td class="mono">${escapeHtml(r.game)}</td>
                <td class="mono">${escapeHtml(r.task_id)}</td>
                <td>${r.passed ? '<span class="pill pill-green">Passed</span>' : '<span class="pill pill-red">Failed</span>'}</td>
                <td class="mono">${r.task_completion_rank ? `#${escapeHtml(r.task_completion_rank)} / ${escapeHtml(r.task_total_passers)}` : "-"}</td>
                <td class="mono">${escapeHtml(r.mark)} + ${escapeHtml(r.task_time_bonus)} = <strong>${escapeHtml(r.task_final_score)}</strong></td>
                <td>${r.hint_used ? '<span class="pill pill-amber">-50%</span>' : "No"}</td>
                <td class="mono">${escapeHtml(r.trials_used)}</td>
                <td class="mono">${escapeHtml(r.solve_duration_sec)}</td>
                <td>${r.anomaly_flags ? `<span class="pill pill-red">${escapeHtml(r.anomaly_flags)}</span>` : ""}</td>
                <td class="mono muted-text">${escapeHtml((r.completed_at || "").slice(0, 19).replace("T", " "))}</td>
              </tr>`
            )
            .join("")
        : '<tr><td colspan="11" class="muted-text">No grade records match the current filter.</td></tr>';
      renderPager(
        "grades-pager",
        pageInfo,
        (next) => {
          state.gradesPage = next;
          renderGradesTable();
        },
        (nextSize) => {
          state.gradesPageSize = nextSize;
          state.gradesPage = 1;
          renderGradesTable();
        }
      );
      return;
    }

    thead.innerHTML = `<tr>
      <th>Rank</th><th>Trainer</th><th>Game</th><th>Level &amp; Rank</th><th>Caught</th>
      <th>Base XP</th><th>Time Bonus</th><th>Final Score</th><th>Oral Quizzes</th><th>Concepts Spoken</th><th>🕹️ GCP Arcade</th><th>Avg Task Rank</th><th>Trials (P/F)</th><th>Hints</th><th>Flags</th>
    </tr>`;
    tbody.innerHTML = rows.length
      ? rows
          .map((r) => {
            const rankBadge = r.game_rank === 1
              ? '<span class="pill pill-amber">🥇 #1</span>'
              : r.game_rank === 2
                ? '<span class="pill pill-blue">🥈 #2</span>'
                : r.game_rank === 3
                  ? '<span class="pill pill-green">🥉 #3</span>'
                  : r.game_rank
                    ? `<span class="mono">#${escapeHtml(r.game_rank)}</span>`
                    : '<span class="muted-text">-</span>';
            const caughtTxt = r.total_tasks ? `${r.caught_count} / ${r.total_tasks} (${r.completion_pct}%)` : String(r.caught_count);
            const xpTxt = r.max_xp ? `${r.xp_earned} / ${r.max_xp}` : String(r.xp_earned);
            const oralCnt = Number(r.oral_passed_count || 0);
            const oralTxt = oralCnt > 0
              ? `<span class="pill pill-green">🎤 ${oralCnt}/24</span>${r.oral_avg_score !== "" && r.oral_avg_score != null ? ` <span class="mono muted-text">(${escapeHtml(r.oral_avg_score)}%)</span>` : ""}`
              : '<span class="muted-text">0/24</span>';
            const conceptsCnt = Number(r.concepts_spoken_count || 0);
            const conceptsTxt = conceptsCnt > 0
              ? `<span class="pill pill-green">📘 ${conceptsCnt}/101</span>`
              : '<span class="muted-text">0/101</span>';
            const arcadeCnt = Number(r.arcade_passed_count || 0);
            const arcadeTxt = arcadeCnt > 0
              ? `<span class="pill pill-green">🕹️ ${arcadeCnt}/16</span>`
              : '<span class="muted-text">0/16</span>';
            const avgRankTxt = r.avg_task_rank !== "" && r.avg_task_rank != null
              ? `#${escapeHtml(r.avg_task_rank)}${Number(r.first_to_complete_count || 0) > 0 ? ` <span class="pill pill-amber">${escapeHtml(r.first_to_complete_count)}&times;1st</span>` : ""}`
              : '<span class="muted-text">-</span>';
            const pCnt = Number(r.passed_trials || 0);
            const fCnt = Number(r.failed_trials || 0);
            const trialsHtml = (pCnt + fCnt) > 0
              ? `<span class="pill pill-green">${pCnt}P</span> <span class="pill ${fCnt > 0 ? "pill-red" : "pill-muted"}">${fCnt}F</span>`
              : '<span class="muted-text">0</span>';
            const flagPill = Number(r.anomaly_count || 0) > 0
              ? `<span class="pill pill-red" title="${escapeHtml(r.anomaly_flags)}">⚠ ${r.anomaly_count}</span>`
              : '<span class="muted-text">-</span>';
            return `<tr>
              <td class="mono">${rankBadge}</td>
              <td><div>${escapeHtml(r.trainer_email)}</div><div class="mono muted-text">${escapeHtml(r.gcp_project_id || r.user_id)}</div></td>
              <td class="mono">${escapeHtml(r.game)}</td>
              <td><span class="pill pill-blue">Lv.${escapeHtml(r.player_level)}</span> <span class="muted-text">${escapeHtml(r.trainer_rank)}</span></td>
              <td class="mono">${escapeHtml(caughtTxt)}</td>
              <td class="mono">${escapeHtml(xpTxt)}</td>
              <td class="mono">+${escapeHtml(r.time_bonus_marks || 0)}</td>
              <td class="mono"><strong>${escapeHtml(r.final_ranked_score || 0)}</strong></td>
              <td class="mono">${oralTxt}</td>
              <td class="mono">${conceptsTxt}</td>
              <td class="mono">${arcadeTxt}</td>
              <td class="mono">${avgRankTxt}</td>
              <td class="mono">${trialsHtml}</td>
              <td class="mono">${escapeHtml(r.hints_used)}</td>
              <td>${flagPill}</td>
            </tr>`;
          })
          .join("")
      : '<tr><td colspan="15" class="muted-text">No grade records match the current filter.</td></tr>';
    renderPager(
      "grades-pager",
      pageInfo,
      (next) => {
        state.gradesPage = next;
        renderGradesTable();
      },
      (nextSize) => {
        state.gradesPageSize = nextSize;
        state.gradesPage = 1;
        renderGradesTable();
      }
    );
  }

  async function apiFetchBlob(path, _retried = false, session = authSession.signal) {
    session.throwIfAborted();
    const res = await fetch(`${API_BASE}${path}`, {
      headers: buildAuthHeaders(),
    });
    session.throwIfAborted();
    if (res.status === 401 && !_retried && !isLocalAuth() && state.refreshToken) {
      const ok = await refreshFirebaseToken(state, session);
      session.throwIfAborted();
      if (ok) return apiFetchBlob(path, true, session);
    }
    if (!res.ok) {
      throw new Error(`Export failed (${res.status})`);
    }
    const blob = await res.blob();
    session.throwIfAborted();
    return blob;
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportServerXlsx() {
    const game = document.getElementById("filter-grade-game").value;
    const mode = document.getElementById("filter-grade-mode").value;
    const timeWeight = document.getElementById("filter-grade-time-weight").value || "0.25";
    const email = (document.getElementById("filter-grade-search").value || "").trim();
    const anomOnly = document.getElementById("filter-grade-anomalies").checked;
    const qs = new URLSearchParams({
      game,
      email,
      overall: String(mode === "overall"),
      anomalies_only: String(anomOnly),
      time_bonus_weight: timeWeight,
      format: "xlsx",
    });
    try {
      const blob = await apiFetchBlob(`/api/admin/grades?${qs.toString()}`);
      triggerDownload(
        `gcp_rpg_gradebook_${mode === "overall" ? "overall" : (game || "all")}.xlsx`,
        blob,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      showToast("success", "Downloaded 3-sheet Excel workbook (Final Grades, Per-Task Marks, All Trials & Forensics).");
    } catch (err) {
      showToast("error", err.message);
    }
  }

  function exportCurrentCsv() {
    const rows = getFilteredGradeRows();
    const cols = state.gradesDetailed
      ? ["trainer_email", "user_id", "gcp_project_id", "game", "task_id", "difficulty", "passed", "task_completion_rank", "task_total_passers", "mark", "full_marks", "task_time_bonus", "task_final_score", "hint_used", "trials_used", "solve_duration_sec", "anomaly_flags", "completed_at", "report_object"]
      : ["game_rank", "trainer_email", "user_id", "game", "player_level", "trainer_rank", "gcp_project_id", "historical_projects", "caught_count", "total_tasks", "completion_pct", "xp_earned", "max_xp", "time_bonus_marks", "final_ranked_score", "first_to_complete_count", "avg_task_rank", "score_pct", "first_try_aces", "total_trials", "passed_trials", "failed_trials", "pass_rate_pct", "hints_used", "oral_passed_count", "oral_avg_score", "concepts_spoken_count", "concepts_marks", "arcade_passed_count", "gemini_calls", "gemini_tokens", "gemini_cost_usd", "avg_solve_sec", "anomaly_count", "anomaly_flags", "first_completed_at", "last_completed_at"];
    const lines = [cols.join(",")];
    for (const r of rows) {
      lines.push(cols.map((c) => csvSafe(r[c])).join(","));
    }
    const mode = document.getElementById("filter-grade-mode").value;
    const game = document.getElementById("filter-grade-game").value || "all";
    triggerDownload(`gcp_rpg_grades_${mode}_${game}.csv`, lines.join("\n") + "\n", "text/csv;charset=utf-8");
    showToast("success", `Exported ${rows.length} rows to CSV.`);
  }

  async function exportServerDetailedCsv() {
    const game = document.getElementById("filter-grade-game").value;
    const timeWeight = document.getElementById("filter-grade-time-weight").value || "0.25";
    const qs = new URLSearchParams({ game, detailed: "true", time_bonus_weight: timeWeight, format: "csv" });
    const res = await fetch(`${API_BASE}/api/admin/grades?${qs.toString()}`, {
      headers: buildAuthHeaders(),
    });
    if (!res.ok) {
      showToast("error", `Detailed CSV export failed (${res.status})`);
      return;
    }
    const csvText = await res.text();
    triggerDownload(`gcp_rpg_detailed_${game || "all"}.csv`, csvText, "text/csv;charset=utf-8");
    showToast("success", "Downloaded detailed per-task CSV.");
  }

  function exportCurrentJson() {
    const rows = getFilteredGradeRows();
    const mode = document.getElementById("filter-grade-mode").value;
    triggerDownload(`gcp_rpg_grades_${mode}.json`, JSON.stringify(rows, null, 2) + "\n", "application/json");
    showToast("success", `Exported ${rows.length} rows to JSON.`);
  }

  // --- Tab 1A: Oral Defense Marks & Gemini Spend ---
  async function loadOralMarks(refresh = false) {
    const passedOnly = document.getElementById("filter-oral-passed")?.checked || false;
    const epochVal = (document.getElementById("filter-oral-epoch")?.value || "").trim();
    const qs = new URLSearchParams({
      passed_only: String(passedOnly),
      refresh: String(refresh),
    });
    if (epochVal) qs.set("epoch", epochVal);
    const [data, spendData] = await Promise.all([
      apiFetch(`/api/admin/oral-marks?${qs.toString()}`),
      apiFetch(`/api/admin/gemini-spend?refresh=${refresh ? "true" : "false"}`).catch(() => null),
    ]);
    state.oralRows = Array.isArray(data.rows) ? data.rows : [];
    state.oralPage = 1;
    if (spendData) {
      state.geminiSpendRows = Array.isArray(spendData.rows) ? spendData.rows : [];
      state.geminiSpendMeta = {
        total_calls: Number(spendData.total_calls || 0),
        total_tokens: Number(spendData.total_tokens || 0),
        total_cost_usd: Number(spendData.total_cost_usd || 0),
        active_model: String(spendData.active_model || "gemini-decision-2"),
        pricing_source: String(spendData.pricing_source || "cloud-billing-api"),
        pricing_fetched_at: String(spendData.pricing_fetched_at || ""),
      };
    }
    renderGeminiSpendTable();
    renderOralMarksTable();
  }

  function renderGeminiSpendTable() {
    const summaryEl = document.getElementById("gemini-spend-summary");
    const tbody = document.getElementById("gemini-spend-tbody");
    const m = state.geminiSpendMeta || {};
    if (summaryEl) {
      const srcLabel = m.pricing_source || "cloud-billing-api";
      summaryEl.textContent = `Model: ${m.active_model || "gemini-decision-2"} · Pricing: ${srcLabel} · ${Number(m.total_calls || 0)} calls · ${Number(m.total_tokens || 0).toLocaleString()} tokens · $${Number(m.total_cost_usd || 0).toFixed(4)} USD`;
    }
    if (!tbody) return;
    const q = (document.getElementById("filter-oral-search")?.value || "").trim().toLowerCase();
    const rows = (state.geminiSpendRows || []).filter((r) => {
      if (!q) return true;
      return (
        String(r.trainer_email || "").toLowerCase().includes(q) ||
        String(r.user_id || "").toLowerCase().includes(q) ||
        String(r.gcp_project_id || "").toLowerCase().includes(q) ||
        String(r.models_used || "").toLowerCase().includes(q)
      );
    });
    tbody.innerHTML = rows.length
      ? rows
          .map(
            (r) => `<tr>
              <td><div>${escapeHtml(r.trainer_email)}</div><div class="mono muted-text">${escapeHtml(r.gcp_project_id || r.user_id)}</div></td>
              <td class="mono">${escapeHtml(r.gemini_calls)}</td>
              <td class="mono muted-text">${Number(r.input_tokens || 0).toLocaleString()} in / ${Number(r.output_tokens || 0).toLocaleString()} out</td>
              <td class="mono"><strong>${Number(r.total_tokens || 0).toLocaleString()}</strong></td>
              <td class="mono"><span class="pill pill-amber">$${Number(r.estimated_cost_usd || 0).toFixed(6)}</span></td>
              <td class="mono muted-text">${escapeHtml(r.models_used || "-")}</td>
              <td class="mono muted-text">${escapeHtml(String(r.last_call_at || "").slice(0, 19).replace("T", " "))}</td>
            </tr>`
          )
          .join("")
      : '<tr><td colspan="7" class="muted-text">No Vertex AI Gemini calls recorded yet (Stage 1 server-rubric fast-passes cost $0.00).</td></tr>';
  }

  function getFilteredOralRows() {
    const q = (document.getElementById("filter-oral-search")?.value || "").trim().toLowerCase();
    return state.oralRows.filter((r) => {
      if (!q) return true;
      return (
        String(r.trainer_email || "").toLowerCase().includes(q) ||
        String(r.user_id || "").toLowerCase().includes(q) ||
        String(r.slot_id || "").toLowerCase().includes(q) ||
        String(r.quiz_id || "").toLowerCase().includes(q) ||
        String(r.title || "").toLowerCase().includes(q) ||
        String(r.svc || "").toLowerCase().includes(q) ||
        String(r.question_prompt || "").toLowerCase().includes(q) ||
        String(r.transcript || "").toLowerCase().includes(q)
      );
    });
  }

  function renderOralMarksTable() {
    const allRows = getFilteredOralRows();
    const pageInfo = paginateRows(allRows, state.oralPage, state.oralPageSize);
    state.oralPage = pageInfo.page;
    const rows = pageInfo.items;
    const pCnt = allRows.filter((r) => r.passed).length;
    const metaEl = document.getElementById("oral-meta");
    if (metaEl) {
      metaEl.textContent = allRows.length
        ? `Showing ${pageInfo.start}–${pageInfo.end} of ${allRows.length} oral defense submission(s) (${pCnt} passed)`
        : "Showing 0 oral defense submissions";
    }
    const tbody = document.getElementById("oral-tbody");
    if (!tbody) return;
    tbody.innerHTML = rows.length
      ? rows
          .map((r) => {
            const modelName = String(r.gemini_model || "");
            const isDecisionModel =
              r.grader_mode === "gemini-decision-2" || modelName.startsWith("gemini-decision");
            const graderBadge =
              r.grader_mode === "server-rubric"
                ? '<span class="pill pill-green">⚡ Server Rubric</span>'
                : isDecisionModel
                  ? `<span class="pill pill-amber">🎯 ${escapeHtml(modelName || "gemini-decision-2")}</span>`
                  : r.grader_mode === "gemini-cloud-function"
                    ? '<span class="pill pill-amber">☁️ Server Gemini CF</span>'
                    : r.grader_mode === "gemma4-local"
                      ? '<span class="pill pill-blue">✨ Gemma 4 Local</span>'
                      : `<span class="pill pill-muted">${escapeHtml(r.grader_mode || "server-rubric")}</span>`;
            const costBadge =
              Number(r.gemini_cost_usd || 0) > 0 || Number(r.gemini_tokens || 0) > 0
                ? `<div style="margin-top:3px;"><span class="pill pill-amber" title="${escapeHtml(r.gemini_model || "gemini")}">💸 $${Number(r.gemini_cost_usd || 0).toFixed(5)} &middot; ${Number(r.gemini_tokens || 0)} tok</span></div>`
                : "";
            const roundBadge = `<span class="pill pill-muted">R${escapeHtml(r.oral_bank_epoch || 1)}</span>`;
            const promptHtml = r.question_prompt
              ? `<div class="muted-text" style="font-size:11px;margin-bottom:3px;"><strong>Q:</strong> ${escapeHtml(r.question_prompt)}</div>`
              : "";
            return `<tr>
              <td class="mono muted-text">${escapeHtml(String(r.completed_at || "").slice(0, 19).replace("T", " "))}<div>${roundBadge}</div></td>
              <td><div>${escapeHtml(r.trainer_email)}</div><div class="mono muted-text">${escapeHtml(r.gcp_project_id || r.user_id)}</div></td>
              <td><div><strong>${escapeHtml(r.title)}</strong></div><div class="mono muted-text">${escapeHtml(r.slot_id || r.quiz_id)} &rarr; ${escapeHtml(r.quiz_id)} (v${escapeHtml(r.question_version || 1)}) &middot; ${escapeHtml(r.svc)}</div></td>
              <td>${r.passed ? '<span class="pill pill-green">Passed</span>' : '<span class="pill pill-red">Retry</span>'} <strong class="mono">${escapeHtml(r.best_score)}/100</strong></td>
              <td><div class="mono">${escapeHtml(r.language)}</div>${graderBadge}${costBadge}</td>
              <td>${promptHtml}<div>“${escapeHtml(r.transcript)}”</div><div class="muted-text" style="font-size:11.5px;margin-top:3px;">${escapeHtml(r.feedback)}</div></td>
            </tr>`;
          })
          .join("")
      : '<tr><td colspan="6" class="muted-text">No oral defense records match the current filter.</td></tr>';
    renderPager(
      "oral-pager",
      pageInfo,
      (next) => {
        state.oralPage = next;
        renderOralMarksTable();
      },
      (nextSize) => {
        state.oralPageSize = nextSize;
        state.oralPage = 1;
        renderOralMarksTable();
      }
    );
  }

  async function exportOralXlsx() {
    const passedOnly = document.getElementById("filter-oral-passed")?.checked || false;
    const search = (document.getElementById("filter-oral-search")?.value || "").trim();
    const epochVal = (document.getElementById("filter-oral-epoch")?.value || "").trim();
    const qs = new URLSearchParams({ search, passed_only: String(passedOnly), format: "xlsx" });
    if (epochVal) qs.set("epoch", epochVal);
    try {
      const blob = await apiFetchBlob(`/api/admin/oral-marks?${qs.toString()}`);
      triggerDownload("gcp_rpg_oral_marks.xlsx", blob, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      showToast("success", "Downloaded Oral Defense Marks Excel workbook (.xlsx).");
    } catch (err) {
      showToast("error", err.message);
    }
  }

  async function exportOralCsv() {
    const passedOnly = document.getElementById("filter-oral-passed")?.checked || false;
    const search = (document.getElementById("filter-oral-search")?.value || "").trim();
    const epochVal = (document.getElementById("filter-oral-epoch")?.value || "").trim();
    const qs = new URLSearchParams({ search, passed_only: String(passedOnly), format: "csv" });
    if (epochVal) qs.set("epoch", epochVal);
    const res = await fetch(`${API_BASE}/api/admin/oral-marks?${qs.toString()}`, {
      headers: buildAuthHeaders(),
    });
    if (!res.ok) {
      showToast("error", `Oral Marks CSV export failed (${res.status})`);
      return;
    }
    const csvText = await res.text();
    triggerDownload("gcp_rpg_oral_marks.csv", csvText, "text/csv;charset=utf-8");
    showToast("success", "Downloaded Oral Defense Marks CSV.");
  }

  async function exportGeminiSpendXlsx() {
    const search = (document.getElementById("filter-oral-search")?.value || "").trim();
    const qs = new URLSearchParams({ search, format: "xlsx" });
    try {
      const blob = await apiFetchBlob(`/api/admin/gemini-spend?${qs.toString()}`);
      triggerDownload("gcp_rpg_gemini_spend.xlsx", blob, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      showToast("success", "Downloaded Per-Student Gemini Spend Excel workbook (.xlsx).");
    } catch (err) {
      showToast("error", err.message);
    }
  }

  async function exportGeminiSpendCsv() {
    const search = (document.getElementById("filter-oral-search")?.value || "").trim();
    const qs = new URLSearchParams({ search, format: "csv" });
    const res = await fetch(`${API_BASE}/api/admin/gemini-spend?${qs.toString()}`, {
      headers: buildAuthHeaders(),
    });
    if (!res.ok) {
      showToast("error", `Gemini Spend CSV export failed (${res.status})`);
      return;
    }
    const csvText = await res.text();
    triggerDownload("gcp_rpg_gemini_spend.csv", csvText, "text/csv;charset=utf-8");
    showToast("success", "Downloaded Per-Student Gemini Spend CSV.");
  }

  // --- Tab 1B: All Trials (Every Pass & Fail Attempt) ---
  async function loadTrials(refresh = false) {
    const game = document.getElementById("filter-trial-game").value;
    const outcome = document.getElementById("filter-trial-outcome").value;
    const flaggedOnly = document.getElementById("filter-trial-flagged").checked;
    const qs = new URLSearchParams({
      game,
      outcome,
      flagged_only: String(flaggedOnly),
      refresh: String(refresh),
      limit: "1000",
    });
    const data = await apiFetch(`/api/admin/trials?${qs.toString()}`);
    state.trialsRows = Array.isArray(data.rows) ? data.rows : [];
    state.trialsPage = 1;
    const gameSel = document.getElementById("filter-trial-game");
    const prevVal = gameSel.value;
    const games = Array.isArray(data.games) ? data.games : [];
    gameSel.innerHTML = ['<option value="">All Games</option>']
      .concat(games.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`))
      .join("");
    if (games.includes(prevVal)) gameSel.value = prevVal;
    renderTrialsTable();
  }

  function getFilteredTrialRows() {
    const q = (document.getElementById("filter-trial-search").value || "").trim().toLowerCase();
    return state.trialsRows.filter((r) => {
      if (!q) return true;
      return (
        String(r.trainer_email || "").toLowerCase().includes(q) ||
        String(r.user_id || "").toLowerCase().includes(q) ||
        String(r.gcp_project_id || "").toLowerCase().includes(q) ||
        String(r.task_id || "").toLowerCase().includes(q) ||
        String(r.forensic_flags || "").toLowerCase().includes(q) ||
        String(r.error_signature || "").toLowerCase().includes(q) ||
        String(r.error_summary || "").toLowerCase().includes(q)
      );
    });
  }

  function renderTrialsTable() {
    const allRows = getFilteredTrialRows();
    const pageInfo = paginateRows(allRows, state.trialsPage, state.trialsPageSize);
    state.trialsPage = pageInfo.page;
    const rows = pageInfo.items;
    const pCnt = allRows.filter((r) => r.outcome === "passed").length;
    const fCnt = allRows.filter((r) => r.outcome === "failed").length;
    const flgCnt = allRows.filter((r) => Boolean(r.forensic_flags)).length;
    document.getElementById("trials-meta").textContent = allRows.length
      ? `Showing ${pageInfo.start}–${pageInfo.end} of ${allRows.length} trial(s) — ${pCnt} passed, ${fCnt} failed, ${flgCnt} forensic-flagged`
      : "Showing 0 trial(s)";
    const tbody = document.getElementById("trials-tbody");
    tbody.innerHTML = rows.length
      ? rows
          .map((r) => {
            const pillCls =
              r.outcome === "passed"
                ? "pill-green"
                : r.outcome === "failed"
                  ? "pill-red"
                  : r.outcome === "setup_failed" || r.outcome === "ungraded"
                    ? "pill-amber"
                    : "pill-muted";
            const htmlLink = isSafeHttpUrl(r.report_url)
              ? `<a class="report-link" href="${escapeHtml(r.report_url)}" target="_blank" rel="noopener noreferrer">Pytest HTML ↗</a>`
              : "";
            const logLink = isSafeHttpUrl(r.log_url)
              ? `<a class="report-link" href="${escapeHtml(r.log_url)}" target="_blank" rel="noopener noreferrer">Raw .log ↗</a>`
              : "";
            const linksRow = [htmlLink, logLink].filter(Boolean).join(" &middot; ");
            const errPreview = r.error_summary
              ? `<div class="muted-text mono">${escapeHtml(String(r.error_summary).slice(0, 180))}</div>`
              : "";
            const flagsHtml = r.forensic_flags
              ? String(r.forensic_flags)
                  .split(";")
                  .filter(Boolean)
                  .map((f) => `<span class="pill pill-red">${escapeHtml(f)}</span>`)
                  .join(" ")
              : '<span class="muted-text">-</span>';
            const telBits = [];
            if (r.solve_duration_sec !== "" && r.solve_duration_sec != null) telBits.push(`⏱ ${r.solve_duration_sec}s`);
            if (Number(r.brief_copy_chars || 0) > 0) telBits.push(`📋 ${r.brief_copy_chars}ch`);
            if (Number(r.tab_switches || 0) > 0) telBits.push(`⇄ ${r.tab_switches}`);
            if (Number(r.console_link_clicks || 0) > 0) telBits.push(`🔗 ${r.console_link_clicks}`);
            if (Number(r.ai_tutor_asks || 0) > 0) telBits.push(`✨ ${r.ai_tutor_asks}`);
            const ipMeta = r.client_ip_hash ? `<div class="mono muted-text">IP:${escapeHtml(r.client_ip_hash)}</div>` : "";
            return `<tr>
              <td class="mono muted-text">${escapeHtml((r.recorded_at || "").slice(0, 19).replace("T", " "))}</td>
              <td><div>${escapeHtml(r.trainer_email)}</div><div class="mono muted-text">${escapeHtml(r.gcp_project_id || r.user_id)}</div>${ipMeta}</td>
              <td class="mono"><div>${escapeHtml(r.game)}</div><div class="muted-text">${escapeHtml(r.task_id)}</div></td>
              <td class="mono">#${escapeHtml(r.trial_number || 0)}</td>
              <td><span class="pill ${pillCls}">${escapeHtml(r.outcome)}</span>${r.hint_used && r.outcome !== "ungraded" ? ' <span class="pill pill-amber">-50%</span>' : ""}<div class="mono muted-text">${r.outcome === "ungraded" ? "No mark" : `${escapeHtml(r.mark_awarded)}/${escapeHtml(r.full_marks)} XP`}</div></td>
              <td class="mono muted-text">${escapeHtml(telBits.join(" · ") || "-")}</td>
              <td>${flagsHtml}${r.error_signature ? `<div class="mono muted-text">sig:${escapeHtml(r.error_signature)}</div>` : ""}</td>
              <td><div>${linksRow || '<span class="muted-text">-</span>'}</div>${errPreview}</td>
            </tr>`;
          })
          .join("")
      : '<tr><td colspan="8" class="muted-text">No trial attempts match the current filter.</td></tr>';
    renderPager(
      "trials-pager",
      pageInfo,
      (next) => {
        state.trialsPage = next;
        renderTrialsTable();
      },
      (nextSize) => {
        state.trialsPageSize = nextSize;
        state.trialsPage = 1;
        renderTrialsTable();
      }
    );
  }

  async function exportTrialsXlsx() {
    const game = document.getElementById("filter-trial-game").value;
    const outcome = document.getElementById("filter-trial-outcome").value;
    const flaggedOnly = document.getElementById("filter-trial-flagged").checked;
    const search = (document.getElementById("filter-trial-search").value || "").trim();
    const qs = new URLSearchParams({
      game,
      outcome,
      search,
      flagged_only: String(flaggedOnly),
      format: "xlsx",
    });
    try {
      const blob = await apiFetchBlob(`/api/admin/trials?${qs.toString()}`);
      triggerDownload(
        `gcp_rpg_trials_${game || "all"}_${outcome || "all"}.xlsx`,
        blob,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      showToast("success", "Downloaded forensic trials Excel workbook (.xlsx).");
    } catch (err) {
      showToast("error", err.message);
    }
  }

  function exportTrialsCsv() {
    const rows = getFilteredTrialRows();
    const cols = ["recorded_at", "trainer_email", "user_id", "gcp_project_id", "game", "task_id", "difficulty", "session_id", "trial_number", "outcome", "passed", "phase", "mark_awarded", "full_marks", "hint_used", "solve_duration_sec", "since_prev_trial_sec", "brief_copy_count", "brief_copy_chars", "tab_switches", "focus_away_sec", "console_link_clicks", "ai_tutor_asks", "client_ip_hash", "user_agent", "error_signature", "forensic_flags", "error_summary", "log_object", "report_object"];
    const lines = [cols.join(",")];
    for (const r of rows) lines.push(cols.map((c) => csvSafe(r[c])).join(","));
    const game = document.getElementById("filter-trial-game").value || "all";
    const outcome = document.getElementById("filter-trial-outcome").value || "all";
    triggerDownload(`gcp_rpg_trials_${game}_${outcome}.csv`, lines.join("\n") + "\n", "text/csv;charset=utf-8");
    showToast("success", `Exported ${rows.length} trial row(s) to CSV.`);
  }

  function exportTrialsJson() {
    const rows = getFilteredTrialRows();
    triggerDownload("gcp_rpg_trials.json", JSON.stringify(rows, null, 2) + "\n", "application/json");
    showToast("success", `Exported ${rows.length} trial row(s) to JSON.`);
  }

  // --- Tab 2: Config & Games ---
  function paintCampusRoom(data = campusRoomState) {
    campusRoomState = data || { open: false, ends_at: 0, mode: "closed" };
    const badge = document.getElementById("admin-room-badge");
    const status = document.getElementById("admin-room-status");
    const openBtn = document.getElementById("btn-room-open");
    const closeBtn = document.getElementById("btn-room-close");
    const examMode = data?.mode === "exam" || Boolean(state.configData?.exam_mode);
    const disabledMode = data?.mode === "disabled";
    const isOpen = Boolean(data?.open) && !examMode && !disabledMode;

    if (examMode) {
      if (badge) {
        badge.textContent = "Closed";
        badge.className = "pill badge-Pending";
      }
      if (status) status.textContent = "Closed · exam mode";
      if (openBtn) openBtn.disabled = true;
      if (closeBtn) closeBtn.disabled = true;
      return;
    }
    if (disabledMode) {
      if (badge) {
        badge.textContent = "Disabled";
        badge.className = "pill badge-Pending";
      }
      if (status) status.textContent = "Campus disabled on this deployment";
      if (openBtn) openBtn.disabled = true;
      if (closeBtn) closeBtn.disabled = true;
      return;
    }
    if (isOpen) {
      if (badge) {
        badge.textContent = "Open";
        badge.className = "pill badge-Active";
      }
      if (status) {
        status.textContent = "Campus is open for shared exploration. Close campus anytime to switch students to solo mode.";
      }
      if (openBtn) openBtn.disabled = true;
      if (closeBtn) closeBtn.disabled = false;
    } else {
      if (badge) {
        badge.textContent = "Closed";
        badge.className = "pill badge-Pending";
      }
      if (status) {
        status.textContent = "Online campus is closed (students play in solo mode). Click Open to enable shared campus exploration.";
      }
      if (openBtn) openBtn.disabled = false;
      if (closeBtn) closeBtn.disabled = true;
    }
  }

  async function openCampusRoom() {
    return updateRoomControls("open");
  }

  async function closeCampusRoom() {
    return updateRoomControls("close");
  }

  async function updateRoomControls(action = null) {
    if (!roomConfigured || isLocalAuth() || roomActionPending ||
        document.getElementById("admin-dashboard").classList.contains("hidden")) return;
    const revision = ++roomRevision;
    roomActionPending = !!action;
    document.getElementById("campus-room-admin").classList.remove("hidden");
    const badge = document.getElementById("admin-room-badge");
    const status = document.getElementById("admin-room-status");
    const open = document.getElementById("btn-room-open");
    const close = document.getElementById("btn-room-close");
    open.disabled = close.disabled = true;
    if (badge) {
      badge.textContent = "Checking…";
      badge.className = "pill badge-Pending";
    }
    status.textContent = "Checking room…";
    try {
      if (action) {
        await apiFetch(`/api/admin/multiplayer/${action}`, {
          method: "POST",
        });
      }
      if (revision !== roomRevision) return;
      const data = await apiFetch("/api/admin/multiplayer/status", { cache: "no-store" });
      if (revision !== roomRevision) return;
      if (typeof data?.open !== "boolean" || !Number.isSafeInteger(data.ends_at) ||
          !["always", "closed", "exam", "disabled"].includes(data.mode)) throw new Error();
      paintCampusRoom(data);
    } catch {
      if (revision === roomRevision) status.textContent = "Room unavailable. Refresh to check again.";
    } finally {
      if (revision === roomRevision) roomActionPending = false;
    }
  }

  async function loadConfig() {
    const data = await apiFetch("/api/admin/config");
    state.configData = data;
    renderConfigUi();
    updateRoomControls();
  }

  function renderConfigUi() {
    const cfg = state.configData;
    if (!cfg) return;
    const listEl = document.getElementById("config-games-list");
    const games = Array.isArray(cfg.games) ? cfg.games : [];

    listEl.innerHTML = games.length
      ? games
          .map(
            (g) => `
          <div class="game-cfg-row" data-game-id="${escapeHtml(g.game)}">
            <div class="game-cfg-top">
              <div>
                <strong class="mono">${escapeHtml(g.game)}</strong>
                <span class="pill ${g.enabled ? "pill-green" : "pill-red"}">${g.enabled ? "Enabled" : "Disabled"}</span>
                <span class="muted-text">&middot; ${escapeHtml(g.task_count)} tasks</span>
              </div>
              <label class="checkbox-pill">
                <input type="checkbox" class="cfg-game-enabled" ${g.enabled ? "checked" : ""} />
                <span>Visible to Students</span>
              </label>
            </div>
            <input type="text" class="cfg-game-title" value="${escapeHtml(g.title)}" placeholder="${escapeHtml(g.default_title)}" maxlength="80" />
          </div>`
          )
          .join("")
      : '<p class="muted-text">No game packs found.</p>';

    const defSel = document.getElementById("cfg-default-game");
    defSel.innerHTML = games
      .map((g) => `<option value="${escapeHtml(g.game)}">${escapeHtml(g.game)} — ${escapeHtml(g.title)}</option>`)
      .join("");
    if (games.some((g) => g.game === cfg.default_game)) defSel.value = cfg.default_game;

    document.getElementById("cfg-exam-mode").checked = Boolean(cfg.exam_mode);
    document.getElementById("cfg-allow-reset").checked = Boolean(cfg.allow_student_reset);
    document.getElementById("cfg-submissions-paused").checked = Boolean(cfg.submissions_paused);
    const epochEl = document.getElementById("cfg-oral-epoch");
    if (epochEl) epochEl.value = String(cfg.oral_bank_epoch || 1);
    document.getElementById("cfg-updated-at").textContent = cfg.updated_at
      ? `Last saved: ${String(cfg.updated_at).slice(0, 19).replace("T", " ")} UTC`
      : "Using environment defaults";
  }

  async function saveConfig() {
    const gamesPayload = {};
    document.querySelectorAll(".game-cfg-row").forEach((row) => {
      const gid = row.dataset.gameId;
      if (!gid) return;
      gamesPayload[gid] = {
        enabled: row.querySelector(".cfg-game-enabled").checked,
        title: row.querySelector(".cfg-game-title").value.trim(),
      };
    });
    const epochRaw = Number(document.getElementById("cfg-oral-epoch")?.value || 1);
    const payload = {
      games: gamesPayload,
      default_game: document.getElementById("cfg-default-game").value || null,
      exam_mode: document.getElementById("cfg-exam-mode").checked,
      allow_student_reset: document.getElementById("cfg-allow-reset").checked,
      submissions_paused: document.getElementById("cfg-submissions-paused").checked,
      oral_bank_epoch: Number.isFinite(epochRaw) && epochRaw >= 1 ? Math.floor(epochRaw) : 1,
    };
    const btn = document.getElementById("btn-save-config");
    btn.disabled = true;
    try {
      const updated = await apiFetch("/api/admin/config", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      state.configData = updated;
      renderConfigUi();
      updateRoomControls();
      await loadOverview(false);
      showToast("success", "Saved live platform settings! Changes take effect immediately.");
    } catch (err) {
      showToast("error", `Failed to save settings: ${err.message}`);
    } finally {
      btn.disabled = false;
    }
  }

  // --- Tab 3: Students ---
  async function loadStudents(refresh = false) {
    const data = await apiFetch(`/api/admin/students?refresh=${refresh ? "true" : "false"}`);
    state.students = Array.isArray(data.students) ? data.students : [];
    state.studentsPage = 1;
    renderStudentsTable();
  }

  function renderStudentsTable() {
    const q = (document.getElementById("filter-student-search").value || "").trim().toLowerCase();
    const allList = state.students.filter((s) => {
      if (!q) return true;
      return (
        String(s.trainer_email || "").toLowerCase().includes(q) ||
        String(s.user_id || "").toLowerCase().includes(q) ||
        String(s.gcp_project_id || "").toLowerCase().includes(q)
      );
    });
    const pageInfo = paginateRows(allList, state.studentsPage, state.studentsPageSize);
    state.studentsPage = pageInfo.page;
    const list = pageInfo.items;
    document.getElementById("students-meta").textContent = allList.length
      ? `Showing ${pageInfo.start}–${pageInfo.end} of ${allList.length} trainer(s)`
      : "0 trainers";
    const tbody = document.getElementById("students-tbody");
    tbody.innerHTML = list.length
      ? list
          .map((s) => {
            const hist = (s.historical_projects || []).filter((p) => p !== s.gcp_project_id);
            const projHtml = s.gcp_project_id
              ? `<div class="mono">${escapeHtml(s.gcp_project_id)} ${
                  s.unlocked_for_change ? '<span class="pill pill-amber">Unlocked</span>' : ""
                }</div>${hist.length ? `<div class="mono muted-text">Prev: ${escapeHtml(hist.join(", "))}</div>` : ""}`
              : '<span class="muted-text">Not linked</span>';
            const lockHtml = s.active_lock
              ? `<span class="pill pill-amber">🔒 ${escapeHtml(s.active_lock.task_id || s.active_lock.session_id)}</span>`
              : '<span class="muted-text">Idle</span>';
            return `<tr>
              <td><div>${escapeHtml(s.trainer_email)}</div><div class="mono muted-text">${escapeHtml(s.user_id)}</div></td>
              <td><span class="pill pill-blue">Lv.${escapeHtml(s.player_level)}</span> <span class="mono">${escapeHtml(s.xp_earned)} XP</span><div class="muted-text">${escapeHtml(s.caught_count)} caught &middot; ${escapeHtml(s.hints_used)} hints</div></td>
              <td>${projHtml}</td>
              <td>${lockHtml}</td>
              <td>
                <div class="action-stack">
                  <button class="btn btn-sm btn-secondary" data-action="trials" data-uid="${escapeHtml(s.user_id)}" data-email="${escapeHtml(s.trainer_email)}" type="button">Trials</button>
                  <button class="btn btn-sm btn-secondary" data-action="sessions" data-uid="${escapeHtml(s.user_id)}" data-email="${escapeHtml(s.trainer_email)}" type="button">Sessions</button>
                  <button class="btn btn-sm btn-warning" data-action="unlock" data-uid="${escapeHtml(s.user_id)}" data-email="${escapeHtml(s.trainer_email)}" type="button" ${s.gcp_project_id ? "" : "disabled"}>Unlock Project</button>
                  <button class="btn btn-sm btn-warning" data-action="release" data-uid="${escapeHtml(s.user_id)}" data-email="${escapeHtml(s.trainer_email)}" type="button" ${s.active_lock ? "" : "disabled"}>Release Lock</button>
                  <button class="btn btn-sm btn-danger-outline" data-action="reset" data-uid="${escapeHtml(s.user_id)}" data-email="${escapeHtml(s.trainer_email)}" type="button">Reset Marks</button>
                </div>
              </td>
            </tr>`;
          })
          .join("")
      : '<tr><td colspan="5" class="muted-text">No trainers found.</td></tr>';
    renderPager(
      "students-pager",
      pageInfo,
      (next) => {
        state.studentsPage = next;
        renderStudentsTable();
      },
      (nextSize) => {
        state.studentsPageSize = nextSize;
        state.studentsPage = 1;
        renderStudentsTable();
      }
    );
  }

  async function handleStudentAction(action, uid, email) {
    if (action === "trials") {
      document.getElementById("filter-trial-search").value = email && email !== "(unknown)" ? email : uid;
      await switchTab("trials");
      return;
    }
    if (action === "sessions") {
      document.getElementById("modal-sessions-title").textContent = `Recent Sessions — ${email}`;
      document.getElementById("modal-sessions-sub").textContent = `UID: ${uid}`;
      document.getElementById("modal-sessions-body").textContent = "Loading sessions...";
      document.getElementById("modal-sessions").classList.remove("hidden");
      try {
        const data = await apiFetch(`/api/admin/students/${encodeURIComponent(uid)}/sessions?limit=10`);
        const sessions = data.sessions || [];
        document.getElementById("modal-sessions-body").innerHTML = sessions.length
          ? sessions
              .map((sess) => {
                const reportLink = isSafeHttpUrl(sess.report_url)
                  ? `<a class="report-link" href="${escapeHtml(sess.report_url)}" target="_blank" rel="noopener noreferrer">View Pytest Report ↗</a>`
                  : "";
                const errBlock = sess.failure_detail
                  ? `<div class="session-error">${escapeHtml(sess.failure_detail)}</div>`
                  : "";
                return `<div class="session-item">
                  <div class="session-item-top">
                    <div>
                      <strong class="mono">${escapeHtml(sess.game)} / ${escapeHtml(sess.task_id)}</strong>
                      <span class="pill pill-muted">${escapeHtml(sess.status)}</span>
                      ${sess.failed_phase ? `<span class="pill pill-red">${escapeHtml(sess.failed_phase)}</span>` : ""}
                    </div>
                    <div class="mono muted-text">${escapeHtml((sess.started_at || "").slice(0, 19).replace("T", " "))} ${reportLink}</div>
                  </div>
                  <div class="muted-text mono">Session: ${escapeHtml(sess.session_id)} &middot; Project: ${escapeHtml(sess.target_project_id || "-")} &middot; Trials: ${escapeHtml(sess.trials_used || 0)}</div>
                  ${errBlock}
                </div>`;
              })
              .join("")
          : '<p class="muted-text">No sessions recorded for this trainer yet.</p>';
      } catch (err) {
        document.getElementById("modal-sessions-body").textContent = `Failed to load sessions: ${err.message}`;
      }
      return;
    }

    if (action === "unlock") {
      if (!window.confirm(`Allow ${email} to bind a new GCP project on their next Connect GCP attempt?`)) return;
      await apiFetch(`/api/admin/students/${encodeURIComponent(uid)}/unlock-project`, { method: "POST" });
      showToast("success", `Unlocked project binding for ${email}.`);
      await loadStudents(true);
      return;
    }

    if (action === "release") {
      if (!window.confirm(`Force-release the active lab lock for ${email}?`)) return;
      await apiFetch(`/api/admin/students/${encodeURIComponent(uid)}/release-lock`, { method: "POST" });
      showToast("success", `Released active lab lock for ${email}.`);
      await Promise.all([loadStudents(true), loadOverview(true)]);
      return;
    }

    if (action === "reset") {
      const gameScope = window.prompt(
        `Reset marks for ${email}.\nLeave blank to reset ALL games, or enter a game ID (e.g. game01, game02, game03):`,
        ""
      );
      if (gameScope === null) return;
      const typed = window.prompt(`Type RESET to confirm clearing marks for ${email} (${gameScope || "ALL games"}):`);
      if (typed !== "RESET") {
        showToast("info", "Reset cancelled.");
        return;
      }
      const res = await apiFetch(`/api/admin/students/${encodeURIComponent(uid)}/reset-marks`, {
        method: "POST",
        body: JSON.stringify({ game: gameScope.trim() || null, confirm: "RESET" }),
      });
      showToast("success", `Cleared ${res.deleted} mark(s) for ${email} (${res.game}).`);
      await Promise.all([loadStudents(true), loadOverview(true)]);
    }
  }

  // --- Tab 4: Audit Log ---
  async function loadAudit() {
    const data = await apiFetch("/api/admin/audit?limit=50");
    state.auditItems = Array.isArray(data.items) ? data.items : [];
    document.getElementById("audit-meta").textContent = `${state.auditItems.length} recent admin action(s)`;
    const tbody = document.getElementById("audit-tbody");
    tbody.innerHTML = state.auditItems.length
      ? state.auditItems
          .map(
            (a) => `<tr>
              <td class="mono muted-text">${escapeHtml(String(a.created_at || "").slice(0, 19).replace("T", " "))}</td>
              <td class="mono">${escapeHtml(a.actor_email || a.actor_uid)}</td>
              <td><span class="pill pill-blue">${escapeHtml(a.action)}</span></td>
              <td class="mono">${escapeHtml(a.target)}</td>
              <td class="mono muted-text">${escapeHtml(JSON.stringify(a.detail || {}))}</td>
            </tr>`
          )
          .join("")
      : '<tr><td colspan="5" class="muted-text">No admin actions recorded yet.</td></tr>';
  }

  async function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    ["grades", "oral", "trials", "config", "students", "audit"].forEach((name) => {
      const el = document.getElementById(`tab-${name}`);
      if (el) el.classList.toggle("hidden", name !== tabName);
    });
    await loadAllActive(false);
  }

  async function loadAllActive(refresh) {
    try {
      await loadOverview(refresh);
      if (state.activeTab === "grades") await loadGrades(refresh);
      else if (state.activeTab === "oral") await loadOralMarks(refresh);
      else if (state.activeTab === "trials") await loadTrials(refresh);
      else if (state.activeTab === "config") await loadConfig();
      else if (state.activeTab === "students") await loadStudents(refresh);
      else if (state.activeTab === "audit") await loadAudit();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        showGate(`Session unauthorized (${err.status}): ${err.message}`, "error");
      } else {
        showToast("error", err.message);
      }
    }
  }

  function bindEvents() {
    document.getElementById("form-admin-signin").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("btn-admin-signin");
      btn.disabled = true;
      try {
        if (isLocalAuth()) {
          authSession.change();
          state.devUser = document.getElementById("input-admin-devuser").value.trim() || "admin-local";
          localStorage.setItem("gcp_rpg_admin_dev_user", state.devUser);
        } else {
          const email = document.getElementById("input-admin-email").value.trim();
          const pw = document.getElementById("input-admin-password").value;
          setAuthBanner("info", "Signing in...");
          await signInFirebase(email, pw);
        }
        await verifyAdminAndLoad();
      } catch (err) {
        setAuthBanner("error", err.message);
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById("btn-admin-signout").addEventListener("click", signOutAdmin);
    document.getElementById("btn-admin-refresh").addEventListener("click", () => loadAllActive(true));
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.getElementById("filter-grade-game").addEventListener("change", () => loadGrades(false));
    document.getElementById("filter-grade-mode").addEventListener("change", () => loadGrades(false));
    document.getElementById("filter-grade-time-weight").addEventListener("change", () => loadGrades(false));
    document.getElementById("filter-grade-search").addEventListener("input", () => {
      state.gradesPage = 1;
      renderGradesTable();
    });
    document.getElementById("filter-grade-anomalies").addEventListener("change", () => {
      state.gradesPage = 1;
      renderGradesTable();
    });
    document.getElementById("btn-export-xlsx").addEventListener("click", exportServerXlsx);
    document.getElementById("btn-export-csv").addEventListener("click", exportCurrentCsv);
    document.getElementById("btn-export-detailed-csv").addEventListener("click", exportServerDetailedCsv);
    document.getElementById("btn-export-json").addEventListener("click", exportCurrentJson);

    document.getElementById("filter-trial-game").addEventListener("change", () => loadTrials(false));
    document.getElementById("filter-trial-outcome").addEventListener("change", () => loadTrials(false));
    document.getElementById("filter-trial-flagged").addEventListener("change", () => loadTrials(false));
    document.getElementById("filter-trial-search").addEventListener("input", () => {
      state.trialsPage = 1;
      renderTrialsTable();
    });
    document.getElementById("btn-export-trials-xlsx").addEventListener("click", exportTrialsXlsx);
    document.getElementById("btn-export-trials-csv").addEventListener("click", exportTrialsCsv);
    document.getElementById("btn-export-trials-json").addEventListener("click", exportTrialsJson);

    document.getElementById("filter-oral-epoch")?.addEventListener("change", () => loadOralMarks(false));
    document.getElementById("filter-oral-search")?.addEventListener("input", () => {
      state.oralPage = 1;
      renderGeminiSpendTable();
      renderOralMarksTable();
    });
    document.getElementById("filter-oral-passed")?.addEventListener("change", () => loadOralMarks(false));
    document.getElementById("btn-export-oral-xlsx")?.addEventListener("click", exportOralXlsx);
    document.getElementById("btn-export-oral-csv")?.addEventListener("click", exportOralCsv);
    document.getElementById("btn-export-gemini-spend-xlsx")?.addEventListener("click", exportGeminiSpendXlsx);
    document.getElementById("btn-export-gemini-spend-csv")?.addEventListener("click", exportGeminiSpendCsv);

    document.getElementById("btn-save-config").addEventListener("click", saveConfig);
    if (roomConfigured) {
      document.getElementById("btn-room-open").addEventListener("click", openCampusRoom);
      document.getElementById("btn-room-close").addEventListener("click", closeCampusRoom);
    }
    document.getElementById("filter-student-search").addEventListener("input", () => {
      state.studentsPage = 1;
      renderStudentsTable();
    });
    document.getElementById("students-tbody").addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      try {
        await handleStudentAction(btn.dataset.action, btn.dataset.uid, btn.dataset.email);
      } catch (err) {
        showToast("error", err.message);
      }
    });

    document.getElementById("btn-close-sessions").addEventListener("click", () => {
      document.getElementById("modal-sessions").classList.add("hidden");
    });
    document.getElementById("modal-sessions").addEventListener("click", (e) => {
      if (e.target.id === "modal-sessions") {
        document.getElementById("modal-sessions").classList.add("hidden");
      }
    });
  }

  async function init() {
    bindEvents();
    try {
      await fetchAuthConfig();
    } catch (err) {
      showGate(`Could not reach Platform API: ${err.message}`, "error");
      return;
    }

    if (isLocalAuth() || state.idToken) {
      setAuthBanner("info", "Verifying instructor permissions...");
      try {
        await verifyAdminAndLoad();
        return;
      } catch {
        // Fall through to sign-in card
      }
    }
    showGate("Sign in with an instructor account configured in ADMIN_EMAILS.", "info");
  }

  init();
})();
