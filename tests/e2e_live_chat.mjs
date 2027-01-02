// Launched by e2e_deployed_classroom.py --browser; fixture credentials stay on stdin.
import assert from "node:assert/strict";
import { chromium } from "playwright";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const { origin, users } = JSON.parse(input);
assert.match(origin, /^https:\/\/gcp-pocket-hk-[0-9a-f]{8}-web\.web\.app$/);
const browser = await chromium.launch({ headless: true });
let stage = "sign-in";
try {
  const pages = await Promise.all(users.map(async ({ email, password }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(40000);
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    await page.locator("#input-signin-email").fill(email);
    await page.locator("#input-signin-password").fill(password);
    await page.locator("#btn-signin-submit").click();
    await page.locator("#modal-signin").waitFor({ state: "hidden" });
    await page.locator('#modal-connect [data-close="modal-connect"]').click();
    const skip = page.locator("#btn-story-skip");
    if (await skip.isVisible()) await skip.click();
    const create = page.getByRole("button", { name: "Create trainer", exact: true });
    if (await create.isVisible()) {
      await create.click();
      await page.getByRole("button", { name: "Review trainer" }).click();
      await page.getByRole("button", { name: "Lock in trainer" }).click();
    }
    await page.locator("#campus-gate").waitFor({ state: "hidden" });
    return page;
  }));
  stage = "same-floor presence";
  await pages[0].getByText("Online · 1 nearby", { exact: true }).waitFor();
  for (const page of pages) await page.getByRole("button", { name: "Private chat" }).click();
  const [owner, guest] = pages;
  async function requestChat() {
    await owner.getByRole("button", { name: "Create invite code" }).click();
    const invite = owner.locator("#chat-share-code");
    await invite.waitFor();
    await guest.getByLabel("Or enter their code").fill(await invite.inputValue());
    await guest.getByRole("button", { name: "Request chat" }).click();
  }
  stage = "decline and create a new invite";
  await requestChat();
  await owner.getByRole("button", { name: "Decline request" }).click();
  stage = "re-pair by code and mutual consent";
  await requestChat();
  await owner.getByRole("button", { name: "Accept request" }).click();
  stage = "private message and teardown";
  await owner.getByLabel("Quick message", { exact: true }).selectOption("Ready for the lab?");
  await owner.getByRole("button", { name: "Send quick message" }).click();
  await guest.locator("#chat-history li").filter({ hasText: "Ready for the lab?" }).waitFor();
  await guest.getByRole("button", { name: "End chat" }).click();
  await owner.getByText("Chat ended.", { exact: true }).waitFor();
  console.log("PASS: two live Chromium sessions declined, re-paired and exchanged a private message");
} catch {
  throw new Error(`Deployed browser check failed at ${stage}`);
} finally {
  await browser.close();
}
