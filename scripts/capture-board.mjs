#!/usr/bin/env node
/**
 * The live board slide's states, captured from the real board (1600×1000 @2×):
 *   board-a  the board (phone, appointment, origin/delivery, trailer hidden — the board's own
 *            column settings — so truck, location and ETA sit in one view)
 *   board-b  hover on a moving truck (its live telematics)
 *   board-c  hover on a late ETA warning
 *   board-d  table settings open
 *   board-e  Spreadsheet switched on (settings still open)
 * Cursor targets (page px) → public/screens/board-cursor.json.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../public/screens");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const tables = {
  "live-board-table-main": { columnOrder: [], columnSizing: {}, columnVisibility: { driversPhone: false, appointment: false, originDelivery: false, trailerNumber: false } },
  // the merged board: just who and what, so the week has the room
  "live-board-merged-table": { columnOrder: [], columnSizing: {}, columnVisibility: { driversPhone: false, dispatcherName: false, trailerNumber: false, appointment: false, originDelivery: false, currentLocation: false, eta: false, milesLeft: false, reservedLoads: false, note: false, update: false } },
};
await p.addInitScript((v) => localStorage.setItem("rooler-table-settings", v), JSON.stringify({ state: { tables }, version: 0 }));
await p.goto("http://localhost:3200/acme-inc/dispatch/live-board", { waitUntil: "load" });
await p.waitForTimeout(7000);
const shot = (n) => p.screenshot({ path: path.join(OUT, `${n}.png`) });
const center = async (loc) => { const r = await loc.boundingBox(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; };

const t = {};
await shot("board-a");

// a moving truck (green motion dot) — row 3
// hover the truck's motion icon itself — that's what opens its telematics tooltip
t.truck = { x: 722, y: 319 }; // row 3 (load 4438, enroute): the truck motion icon
await p.mouse.move(t.truck.x, t.truck.y); await p.waitForTimeout(1500);
await shot("board-b");
// its location pin: where the truck is right now
t.pin = { x: 822, y: 319 };
await p.mouse.move(t.pin.x, t.pin.y); await p.waitForTimeout(1500);
await shot("board-b2");

// the late ETA warning — row 1, ETA column
t.eta = { x: 1261, y: 205 };
await p.mouse.move(t.eta.x, t.eta.y); await p.waitForTimeout(1500);
await shot("board-c");

// table settings → Spreadsheet
await p.mouse.move(800, 600); await p.waitForTimeout(400);
t.settings = { x: 1432, y: 93 };
await p.mouse.click(t.settings.x, t.settings.y); await p.waitForTimeout(1200);
await shot("board-d");
const sw = p.locator("[role=switch]").first();
t.toggle = await center(sw);
await sw.click(); await p.waitForTimeout(1500);
await shot("board-e");
await p.keyboard.press("Escape"); await p.waitForTimeout(800);

fs.writeFileSync(path.join(OUT, "board-cursor.json"), JSON.stringify(t, null, 1));
console.log(t);
await b.close();
