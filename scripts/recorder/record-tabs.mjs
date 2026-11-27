// Like record.mjs, but walks a list of tab URLs in one session (one raw file).
// node record-tabs.mjs <name> <url-base> <tab,tab,...>
import { chromium } from "playwright";
import fs from "node:fs";
const [name, base, tabs] = process.argv.slice(2);
const API_HOST = "api.dev.rooler.ai";
const dir = new URL("../../.recorder/", import.meta.url).pathname;
const ctx = await chromium.launchPersistentContext(dir + "profile", { headless: true, viewport: { width: 1600, height: 1000 } });
const page = ctx.pages()[0] ?? (await ctx.newPage());
const entries = [], pending = [];
page.on("response", (res) => {
  const req = res.request(); let u;
  try { u = new URL(req.url()); } catch { return; }
  if (u.host !== API_HOST) return;
  if (!(res.headers()["content-type"] ?? "").includes("json")) return;
  pending.push(res.json().then((body) => entries.push({ method: req.method(), path: u.pathname, search: u.search, reqBody: req.postData() ?? null, status: res.status(), body }), () => {}));
});
for (const t of tabs.split(",")) {
  const url = base + (base.includes("?") ? "&" : "?") + "tab=" + t;
  await page.goto(url, { waitUntil: "load", timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(8000);
  for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 1200); await page.waitForTimeout(700); }
  console.log(t, entries.length); await Promise.allSettled(pending); fs.writeFileSync(`${dir}raw/${name}.json`, JSON.stringify({ page: page.url(), entries }));
}
await page.waitForTimeout(1500);
await Promise.allSettled(pending);
fs.writeFileSync(`${dir}raw/${name}.json`, JSON.stringify({ page: page.url(), entries }));
console.log(`${name}: ${entries.length} responses, 401s: ${entries.filter((e) => e.status === 401).length}`);
await ctx.close();
