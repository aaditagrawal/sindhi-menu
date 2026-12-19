import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

// Serve the production export. A dev server would rebuild pages with fresh dates.
const origin = "http://127.0.0.1:4100";
let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME });
});
after(() => browser?.close());

async function sunday(t, path = "/") {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.clock.install({ time: new Date("2026-12-20T18:28:00Z") });
  await page.clock.pauseAt(new Date("2026-12-20T18:29:30Z"));
  await page.goto(origin + path, { waitUntil: "networkidle" });
  return page;
}

async function expectMonday(page, menu, status) {
  await page.getByText(`menu${menu} (${status})`, { exact: true }).waitFor({ timeout: 3000 });
  await page.getByText("Monday • Dec 21").waitFor({ timeout: 3000 });
  assert.equal(await page.locator("#menu-selector").inputValue(), String(menu));
  assert.equal(
    await page.getByTitle("View full week menu").getAttribute("href"),
    `/week/${menu}/full/`,
  );
  // Both menus serve paneer on Monday. Only menu 3 lists Jeera rice.
  await page.getByText("Jeera rice", { exact: true }).waitFor({
    state: menu === 3 ? "visible" : "hidden",
    timeout: 3000,
  });
}

test("the minute tick updates the rotation, dishes, dates and full-week link together", async (t) => {
  const page = await sunday(t);
  assert.equal(await page.locator("#menu-selector").inputValue(), "3");
  await page.clock.fastForward(60000);
  await expectMonday(page, 4, "Current");
  await page.selectOption("#menu-selector", "3");
  await expectMonday(page, 3, "Override");
});

test("a pinned rotation advances dates and keeps them on reset", async (t) => {
  const page = await sunday(t);
  await page.selectOption("#menu-selector", "4");
  await page.getByText("menu4 (Override)").waitFor();
  await page.clock.fastForward(60000);
  await expectMonday(page, 4, "Override");
  await page.getByRole("button", { name: "Reset" }).click();
  await expectMonday(page, 4, "Current");
});

test("choosing the previous rotation after midnight pins it instead of resetting", async (t) => {
  const page = await sunday(t);
  await page.selectOption("#menu-selector", "4");
  await page.getByText("menu4 (Override)").waitFor();
  await page.clock.fastForward(60000);
  await page.selectOption("#menu-selector", "3");
  await expectMonday(page, 3, "Override");
});

test("full-week dates advance even on a static numbered route", async (t) => {
  const page = await sunday(t, "/week/4/full/");
  assert.match(await page.locator("body").innerText(), /Dec 14/);
  await page.clock.fastForward(60000);
  await page.getByText("Dec 21", { exact: true }).last().waitFor({ timeout: 3000 });
  assert.match(await page.locator("body").innerText(), /Dec 26/);
});

test("a pending selection hides the old dishes and reset cancels it", async (t) => {
  const page = await sunday(t, "/week/3/");
  const intercepted = new Promise((resolve) => page.route("**/menu4.json", resolve));
  await page.selectOption("#menu-selector", "4");
  const route = await intercepted;
  assert.equal(await page.getByLabel("Menu items").count(), 0);
  await page.getByRole("button", { name: "Reset" }).click();
  await route.continue();
  await page.getByText("menu3 (Current)").waitFor({ timeout: 3000 });
  assert.match(await page.locator("body").innerText(), /Jeera rice/);
});

test("a failed selection offers a retry without relabeling old dishes", async (t) => {
  const page = await sunday(t, "/week/3/");
  await page.route("**/menu4.json", (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.selectOption("#menu-selector", "4");
  const retry = page.getByRole("button", { name: "Try again" });
  await retry.waitFor({ timeout: 3000 });
  assert.equal(await page.getByLabel("Menu items").count(), 0);
  await retry.click();
  await page.getByText("Paneer masala", { exact: true }).waitFor({ timeout: 3000 });
  assert.equal(await page.locator("#menu-selector").inputValue(), "4");
  assert.doesNotMatch(await page.locator("body").innerText(), /Jeera rice/);
});
