export function createAuthSession() {
  let current = new AbortController();
  globalThis.window?.addEventListener("pagehide", () => current.abort());
  globalThis.window?.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
  });
  return {
    get signal() { return current.signal; },
    change() {
      current.abort();
      current = new AbortController();
      return current.signal;
    },
  };
}

export async function refreshFirebaseToken(state, session, signal) {
  if (!state.refreshToken || !state.authConfig.api_key) return false;
  const url = `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(state.authConfig.api_key)}`;
  try {
    session.throwIfAborted();
    const res = await fetch(url, {
      method: "POST",
      signal: signal || session,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: state.refreshToken }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data.id_token || session.aborted || signal?.aborted) return false;
    state.idToken = data.id_token;
    if (data.refresh_token) state.refreshToken = data.refresh_token;
    sessionStorage.setItem("gcp_rpg_id_token", state.idToken);
    sessionStorage.setItem("gcp_rpg_refresh_token", state.refreshToken);
    return true;
  } catch {
    return false;
  }
}
