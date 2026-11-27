// Records "Create load" attempts that the app blocks (driver can't be dispatched).
// node record-create-load.mjs <name> <broker search> <driver search>
// Writes .recorder/raw/<name>.json — every API response, including the blocked POST.
import { chromium } from "playwright";
import fs from "node:fs";
const [name, broker, driver] = process.argv.slice(2);
const dir = new URL("../../.recorder/", import.meta.url).pathname;
const RATECON = `${process.env.HOME}/Downloads/Rate Confirmation TRL-118811.pdf`;
const ctx = await chromium.launchPersistentContext(dir + "profile", { headless: true, viewport: { width: 1600, height: 1000 } });
const p = ctx.pages()[0] ?? (await ctx.newPage());
const entries = [], pending = [];
p.on("response", (res) => {
  const req = res.request(); let u; try { u = new URL(req.url()); } catch { return; }
  if (u.host !== "api.dev.rooler.ai" || !(res.headers()["content-type"] ?? "").includes("json")) return;
  pending.push(res.json().then((body) => entries.push({ method: req.method(), path: u.pathname, search: u.search, reqBody: null, status: res.status(), body }), () => {}));
});
const shot = (s) => p.screenshot({ path: `${dir}shots/${name}-${s}.png` });
await p.goto("http://localhost:3000/acme-inc/loads/create?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d", { waitUntil: "networkidle", timeout: 90000 }).catch(() => {});
await p.waitForTimeout(5000);
await p.mouse.click(834, 235); await p.waitForTimeout(1200);
await p.getByPlaceholder(/Search brokers/i).fill(broker); await p.waitForTimeout(2500);
await shot("1");
await p.getByText(new RegExp(broker, "i")).last().click(); await p.waitForTimeout(800);
await p.mouse.click(834, 293); await p.waitForTimeout(1200);
await p.locator("input[placeholder*='Search' i]:visible").last().fill(driver); await p.waitForTimeout(2500);
await shot("2");
await p.getByText(new RegExp(driver, "i")).last().click(); await p.waitForTimeout(800);
await p.locator("input[type=file]").first().setInputFiles(RATECON); await p.waitForTimeout(1500);
await shot("3");
await p.getByRole("button", { name: "Create load" }).click();
for (let i = 0; i < 40 && !entries.some((e) => e.method !== "GET"); i++) await p.waitForTimeout(1500);
await p.waitForTimeout(1500);
await shot("4");
await Promise.all(pending);
const post = entries.filter((e) => e.method !== "GET");
console.log(name, entries.length, "responses; writes:", post.map((e) => `${e.method} ${e.path} ${e.status} ${JSON.stringify(e.body).slice(0, 220)}`).join(" | "));
fs.writeFileSync(`${dir}raw/${name}.json`, JSON.stringify({ page: "create load (blocked)", entries }));
await ctx.close();
