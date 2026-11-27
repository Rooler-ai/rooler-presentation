#!/usr/bin/env node
/**
 * Dispatch blocked by HR and Safety, on the real create-load page (1600×1000 @2×).
 * Both 409s were recorded from the dev API (scripts/recorder/record-create-load.mjs);
 * each run serves one of them as the POST /loads/auto fixture. Names masked.
 *   create-hr      leave not ended (HR)         create-safety  can't drive (Safety · Compliance)
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public/screens");
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, "public/mock/index.json"), "utf8"));
const postFile = idx["POST /api/v1/loads/auto"];
const RATECON = `${process.env.HOME}/Downloads/Rate Confirmation TRL-118811.pdf`;
const raw = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, `.recorder/raw/${n}.json`), "utf8")).entries.find((e) => e.method === "POST").body;
// the masked name of each driver, from the drivers fixture
const drivers = JSON.parse(fs.readFileSync(path.join(ROOT, "public/mock", idx["GET /api/v1/drivers"]), "utf8"));
const nameOf = (uuid) => { for (const v of drivers) for (const d of v.body.items ?? []) if (d.uuid === uuid) return d.full_name ?? d.user?.full_name; };
const UNAL = nameOf("568d85d9-af2f-4ceb-bd0f-99f6bba96f68");
const ALEX = nameOf("2e64eb09-4924-4503-a7d8-e873d1e35547");
const mask = (o) => JSON.parse(JSON.stringify(o).replace(/UNAL CANBOLAT/g, UNAL).replace(/Alex\s+Boznikov/g, ALEX));
const RUNS = [
  { shot: "create-hr", broker: "CW Carriers", search: "UNAL", driver: UNAL, body: mask(raw("create-unal")) },
  { shot: "create-safety", broker: "CH Robinson", search: "Boznikov", driver: ALEX, body: mask(raw("create-alex")) },
  // Fleet — ILLUSTRATIVE: no such backend rule yet (truck blocks exist: open safety defect,
  // expired periodic inspection). Message written to the app's tone, by request.
  { shot: "create-pti", broker: "CH Robinson", search: "", driver: null,
    body: (name) => ({ detail: `${name} hasn't sent today's pre-trip inspection. Ask the driver to send the PTI from the app before assigning loads.` }) },
];
console.log("masked:", UNAL, "/", ALEX);
const b = await chromium.launch();
for (const r of RUNS) {
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  if (r.shot === "create-pti") {
    // any driver search answers with the full driver list (Lena Diaz is on it)
    const base = drivers.find((v) => !/search=/.test(v.search));
    await p.route(`**/mock/${idx["GET /api/v1/drivers"]}`, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify([base]) }));
  }
  await p.route(`**/mock/${postFile}`, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify([{ search: "", status: 409, body: typeof r.body === "function" ? r.body(r.driver) : r.body }]) }));
  await p.goto("http://localhost:3200/acme-inc/loads/create?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d", { waitUntil: "load" });
  await p.waitForTimeout(6000);
  const box = async (txt) => { const l = p.getByText(txt, { exact: true }).first(); const bb = await l.boundingBox(); return bb; };
  await p.mouse.click(800, 194); await p.waitForTimeout(1000);
  await p.getByPlaceholder(/Search brokers/i).fill(r.broker); await p.waitForTimeout(1500);
  await p.getByText(new RegExp(r.broker, "i")).last().click(); await p.waitForTimeout(800);
  await p.mouse.click(800, 252); await p.waitForTimeout(1000);
  await p.locator("input[placeholder*='Search' i]:visible").last().fill(r.search ?? ""); await p.waitForTimeout(1500);
  if (r.driver) await p.locator("[cmdk-item]", { hasText: r.driver }).first().click();
  else {
    const items = p.locator("[cmdk-item]:not([data-disabled=true])").filter({ hasNotText: /^None$/ });
    let item;
    for (let i = 0; i < (await items.count()); i++) {
      const n = (await items.nth(i).innerText()).split("\n")[0].trim();
      if (n && n !== UNAL && n !== ALEX) { item = items.nth(i); r.driver = n; break; }
    }
    await item.click();
  } await p.waitForTimeout(800);
  await p.locator("input[type=file]").first().setInputFiles(RATECON); await p.waitForTimeout(1200);
  const btn = p.getByRole("button", { name: "Create load" }); const bb = await btn.boundingBox();
  console.log(r.shot, "create button", Math.round(bb.x + bb.width / 2), Math.round(bb.y + bb.height / 2));
  if (r.shot === "create-hr") await p.screenshot({ path: path.join(OUT, "create-form.png") });
  await btn.click(); await p.waitForTimeout(2500);
  await p.screenshot({ path: path.join(OUT, `${r.shot}.png`) });
  await p.close();
}
await b.close();
