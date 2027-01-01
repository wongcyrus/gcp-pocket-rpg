import assert from "node:assert/strict";
import test from "node:test";
import { createAuthSession, refreshFirebaseToken } from "../web-game/auth-session.js";

test("a late Firebase refresh cannot replace credentials from a new sign-in", async (t) => {
  const auth = createAuthSession();
  const state = { authConfig: { api_key: "fixture" }, idToken: "first", refreshToken: "first-refresh" };
  let finish;
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true, json: () => new Promise((resolve) => { finish = resolve; }),
  }));
  const pending = refreshFirebaseToken(state, auth.signal);
  await Promise.resolve();
  auth.change();
  Object.assign(state, { idToken: "second", refreshToken: "second-refresh" });
  finish({ id_token: "expired-session", refresh_token: "expired-refresh" });
  assert.equal(await pending, false);
  assert.equal(state.idToken, "second");
  assert.equal(state.refreshToken, "second-refresh");
});
