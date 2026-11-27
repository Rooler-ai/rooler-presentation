#!/usr/bin/env node
/** Driver and truck page tabs (2×, 1600×1000) → public/screens/tab-<driver|truck>-<tab>.png, + where each tab sits → tab-cursor.json */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
const BASE = process.env.DECK_URL ?? "http://localhost:3200/acme-inc";
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../public/screens");
const SETS = {
  driver: ["/hr/drivers/2e64eb09-4924-4503-a7d8-e873d1e35547", (process.env.DRIVER_TABS ?? "main,documents,fleet,trips,safety,events,hr").split(",")],
  truck: ["/fleet/trucks/d36fe4bb-7233-451f-8aa7-692939cdb9d3", (process.env.TRUCK_TABS ?? "main,maintenance,documents,pti,inspections,claims,history").split(",")],
};
const only = process.argv.slice(2);
const b = await chromium.launch();
const pos = fs.existsSync(path.join(OUT, "tab-cursor.json")) ? JSON.parse(fs.readFileSync(path.join(OUT, "tab-cursor.json"), "utf8")) : {};
for (const [who, [p, tabs]] of Object.entries(SETS)) {
  if (only.length && !only.includes(who)) continue;
  const page = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  for (const t of tabs) {
    await page.goto(BASE + p + "?tab=" + t, { waitUntil: "load", timeout: 180000 });
    await page.waitForTimeout(7000);
    await page.mouse.move(1590, 990);
    const bb = await page.locator(`a[href*="tab=${t}"]`).first().boundingBox();
    if (bb) pos[`${who}-${t}`] = { x: Math.round(bb.x + bb.width / 2), y: Math.round(bb.y + bb.height / 2) };
    await page.screenshot({ path: path.join(OUT, `tab-${who}-${t}.png`) });
    console.log(who, t, pos[`${who}-${t}`]);
  }
  await page.close();
}
fs.writeFileSync(path.join(OUT, "tab-cursor.json"), JSON.stringify(pos, null, 1));
await b.close();
