import { TRAINERS, matchTrainerColor, trainerSprite } from "./trainer-avatars.js";

export function mountTrainerPicker({ getTrainer, choose, reloadProfile, suggest, beforeOpen }) {
  const el = (id) => document.getElementById(id);
  const dialog = el("trainer-dialog"), trigger = el("hud-trainer-pill");
  const options = el("trainer-options"), message = el("trainer-description");
  const reply = el("trainer-reply"), ask = el("btn-trainer-suggest");
  const manual = el("trainer-mode-manual"), gemma = el("trainer-mode-gemma");
  const save = el("btn-trainer-save"), cancel = el("btn-trainer-cancel"), status = el("trainer-save-status");
  const radios = new Map();
  let revision = 0, asking = false;
  let saved, review = null, saving = false, afterSave = null;

  for (const { id, name } of TRAINERS) {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "trainer-look";
    radio.value = id;
    const preview = document.createElement("span");
    preview.className = "trainer-preview";
    const sheet = document.createElement("img");
    sheet.src = trainerSprite(id);
    sheet.alt = "";
    preview.append(sheet);
    label.append(radio, preview, document.createTextNode(name));
    options.append(label);
    radios.set(id, radio);
  }

  const selected = () => options.querySelector(":checked").value;
  const updateBadge = () => { el("hud-trainer-sprite").src = trainerSprite(getTrainer()); };
  const updateAsk = () => { ask.disabled = (gemma.checked && asking) || !message.value.trim(); };
  const invalidate = () => { revision++; reply.textContent = ""; };
  function render() {
    const look = TRAINERS.find(({ id }) => id === (saved || review));
    const unavailable = saved === undefined;
    trigger.title = saved ? "View your trainer" : "Choose your trainer";
    trigger.setAttribute("aria-label", trigger.title);
    el("trainer-title").textContent = saved ? "Your trainer" : review ? "Lock in this trainer?" : "Choose your trainer";
    el("trainer-intro").textContent = unavailable ? "Your trainer profile is unavailable. Reopen to try again." :
      saved ? "This is your permanent look on the map and in the campus room." :
      review ? "Once saved, this look cannot be changed, even on another device." :
      "Preview any look before you commit. Your final choice is permanent for this account.";
    el("trainer-creation").classList.toggle("hidden", unavailable || !!look);
    el("trainer-nickname").classList.toggle("hidden", !saved);
    el("trainer-card").classList.toggle("hidden", !look);
    if (look) {
      el("trainer-card-name").textContent = look.name;
      el("trainer-card-look").textContent = look.look;
      el("trainer-card-sprite").src = trainerSprite(look.id);
    }
    save.classList.toggle("hidden", unavailable || !!saved);
    save.textContent = review ? "Lock in trainer" : "Review trainer";
    cancel.textContent = saved || unavailable ? "Close" : review ? "Keep editing" : "Cancel";
    save.disabled = cancel.disabled = saving;
    updateBadge();
  }
  function setProfile(id) {
    saved = id;
    review = null;
    render();
  }
  function updateMode() {
    invalidate();
    message.value = "";
    el("trainer-prompt-label").textContent = gemma.checked ? "Describe your trainer" : "Find a trainer by color (optional)";
    el("trainer-help").textContent = gemma.checked
      ? "Describe a style and Gemma will suggest a look on this device. Your description stays here."
      : "Pick any look below, or match a color without AI.";
    message.placeholder = gemma.checked ? "A blue cap for exploring campus" : "Blue, green, pink...";
    ask.textContent = gemma.checked ? "Suggest a look" : "Match color";
    updateAsk();
  }
  function setAiStatus(status) {
    gemma.disabled = status !== "ready";
    if (gemma.disabled && gemma.checked) {
      manual.checked = true;
      updateMode();
    }
    const note = status === "ready" ? "Gemma is ready on this device." :
      status === "loading" || status === "checking" ? "Gemma is loading. Manual is available now." :
      "Gemma isn't available. Use Manual to choose a trainer.";
    if (el("trainer-ai-status").textContent !== note) el("trainer-ai-status").textContent = note;
  }
  manual.addEventListener("change", updateMode);
  gemma.addEventListener("change", updateMode);
  render();

  function open(onSaved = null) {
    if (!beforeOpen()) return;
    afterSave = onSaved;
    review = null;
    status.textContent = "";
    manual.checked = true;
    updateMode();
    const current = radios.get(getTrainer());
    current.checked = true;
    render();
    dialog.showModal();
    (saved === null ? current : cancel).focus();
    if (saved === undefined) reloadProfile();
  }
  trigger.addEventListener("click", () => open());
  dialog.addEventListener("cancel", (event) => { if (saving) event.preventDefault(); });
  dialog.addEventListener("close", () => {
    invalidate();
    message.value = "";
    afterSave = null;
  });
  options.addEventListener("change", invalidate);
  message.addEventListener("input", () => { invalidate(); updateAsk(); });
  el("trainer-stylist").addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = message.value.trim();
    const useGemma = gemma.checked && !gemma.disabled;
    if (!text || (useGemma && asking)) return;
    message.value = "";
    const turn = ++revision;
    if (useGemma) asking = true;
    updateAsk();
    if (useGemma) reply.textContent = "Finding a look…";
    try {
      let id, manualFallback = false;
      if (useGemma) {
        try {
          const result = await suggest(text, selected());
          id = result.id;
          manualFallback = result.source !== "gemma4";
        } catch {
          id = matchTrainerColor(text);
          manualFallback = true;
        }
      } else {
        id = matchTrainerColor(text);
      }
      if (turn !== revision || !dialog.open) return;
      if (manualFallback) {
        manual.checked = true;
        updateMode();
      }
      const match = TRAINERS.find((item) => item.id === id);
      const notice = manualFallback ? "Gemma couldn't suggest a look. Switched to Manual. " : "";
      if (match) {
        radios.get(id).checked = true;
        const who = gemma.checked ? "Gemma suggests" : "Local color match:";
        reply.textContent = `${notice}${who} ${match.name} (${match.look}).`;
      } else {
        reply.textContent = `${notice}Try a color like green, or choose a look below.`;
      }
    } finally {
      if (useGemma) asking = false;
      updateAsk();
    }
  });
  cancel.addEventListener("click", () => {
    if (!review) return dialog.close();
    review = null;
    status.textContent = "";
    render();
    radios.get(selected()).focus();
  });
  save.addEventListener("click", async () => {
    if (saved !== null || saving) return;
    if (!review) {
      invalidate();
      review = selected();
      render();
      cancel.focus();
      return;
    }
    const wanted = review;
    saving = true;
    status.textContent = "Saving your trainer…";
    render();
    try {
      const canonical = await choose(wanted);
      setProfile(canonical);
      if (canonical !== wanted) {
        status.textContent = "This account already locked in the trainer shown here.";
      } else {
        const done = afterSave;
        dialog.close();
        done?.();
      }
    } catch {
      if (dialog.open) status.textContent = "Could not confirm the save. Try again to check your account.";
    } finally {
      saving = false;
      render();
      if (dialog.open) (saved ? cancel : save).focus();
    }
  });
  return { open, isOpen: () => dialog.open, hasSaved: () => !!saved, setProfile, setAiStatus,
    reset() { if (dialog.open) dialog.close(); setProfile(undefined); } };
}
