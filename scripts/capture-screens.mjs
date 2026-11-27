#!/usr/bin/env node
/**
 * Captures the deck's visuals from the app pages running in this project
 * (localhost:3200/acme-inc/…, recorded + masked data) as 2× PNGs in
 * public/screens/. Slides show these images: instant, no app boot on stage.
 *
 *   node scripts/capture-screens.mjs [name …]     (dev server must be running)
 *
 * Each shot: a page, a viewport width, optional actions, then a clip
 * (natural px) or an element. Clips are 16:10 unless a height is given.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.DECK_URL ?? "http://localhost:3200/acme-inc";
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../public/screens");
const LOAD = "a1a761f0-4f10-47fc-932d-cfdbf2d2f13e";
const DRIVER = "2e64eb09-4924-4503-a7d8-e873d1e35547";

const clip = (x, y, w, h = Math.round(w / 1.6)) => ({ x, y, width: w, height: h });

const SHOTS = {
  // Cover monitor: the live board as a whole screen (Studio Display screen ratio ≈ 1.74).
  "cover-live-board": { path: "/dispatch/live-board", width: 1600, height: 920, full: true },
  // Dispatch bento
  "live-board": { path: "/dispatch/live-board", width: 1920, clip: clip(240, 100, 1190) },
  "route-map": { path: `/loads/${LOAD}`, width: 1440, clip: clip(40, 396, 560) },
  "road-alerts": { path: `/loads/${LOAD}`, width: 1440, clickText: "Road alerts", clip: clip(40, 240, 940) },
  "fuel-economy": { path: "/fuel/economy", width: 1440, clip: clip(10, 52, 760) },
  // Driver score card, both tabs
  "score-safety": { path: `/hr/drivers/${DRIVER}`, width: 1600, hover: 'button[aria-label*="Behavior"]', element: "[data-radix-popper-content-wrapper] > *" },
  "score-behavior": { path: `/hr/drivers/${DRIVER}`, width: 1600, hover: 'button[aria-label*="Behavior"]', tab: 1, element: "[data-radix-popper-content-wrapper] > *" },
};

const wanted = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();

for (const [name, s] of Object.entries(SHOTS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const page = await browser.newPage({ viewport: { width: s.width, height: s.height ?? 1100 }, deviceScaleFactor: 2 });
  await page.goto(BASE + s.path, { waitUntil: "load", timeout: 180_000 });
  await page.waitForTimeout(7000);
  if (s.clickText) {
    await page.locator("button", { hasText: s.clickText }).first().click();
    await page.waitForTimeout(2500);
  }
  if (s.hover) {
    await page.locator(s.hover).first().hover();
    await page.waitForTimeout(1200);
    if (s.tab !== undefined) {
      await page.locator('[role="tab"]').nth(s.tab).click();
      await page.waitForTimeout(1000);
    }
  }
  const file = path.join(OUT, `${name}.png`);
  if (s.element) await page.locator(s.element).first().screenshot({ path: file });
  else await page.screenshot({ path: file, clip: s.clip, fullPage: false });
  console.log("saved", name);
  await page.close();
}
await browser.close();
