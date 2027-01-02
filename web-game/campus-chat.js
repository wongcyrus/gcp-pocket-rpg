const CODE = /^[A-HJKMNP-Z2-9]{10}$/;
const MAX_MESSAGES = 30;

export function validChatText(text) {
  return typeof text === "string" && !!text.trim() && text.length <= 480 &&
    Array.from(text).length <= 240 && !/[\p{Cc}\p{Cs}]/u.test(text);
}

export function mountCampusChat(send, canOpen) {
  const el = (id) => document.getElementById(id);
  const dialog = el("campus-chat-dialog");
  const trigger = el("btn-campus-chat");
  const code = el("chat-share-code");
  const input = el("chat-text");
  const redeem = el("chat-redeem-code");
  const status = el("chat-status");
  const history = el("chat-history");
  let online = false, phase = "idle", expires;
  let nearbyCount = 0;
  let custom = false, writing = false, quiet = false;
  const quick = el("chat-quick");
  const compose = el("btn-chat-compose");
  const composer = () => writing ? input : quick;

  function isSessionActive() {
    return phase !== "idle" || dialog.open;
  }

  function syncTriggerVisibility() {
    const visible = online && (nearbyCount > 0 || isSessionActive());
    trigger.classList.toggle("hidden", !visible);
    if (!visible && document.activeElement === trigger) {
      el("hud-trainer-pill")?.focus({ preventScroll: true });
    }
  }

  function setComposer(write) {
    const active = document.activeElement;
    writing = custom && write;
    el("chat-send-form").classList.toggle("hidden", !writing);
    el("chat-quick-form").classList.toggle("hidden", writing);
    compose.classList.toggle("hidden", !custom);
    compose.textContent = writing ? "Use quick messages" : "Write a message";
    el("chat-mode-note").textContent = writing ? "Gemma checks each message" :
      custom ? "Quick messages" : "Quick messages only";
    if (dialog.open && phase === "connected" && dialog.contains(active) && active.closest(".hidden")) composer().focus();
  }

  function minimize() {
    if (!dialog.open) return;
    const hadFocus = dialog.contains(document.activeElement);
    dialog.close();
    trigger.setAttribute("aria-expanded", "false");
    if (quiet) trigger.textContent = "Private chat";
    syncTriggerVisibility();
    const triggerVisible = !trigger.classList.contains("hidden");
    if (hadFocus) (online && triggerVisible ? trigger : el("hud-trainer-pill")).focus({ preventScroll: true });
  }

  function show(next, note) {
    const active = document.activeElement;
    phase = next;
    status.textContent = note;
    trigger.textContent = next === "request" && !quiet ? "Chat request" : "Private chat";
    el("chat-start").classList.toggle("hidden", next !== "idle");
    el("chat-invite").classList.toggle("hidden", next !== "code");
    el("btn-chat-accept").classList.toggle("hidden", next !== "request");
    el("chat-conversation").classList.toggle("hidden", next !== "connected");
    el("chat-mode-note").classList.toggle("hidden", next !== "connected");
    const leave = el("btn-chat-leave");
    leave.classList.toggle("hidden", next === "idle" || next === "closing");
    leave.textContent = next === "connected" ? "End chat" : next === "request" ? "Decline request" : "Cancel";
    syncTriggerVisibility();
    if (dialog.open && dialog.contains(active) && (next === "connected" || active.closest(".hidden"))) {
      (next === "idle" ? el("btn-chat-invite") : next === "closing" ? el("btn-chat-back") :
        next === "connected" ? composer() : leave).focus();
    }
  }

  function reset(note = "Not connected.", next = "idle") {
    clearTimeout(expires);
    code.value = redeem.value = input.value = "";
    history.replaceChildren();
    show(next, note);
    setComposer(false);
    el("chat-help").open = false;
  }

  function leave(note) {
    if (phase !== "closing" && phase !== "idle" && online && send({ type: "chat_leave" })) {
      reset(note, "closing");
    }
  }

  trigger.addEventListener("click", () => {
    if (!online) return;
    if (dialog.open) return minimize();
    if (!canOpen()) return;
    dialog.show();
    trigger.setAttribute("aria-expanded", "true");
    trigger.textContent = phase === "request" ? "Chat request" : "Private chat";
    history.scrollTop = history.scrollHeight;
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      minimize();
    }
  });
  el("btn-chat-back").addEventListener("click", minimize);
  compose.addEventListener("click", () => {
    if (!custom || phase !== "connected") return;
    setComposer(!writing);
    composer().focus();
  });
  el("btn-chat-invite").addEventListener("click", () => {
    if (phase === "idle" && send({ type: "chat_invite" })) show("inviting", "Creating invite…");
  });
  el("chat-redeem-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (phase !== "idle") return;
    const value = redeem.value.trim().toUpperCase();
    if (!CODE.test(value)) {
      status.textContent = "Enter the 10-character code shared by your classmate.";
      return;
    }
    if (send({ type: "chat_redeem", code: value })) {
      redeem.value = "";
      show("waiting", "Waiting for your classmate to accept…");
    }
  });
  el("btn-chat-copy").addEventListener("click", async () => {
    if (phase !== "code") return;
    const value = code.value;
    try {
      await navigator.clipboard.writeText(value);
      if (phase === "code" && value === code.value) status.textContent = "Copied. Share the code outside the game.";
    } catch {
      if (phase !== "code" || value !== code.value) return;
      code.focus(); code.select();
      status.textContent = "Copy the selected code and share it outside the game.";
    }
  });
  el("btn-chat-accept").addEventListener("click", () => {
    if (phase === "request" && send({ type: "chat_accept" })) show("accepting", "Connecting…");
  });
  el("btn-chat-leave").addEventListener("click", () => leave("Chat ended."));
  el("chat-quick-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (phase === "connected" && quick.value) send({ type: "chat_send", text: quick.value });
  });
  el("chat-send-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (phase !== "connected" || !custom) return;
    const text = input.value.trim();
    if (!validChatText(text)) {
      status.textContent = "Use 1–240 characters of single-line text.";
    } else if (send({ type: "chat_send", text })) {
      input.value = "";
      input.focus();
    }
  });

  function receive(frame) {
    if (!online) return;
    if (phase === "closing") {
      // A peer's simultaneous departure or invite expiry is not the reply to our own leave.
      if (frame.type === "chat_closed" && frame.requested !== false) reset(status.textContent);
      return;
    }
    switch (frame.type) {
      case "chat_code": {
        if (phase !== "inviting") return;
        const ms = frame.expires_at * 1000 - Date.now();
        if (typeof frame.code !== "string" || !CODE.test(frame.code) ||
            !Number.isSafeInteger(frame.expires_at) || ms <= 0) return leave("Invite unavailable.");
        code.value = frame.code;
        const until = new Date(frame.expires_at * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        show("code", `Share this code outside the game. Expires at ${until}.`);
        expires = setTimeout(() => leave("Invite expired."), ms);
        break;
      }
      case "chat_request":
        if (phase !== "code") return;
        code.value = "";
        show("request", "Someone entered your code. Accept only if you expected this request.");
        break;
      case "chat_connected":
        if (phase !== "waiting" && phase !== "accepting") return;
        clearTimeout(expires);
        show("connected", "");
        break;
      case "chat_message": {
        if (phase !== "connected" || !validChatText(frame.text) || typeof frame.self !== "boolean") return;
        const item = document.createElement("li");
        item.textContent = `${frame.self ? "You" : frame.name || "Classmate"}: ${frame.text}`;
        const atEnd = history.scrollHeight - history.clientHeight - history.scrollTop <= 2;
        if (history.childElementCount >= MAX_MESSAGES) history.firstElementChild.remove();
        history.append(item);
        if (atEnd || frame.self) history.scrollTop = history.scrollHeight;
        if (!quiet && !dialog.open && !frame.self) trigger.textContent = "New chat message";
        break;
      }
      case "chat_error":
        if (["inviting", "waiting", "accepting"].includes(phase)) reset("Could not connect. Check the code or try again later.");
        else status.textContent = "Chat action unavailable. Please try again later.";
        break;
      case "chat_closed":
        reset("Chat ended.");
        break;
    }
  }

  return { receive, minimize, resetSpace() {
    minimize();
    if (phase === "idle") reset("Create or enter a new code in this room.");
    else leave("Chat ended when you changed rooms.");
  }, setQuiet(value) {
    quiet = value;
    if (quiet) minimize();
    trigger.textContent = !quiet && phase === "request" ? "Chat request" : "Private chat";
  }, setPolicy(profile, rejected) {
    custom = profile?.custom === true;
    const phrases = profile?.phrases || [];
    if (quick.options.length !== phrases.length || phrases.some((p, i) => p !== quick.options[i]?.value)) {
      quick.replaceChildren(...phrases.map((text) => new Option(text, text)));
    }
    if (!custom) input.value = "";
    setComposer(writing);
    if (rejected === "message" && phase === "connected") status.textContent = "Message not sent. Rephrase it or use a quick message.";
  }, setOnline(value) {
    if (online === value) return;
    online = value;
    if (!online) {
      nearbyCount = 0;
      minimize();
      if (document.activeElement === trigger) el("hud-trainer-pill").focus({ preventScroll: true });
      reset();
    }
    syncTriggerVisibility();
  }, setNearbyCount(count) {
    const next = Math.max(0, Number(count) || 0);
    if (nearbyCount === next) return;
    nearbyCount = next;
    syncTriggerVisibility();
  } };
}
