#!/usr/bin/env node
/**
 * The calendar's spreadsheet view, captured from the real calendar page (1600×1000 @2×):
 *   cal-a the calendar · cal-b board settings open · cal-c "Alternative Calendar" (spreadsheet) on · cal-d settings closed
 * Cursor targets → printed (page px).
 */
import { chromium } from "playwright";
import path from "node:path";
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../public/screens");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:3200/acme-inc/dispatch/calendar?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d", { waitUntil: "load" });
await p.waitForTimeout(7000);
const shot = (n) => p.screenshot({ path: path.join(OUT, `${n}.png`) });
const t = { settings: { x: 1566, y: 85 } };
await shot("cal-a");
await p.mouse.click(t.settings.x, t.settings.y); await p.waitForTimeout(1200);
await shot("cal-b");
const sw = p.locator("#alternative-calendar");
const r = await sw.boundingBox(); t.toggle = { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
await sw.click(); await p.waitForTimeout(2500);
await shot("cal-c");
await p.keyboard.press("Escape"); await p.waitForTimeout(1000);
await shot("cal-d");
console.log(t);
await b.close();
