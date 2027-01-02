import { TRAINERS, TONES, PATTERNS, HAIRSTYLES, ACCESSORIES, STARTERS, describeTrainer, designId, matchTrainerStarter, trainerDesign } from "./trainer-avatars.js";
import { showTrainerImage } from "./trainer-art.js";
import { describeEdit, generateStyleNames, localStylistDraft } from "./trainer-stylist.js";

export function mountTrainerPicker({ getTrainer, choose, getName, canRename, rename, nameSuggestions, reloadProfile, suggest, suggestNames, fetchTakenNames, beforeOpen, onProfileChange }) {
  const el = (id) => document.getElementById(id);
  const dialog = el("trainer-dialog"), trigger = el("hud-trainer-pill");
  const base = el("trainer-base"), message = el("trainer-description"), direction = el("trainer-direction");
  const reply = el("trainer-reply"), ask = el("btn-trainer-suggest");
  const log = el("trainer-history"), history = [];
  const save = el("btn-trainer-save"), cancel = el("btn-trainer-cancel"), status = el("trainer-save-status");
  const nameInput = el("trainer-name"), nameNote = el("trainer-name-status");
  const regenBtn = el("btn-regen-names"), nameChips = el("trainer-name-chips");
  const saveNameBtn = el("btn-save-name"), nameHelp = el("trainer-name-help");
  if (nameInput) nameInput.readOnly = true;
  let naming = false, nameEdited = false, nameSession = 0;
  let pending = null, aiNameTimer = null;
  let saved, review = null, saving = false, afterSave = null;
  let draft = getTrainer(), reviewReady = false;
  const seenNames = new Set(), takenNames = new Set();
  let currentChipNames = [];
  const jacket = el("trainer-jacket"), head = el("trainer-head"), tone = el("trainer-tone"), pattern = el("trainer-pattern"), hair = el("trainer-hair");
  const gear = el("trainer-gear"), starter = el("trainer-starter");
  for (const [control, values] of [[tone, TONES], [pattern, PATTERNS], [hair, HAIRSTYLES], [gear, ACCESSORIES]]) {
    values.forEach((name, i) => control.add(new Option(name, String(i))));
  }

  for (const { id, name } of TRAINERS) base.add(new Option(name, id));
  for (const { name } of STARTERS) starter.add(new Option(name, name));
  function faceDirection() { el("trainer-live-sprite").style.top = `${direction.selectedIndex * -100}%`; }
  direction.addEventListener("change", faceDirection);

  function renderNameChips(names = currentChipNames) {
    currentChipNames = names;
    if (!nameChips) return;
    const activeLower = nameInput.value.trim().toLowerCase();
    const buttons = names.map((candidate) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSelected = candidate.toLowerCase() === activeLower;
      btn.className = `trainer-name-chip${isSelected ? " active" : ""}`;
      btn.setAttribute("aria-pressed", String(isSelected));
      btn.textContent = candidate;
      btn.disabled = !canEditName();
      btn.addEventListener("click", () => {
        if (!canEditName()) return;
        nameEdited = true;
        nameInput.value = candidate;
        nameNote.textContent = "";
        if (saveNameBtn) saveNameBtn.disabled = !isLegacyNameOnly() || !nameInput.value.trim() || nameInput.value.trim() === getName();
        render();
      });
      return btn;
    });
    nameChips.replaceChildren(...buttons);
  }

  function isLegacyNameOnly() {
    return Boolean(saved);
  }

  function canEditName() {
    return canRename() && !saving && !naming && !review && saved !== undefined;
  }

  async function refreshStyleNames({ pickFirst = false, useAi = false, userAction = false } = {}) {
    if (userAction) {
      for (const n of currentChipNames) seenNames.add(n.toLowerCase());
      const cur = nameInput.value.trim().toLowerCase();
      if (cur) seenNames.add(cur);
    }
    const excluded = [...seenNames, ...takenNames];
    const currentVal = nameInput.value.trim();
    if (currentVal && userAction) excluded.push(currentVal.toLowerCase());
    const localBatch = generateStyleNames(draft, excluded, 5, history);
    renderNameChips(localBatch);
    if (pickFirst && localBatch.length) {
      if (userAction) nameEdited = true;
      nameInput.value = localBatch[0];
      nameNote.textContent = "";
      if (saveNameBtn) saveNameBtn.disabled = !isLegacyNameOnly() || !nameInput.value.trim() || nameInput.value.trim() === getName();
      renderNameChips(localBatch);
    }
    if (useAi && typeof suggestNames === "function") {
      const targetDraft = draft;
      try {
        const res = await suggestNames(targetDraft, excluded, history);
        if (draft !== targetDraft) return;
        const aiNames = Array.isArray(res?.names) && res.names.length ? res.names : localBatch;
        if (userAction) {
          for (const n of aiNames) seenNames.add(n.toLowerCase());
        }
        if (pickFirst && aiNames.length) {
          if (userAction) nameEdited = true;
          nameInput.value = aiNames[0];
          if (saveNameBtn) saveNameBtn.disabled = !isLegacyNameOnly() || !nameInput.value.trim() || nameInput.value.trim() === getName();
        }
        renderNameChips(aiNames);
        return;
      } catch {
        // Fall back to localBatch
      }
    }
    if (userAction) {
      for (const n of localBatch) seenNames.add(n.toLowerCase());
    }
  }

  function setDraft(id, { skipNameRefresh = false } = {}) {
    const d = trainerDesign(id);
    if (!d) return;
    const prevDraft = draft;
    draft = id;
    starter.value = "";
    base.value = d.base;
    jacket.value = "#" + d.jacket; head.value = "#" + d.head;
    tone.value = d.tone; pattern.value = d.pattern; hair.value = d.hair; gear.value = d.gear;
    void showTrainerImage(el("trainer-live-sprite"), id);
    if (!skipNameRefresh && (id !== prevDraft || !currentChipNames.length)) {
      const shouldPickFirst = !nameEdited || !nameInput.value.trim();
      void refreshStyleNames({ pickFirst: shouldPickFirst, useAi: false });
      if (id !== prevDraft && typeof suggestNames === "function") {
        clearTimeout(aiNameTimer);
        aiNameTimer = setTimeout(() => {
          void refreshStyleNames({ pickFirst: !nameEdited || !nameInput.value.trim(), useAi: true });
        }, 250);
      }
    }
  }
  function changeBase(id) {
    const current = trainerDesign(draft), previous = trainerDesign(current.base), next = trainerDesign(id);
    for (const key of ["jacket", "head", "hair", "tone", "pattern", "gear"]) {
      if (current[key] !== previous[key]) next[key] = current[key];
    }
    setDraft(designId(next));
  }
  const updateAsk = () => { ask.disabled = !!pending || !message.value.trim(); };
  function chatLine(parent, speaker, text) {
    const line = document.createElement("p"), who = document.createElement("strong");
    who.textContent = `${speaker}: `;
    line.append(who, text);
    parent.append(line);
    log.scrollTop = log.scrollHeight;
  }
  function invalidate() {
    if (pending) {
      chatLine(pending, "Preview", "Kept your newer edit instead.");
      pending = null;
    }
    reply.textContent = "";
    updateAsk();
    render();
  }
  function clearChat() {
    clearTimeout(aiNameTimer);
    pending = null;
    history.length = 0;
    log.replaceChildren();
    message.value = "";
    reply.textContent = "";
    updateAsk();
  }
  function render() {
    const look = describeTrainer(review || saved);
    const unavailable = saved === undefined;
    const hideEditor = unavailable || !!review;
    trigger.title = saved ? "Customize your trainer" : "Create your trainer";
    trigger.setAttribute("aria-label", trigger.title);
    el("trainer-title").textContent = review ? "Save this trainer?" : saved ? "Customize your trainer" : "Create your trainer";
    el("trainer-intro").textContent = unavailable ? "Your look hasn't loaded. Reopen Trainer to try again." :
      review ? "Review your Google Cloud trainer look and GCP-styled name before saving." :
      "Chat with Gemma or adjust by hand, then pick a GCP-styled trainer name below.";
    el("trainer-creation").classList.toggle("hidden", hideEditor);
    el("trainer-nickname").classList.toggle("hidden", hideEditor);
    el("trainer-nickname").disabled = !canEditName();
    if (regenBtn) regenBtn.disabled = !canEditName();
    if (saveNameBtn) {
      saveNameBtn.classList.toggle("hidden", !saved || !!review);
      saveNameBtn.disabled = !saved || !!review || !nameInput.value.trim() || nameInput.value.trim() === getName();
    }
    if (nameHelp) {
      nameHelp.textContent = saved
        ? "Pick a GCP-styled trainer name below (or click 🎲 Regenerate), then click Save name or Save trainer."
        : "Pick a GCP-styled trainer name below (or click 🎲 Regenerate). Nothing is saved until you confirm on the next step.";
    }
    renderNameChips(currentChipNames);
    el("trainer-card").classList.toggle("hidden", !look);
    if (look) {
      const chosenName = (review ? nameInput.value.trim() : getName()) || "";
      el("trainer-card-name").textContent = review && chosenName ? `${chosenName} (${look.name})` : look.name;
      el("trainer-card-look").textContent = chosenName && !review ? `${chosenName} · ${look.look}` : look.look;
      if (saved && !review) void showTrainerImage(el("trainer-card-sprite"), look.id);
    }
    save.classList.toggle("hidden", unavailable);
    save.textContent = review ? "Save trainer" : "Review trainer";
    cancel.textContent = unavailable ? "Close" : review ? "Keep editing" : saved ? "Close" : "Cancel";
    cancel.disabled = saving || naming;
    const unchangedSaved = Boolean(saved && !review && draft === saved && (!nameInput.value.trim() || nameInput.value.trim() === getName()));
    save.disabled = !!pending || saving || naming || unchangedSaved || (!!review && !reviewReady);
    void showTrainerImage(el("hud-trainer-sprite"), getTrainer());
  }
  function setProfile(id) {
    if (id && pending) clearChat();
    if (!nameEdited) nameInput.value = getName();
    saved = id;
    review = null;
    render();
    onProfileChange();
  }
  function setAiStatus(status) {
    const note = status === "ready" ? "Gemma is ready. Chat stays on this device." :
      status === "loading" || status === "checking" ? "Gemma is loading. The built-in stylist can start now." :
      "Using the built-in stylist on this device.";
    if (el("trainer-ai-status").textContent !== note) el("trainer-ai-status").textContent = note;
  }
  render();

  function open(onSaved = null) {
    if (!beforeOpen()) return;
    afterSave = onSaved;
    review = null;
    status.textContent = "";
    nameNote.textContent = "";
    nameEdited = false;
    seenNames.clear();
    nameInput.value = getName();
    el("trainer-name-suggestions").replaceChildren(...nameSuggestions().map(name => new Option(name, name)));
    clearChat();
    starter.value = "";
    setDraft(getTrainer(), { skipNameRefresh: true });
    void refreshStyleNames({ pickFirst: !getName(), useAi: false });
    if (typeof fetchTakenNames === "function") {
      void Promise.resolve(fetchTakenNames()).then((list) => {
        if (!Array.isArray(list)) return;
        let hadCollision = false;
        for (const item of list) {
          const lower = String(item || "").trim().toLowerCase();
          if (lower) {
            takenNames.add(lower);
            if (currentChipNames.some(c => c.toLowerCase() === lower)) hadCollision = true;
          }
        }
        if (hadCollision && dialog.open) void refreshStyleNames({ pickFirst: !getName() && !nameEdited, useAi: false });
      }).catch(() => {});
    }
    direction.selectedIndex = 0;
    faceDirection();
    render();
    dialog.showModal();
    (canEditName() ? (regenBtn || nameInput) : cancel).focus();
    if (saved === undefined) reloadProfile();
  }
  trigger.addEventListener("click", () => open());
  dialog.addEventListener("cancel", (event) => { if (saving || naming) event.preventDefault(); });
  dialog.addEventListener("close", () => {
    clearChat();
    afterSave = null;
  });
  base.addEventListener("change", () => {
    invalidate();
    changeBase(base.value);
  });
  starter.addEventListener("change", () => {
    const result = matchTrainerStarter(starter.value, draft);
    if (!result) return;
    invalidate();
    setDraft(result.id);
    starter.value = result.name;
    reply.textContent = `Built-in ${result.name} starter. You can edit this preview.`;
  });
  for (const control of [jacket, head, tone, pattern, hair, gear]) control.addEventListener("input", () => {
    invalidate();
    setDraft(designId({ base: trainerDesign(draft).base, jacket: jacket.value.slice(1), head: head.value.slice(1),
      tone: tone.value, pattern: pattern.value, hair: hair.value, gear: gear.value }));
  });
  message.addEventListener("input", updateAsk);
  el("trainer-stylist").addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = message.value.trim();
    if (!text || pending || saved === undefined || review || !dialog.open) return;
    const before = draft, turn = document.createElement("div");
    pending = turn;
    log.append(turn);
    if (log.childElementCount > 12) log.firstElementChild.remove();
    chatLine(turn, "You", text);
    message.value = "";
    message.focus();
    reply.textContent = "Designing your preview…";
    render();
    updateAsk();
    let result;
    try {
      result = await suggest(text, before, history.slice());
    } catch { /* Keep this turn usable if the model becomes unavailable. */ }
    if (pending !== turn || !dialog.open || saved === undefined || review) return;
    if (!trainerDesign(result?.id)) result = localStylistDraft(text, before, history);
    setDraft(result.id, { skipNameRefresh: true });
    const response = [result.reply, describeEdit(before, draft)].filter(Boolean).join(" ");
    chatLine(turn, result.source === "gemma4" ? "Gemma" : "Built-in stylist", response);
    history.push({ request: text, before, id: draft, reply: response });
    if (history.length > 12) history.shift();
    clearTimeout(aiNameTimer);
    void refreshStyleNames({ pickFirst: !nameEdited, useAi: true });
    pending = null;
    reply.textContent = "";
    updateAsk();
    render();
  });
  cancel.addEventListener("click", () => {
    if (!review) return dialog.close();
    review = null;
    status.textContent = "";
    render();
    base.focus();
  });
  nameInput.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" && event.key !== "Escape" && event.key !== "Enter") {
      event.preventDefault();
    }
  });
  if (regenBtn) {
    regenBtn.addEventListener("click", () => {
      if (!canEditName()) return;
      clearTimeout(aiNameTimer);
      void refreshStyleNames({ pickFirst: true, useAi: true, userAction: true });
    });
  }
  async function persistName() {
    if (!nameInput.value.trim() && currentChipNames.length) {
      nameInput.value = currentChipNames[0];
    }
    const value = nameInput.value.trim();
    if (value === getName()) return "saved";
    if (!value) { nameNote.textContent = "Pick a style-matched trainer name below."; return "empty"; }
    if (naming || !canRename()) return "skipped";
    const session = nameSession;
    naming = true;
    nameNote.textContent = "Saving name…";
    render();
    try {
      await rename(value);
      if (session !== nameSession) return "skipped";
      nameEdited = false;
      nameInput.value = getName() || value;
      nameNote.textContent = "Name saved to your trainer profile.";
      return "saved";
    } catch (error) {
      if (session === nameSession) {
        const msg = error?.message || "Could not save the name. Please try again.";
        nameNote.textContent = msg;
        if (/already taken/i.test(msg)) {
          takenNames.add(value.toLowerCase());
          void refreshStyleNames({ pickFirst: true, useAi: true, userAction: true });
          return "conflict";
        }
      }
      return "transient_error";
    } finally {
      if (session === nameSession) { naming = false; render(); }
    }
  }
  el("trainer-name-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!isLegacyNameOnly()) return;
    await persistName();
    if (dialog.open) cancel.focus();
  });
  save.addEventListener("click", async () => {
    if (saved === undefined || saving || naming || pending) return;
    if (!review) {
      if (!nameInput.value.trim() && currentChipNames.length) {
        nameInput.value = currentChipNames[0];
      }
      invalidate();
      review = draft;
      reviewReady = false;
      render();
      cancel.focus();
      const wanted = review;
      const ready = await showTrainerImage(el("trainer-card-sprite"), wanted);
      if (review === wanted && dialog.open) {
        reviewReady = ready;
        save.disabled = naming || !ready;
        if (!ready) status.textContent = "The preview could not load. Keep editing or reopen the creator to retry.";
      }
      return;
    }
    const wanted = review;
    if (nameInput.value.trim() !== getName()) {
      const nameOutcome = await persistName();
      if (nameOutcome === "conflict" || nameOutcome === "empty") {
        review = null;
        render();
        return;
      }
    }
    saving = true;
    status.textContent = "Saving your trainer…";
    render();
    try {
      const canonical = await choose(wanted);
      setProfile(canonical);
      const done = afterSave;
      dialog.close();
      done?.();
    } catch {
      if (dialog.open) status.textContent = "Could not confirm the save. Try again to check your account.";
    } finally {
      saving = false;
      render();
      if (dialog.open) (saved ? cancel : save).focus();
    }
  });
  return { open, isOpen: () => dialog.open, hasSaved: () => !!saved, setProfile, setAiStatus,
    reset() { nameSession++; naming = false; nameEdited = false; nameNote.textContent = ""; if (dialog.open) dialog.close(); setProfile(undefined); } };
}
