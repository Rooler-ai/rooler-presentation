#!/usr/bin/env node
/**
 * Hiring slide, "Consents and the application" beat: the candidate's own pages on a phone,
 * step by step, as the driver taps through them → public/screens/phone-<name>.png (390×844 @2×).
 *   consents-0 … consents-4   the consent forms: top · document 1 ticked · all ticked, at the
 *                             signature · signature ticked · signed
 *   app-0 … app-6             the application: the share box · ticked · page 1 (filled) ·
 *                             page 1 further down · Review and sign · signed off · sent
 * Data: scripts/fixups.mjs "hiring-phone" (the link token is a fixture name). Where each tap
 * lands (CSS px of the 390×844 viewport) → .recorder/boxes-hiring-phone.json.
 */
import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";

const BASE = (process.env.DECK_URL ?? "http://localhost:3200/acme-inc").replace(/\/acme-inc$/, "");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public/screens");
const TOKEN = "demo-marcus-reed";
const CLOCK = "2026-11-26T14:30:00Z";
const boxes = {};

const b = await chromium.launch();
async function open(url, mock = {}) {
  const page = await b.newPage({ viewport: { width: 390, height: 776 }, deviceScaleFactor: 2, timezoneId: "America/Chicago" });
  page.on("pageerror", (e) => console.log("page error:", e.message));
  await page.clock.setFixedTime(new Date(CLOCK));
  await page.route("**/mock/index.json", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), ...mock } });
  });
  await page.goto(BASE + url, { waitUntil: "load", timeout: 180000 });
  await page.waitForTimeout(5000);
  return page;
}
const shot = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, `phone-${name}.png`) }); console.log("saved", name); };
const box = async (page, key, loc) => {
  const r = await loc.first().boundingBox();
  boxes[key] = r && { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) };
};
const bottom = (page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

const CK = `GET /api/v1/public/hiring/consents/${TOKEN}`;
const AK = `/api/v1/public/hiring/applications/${TOKEN}`;

// ---- consents
{
  let p = await open(`/hiring/consents/${TOKEN}`);
  await box(p, "consents-tick", p.locator('[data-consent-document] button[role="checkbox"]'));
  await shot(p, "consents-0");
  await p.close();
  p = await open(`/hiring/consents/${TOKEN}`, { [CK]: "hiring-consents-1.json" });
  await shot(p, "consents-1");
  await p.close();
  p = await open(`/hiring/consents/${TOKEN}`, { [CK]: "hiring-consents-all.json" });
  await bottom(p);
  await shot(p, "consents-2");
  const intent = p.locator('button[role="checkbox"]').last();
  await box(p, "consents-intent", intent);
  await intent.click();
  await shot(p, "consents-3");
  const sign = p.locator('button:has-text("Sign and submit")');
  await box(p, "consents-sign", sign);
  await sign.click();
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, "consents-4");
  await p.close();
}

// ---- the application
{
  let p = await open(`/hiring/applications/${TOKEN}`);
  await bottom(p);
  await shot(p, "app-0");
  const share = p.locator('button[role="checkbox"]').last();
  await box(p, "app-share", share);
  await share.click();
  await shot(p, "app-1");
  const go = p.locator('button:has-text("Complete my application")');
  await box(p, "app-complete", go);
  await go.click();
  await p.waitForTimeout(2500);
  await shot(p, "app-2");
  await p.evaluate(() => window.scrollTo(0, 520));
  await shot(p, "app-3");
  await p.close();

  // straight to the last page (the draft resumes there) → Review and sign
  p = await open(`/hiring/applications/${TOKEN}`, {
    [`GET ${AK}`]: "hiring-application-start-shared.json",
    [`GET ${AK}/draft`]: "hiring-application-draft-16.json",
  });
  await p.locator('button:has-text("my application")').click();
  await p.waitForTimeout(2500);
  await p.locator('button:has-text("Review and sign")').click();
  await p.waitForTimeout(3000);
  await bottom(p);
  await shot(p, "app-4");
  const intent = p.locator('button[role="checkbox"]').last();
  await box(p, "app-intent", intent);
  await intent.click();
  const name = p.locator('input').last();
  await box(p, "app-name", name);
  await name.fill("Marcus Reed");
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await bottom(p);
  await shot(p, "app-5");
  const sign = p.locator('button:has-text("Sign and submit")');
  await box(p, "app-sign", sign);
  await sign.click();
  await p.waitForTimeout(2000);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, "app-6");
  await p.close();
}
fs.writeFileSync(path.join(ROOT, ".recorder/boxes-hiring-phone.json"), JSON.stringify(boxes, null, 1));
console.log(boxes);
await b.close();
