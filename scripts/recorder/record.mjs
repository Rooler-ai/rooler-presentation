// Records every JSON API response while visiting app pages with the saved session.
// node record.mjs <name> <url> [--wait=ms] [--scroll] [--click="css"]...
// Writes raw/<name>.json  →  { page, entries: [{ method, path, search, reqBody, status, body }] }
import { chromium } from "playwright";
import fs from "node:fs";

const [name, url, ...rest] = process.argv.slice(2);
const opts = { wait: 8000, scroll: false, clicks: [], shot: false };
for (const a of rest) {
  if (a.startsWith("--wait=")) opts.wait = +a.slice(7);
  else if (a === "--scroll") opts.scroll = true;
  else if (a === "--shot") opts.shot = true;
  else if (a.startsWith("--click=")) opts.clicks.push(a.slice(8));
}

const API_HOST = "api.dev.rooler.ai";
const dir = new URL("../../.recorder/", import.meta.url).pathname;
fs.mkdirSync(dir + "raw", { recursive: true });
fs.mkdirSync(dir + "shots", { recursive: true });

const ctx = await chromium.launchPersistentContext(dir + "profile", {
  headless: true,
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 2,
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
// RECORD_TABLE='{"<tableId>":{...}}' — the app's saved table settings, set before it boots.
if (process.env.RECORD_TABLE) {
  const tables = Object.fromEntries(Object.entries(JSON.parse(process.env.RECORD_TABLE)).map(([id, cfg]) => [id, { columnOrder: [], columnVisibility: {}, columnSizing: {}, ...cfg }]));
  await page.addInitScript((v) => localStorage.setItem("rooler-table-settings", v), JSON.stringify({ state: { tables }, version: 0 }));
}
const entries = [];
const pending = [];

page.on("response", (res) => {
  const req = res.request();
  let u;
  try { u = new URL(req.url()); } catch { return; }
  if (u.host !== API_HOST) return;
  const ct = res.headers()["content-type"] ?? "";
  if (!ct.includes("json")) return;
  pending.push(
    res.json().then(
      (body) => entries.push({
        method: req.method(),
        path: u.pathname,
        search: u.search,
        reqBody: req.postData() ?? null,
        status: res.status(),
        body,
      }),
      () => {},
    ),
  );
});

await page.goto(url, { waitUntil: "networkidle", timeout: 90_000 }).catch(() => {});
await page.waitForTimeout(opts.wait);
for (const sel of opts.clicks) {
  try {
    await page.locator(sel).first().click({ timeout: 8000 });
    await page.waitForTimeout(3000);
  } catch (e) { console.log("click failed:", sel); }
}
if (opts.scroll) {
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 1200); await page.waitForTimeout(900); }
}
await page.waitForTimeout(1500);
await Promise.allSettled(pending);
if (opts.shot) await page.screenshot({ path: `${dir}shots/${name}.png` });
fs.writeFileSync(`${dir}raw/${name}.json`, JSON.stringify({ page: page.url(), entries }, null, 0));
console.log(`${name}: ${entries.length} responses  (${page.url()})`);
await ctx.close();
