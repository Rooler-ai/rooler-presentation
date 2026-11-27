#!/usr/bin/env node
/** Driver page states for the cursor slide + where the cursor must land (natural px, 1600×1000). */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
const URL_ = (process.env.DECK_URL ?? "http://localhost:3200/acme-inc") + "/hr/drivers/2e64eb09-4924-4503-a7d8-e873d1e35547";
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../public/screens");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await p.goto(URL_, { waitUntil: "load", timeout: 180000 });
await p.waitForTimeout(8000);
const pill = p.locator('button[aria-label*="Behavior"]').first();
const pb = await pill.boundingBox();
await p.screenshot({ path: path.join(OUT, "driver-closed.png") });
await pill.hover(); await p.waitForTimeout(1200);
// "Pulling it down" starts folded past 5 rows — open it, as a user would, so the card shows why
const pull = p.locator('[data-radix-popper-content-wrapper] button:has-text("Pulling it down")').first();
if ((await pull.getAttribute("aria-expanded").catch(() => null)) === "false") { await pull.click(); await p.waitForTimeout(600); }
const tab = p.locator('[role="tab"]').nth(1);
const tb = await tab.boundingBox();
await p.screenshot({ path: path.join(OUT, "driver-safety.png") });
await tab.click(); await p.waitForTimeout(1000);
await p.screenshot({ path: path.join(OUT, "driver-behavior.png") });
const c = (bb) => ({ x: Math.round(bb.x + bb.width / 2), y: Math.round(bb.y + bb.height / 2) });
fs.writeFileSync(path.join(OUT, "driver-cursor.json"), JSON.stringify({ pill: c(pb), tab: c(tb) }));
console.log({ pill: c(pb), tab: c(tb) });
await b.close();
