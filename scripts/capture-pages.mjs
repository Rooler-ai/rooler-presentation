#!/usr/bin/env node
/** Full-page 2× captures of every app page the deck draws from → public/screens/page-<name>.png */
import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
const BASE = process.env.DECK_URL ?? "http://localhost:3200/acme-inc";
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../public/screens");
const LOAD8812 = "/loads/ad6a0710-71d6-4e7d-befd-ee5ed49530df?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d";
const L8812 = { clock: "2026-11-08T21:30:00Z", settle: 6000, tz: "America/Chicago" };
const ALERT_BTN = 'button[aria-label^="Critical road alert"]';
const HIDE_ALERT = '.mapboxgl-marker:has(button[aria-label*="road alert" i]){visibility:hidden}';
const HIDE_TRUCK = '.mapboxgl-marker:has([title*="telematics"]){visibility:hidden}';
const DALLAS = { x: 497, y: 681, steps: 22, dy: 400, drag: [60, -206] };
const MAP_BOXES = { truck: '.mapboxgl-marker:has([title*="telematics"])', fuel: '[aria-label^="Fuel stop"]', pickup: '[aria-label="Pickup 1"]', canvas: ".mapboxgl-canvas" };
const SEND_BOXES = { sendToDriver: 'button:has-text("Send to driver")', dialog: '[role="dialog"]', telegram: '[role="dialog"] [role="tab"]:has-text("Telegram")', switches: '[role="dialog"] [role="switch"]', send: '[role="dialog"] button:text-is("Send")', preview: '[role="dialog"] .whitespace-pre-wrap' };
const VIOL_YEAR = ['[aria-label="Step by"]', '[role="option"]:has-text("Year")'];
const PAGES = {
  candidate: ["/hr/candidates/142c67da-fa19-43f8-b150-b3c9cd35ce36"],
  "onboarding-detail": ["/hr/boarding/onboarding/49ec66ea-df2c-4cb7-9996-c31b08e8ce27"],
  claim: ["/safety/claims/66200edd-19dd-446e-83fa-762cc4fcd4a4"],
  issue: ["/fleet/issues/842afa99-3d13-4780-a817-ce8f60d14acf"],
  event: ["/safety/events?event=c0adc5d7-1605-4397-b838-95afd0d15065"],
  "compliance-item": ["/safety/compliance?item=b1abf739-d087-405d-992a-662de47ae469"],
  "sms-outlook": ["/safety/sms-outlook?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  "sms-monthly": ["/safety/sms-outlook?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d&tab=monthly"],
  apply: ["!/hiring/apply/ff19adbc-6afc-40fc-94bb-334c4f2dbd4d", { mobile: true }],
  "live-board-sheet": ["/dispatch/live-board", { table: { "live-board-table-main": { spreadsheet: true } } }],
  "live-board-merged": ["/dispatch/live-board", { table: { "live-board-table-main": { mergedBoard: true }, "live-board-merged-table": { mergedBoard: true } } }],
  routing: ["/loads/a1a761f0-4f10-47fc-932d-cfdbf2d2f13e/routing?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  candidates: ["/hr/candidates"],
  "candidates-kanban": ["/hr/candidates?view=kanban"],
  drivers: ["/hr/drivers"],
  contracts: ["/hr/contracts"],
  boarding: ["/hr/boarding"],
  "hiring-schedule": ["/hr/hiring-schedule?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  compliance: ["/safety/compliance"],
  inspection: ["/safety/inspection"],
  // the whole year (the period lives in the page's state, not the address): Month → Year
  violations: ["/safety/violations", { click: VIOL_YEAR, away: true }],
  events: ["/safety/events"],
  claims: ["/safety/claims"],
  trucks: ["/fleet/trucks"],
  truck: ["/fleet/trucks/d36fe4bb-7233-451f-8aa7-692939cdb9d3"],
  pti: ["/fleet/pti/inspections", { mock: { "GET /api/v1/fleet/pti-occurrences": "pti-occurrences-before.json" } }],
  // fixups.mjs puts PTI-019098 on top; page-pti.png (before it) is the Fleet slide's "before" state
  "pti-new": ["/fleet/pti/inspections"],
  "pti-detail": ["/fleet/pti/inspections/7dbe3e33-252f-4034-98c2-5eab2c8f2d45?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  issues: ["/fleet/issues"],
  inventory: ["/fleet/inventory"],
  "work-orders": ["/fleet/work-orders"],
  maintenance: ["/fleet/maintenance"],
  "fleet-map": ["/fleet/map"],
  "fuel-transactions": ["/fuel/transactions"],
  assistant: ["/assistant"],
  calendar: ["/dispatch/calendar"],
  load: ["/loads/a1a761f0-4f10-47fc-932d-cfdbf2d2f13e"],
  "fuel-economy": ["/fuel/economy"],
  "live-board": ["/dispatch/live-board"],
  driver: ["/hr/drivers/2e64eb09-4924-4503-a7d8-e873d1e35547"],
  "inspection-detail": ["/safety/inspection/93ca3b00-97ae-47f9-8767-d039951b0eab"],
  "claim-2": ["/safety/claims/ebbe83e0-9668-43b8-b234-0de39bc988e5"],
  crash: ["/safety/crashes/eba167b6-0cfe-4bf1-a5c1-6ba48fddf443"],
  dispute: ["/safety/disputes/bf480129-cc30-44cf-87fb-0c054da32061"],
  // the mouse leaves the dialog before the shot: the button's tooltip would cover the dialog's title
  "violations-warnings": ["/safety/violations", { click: [...VIOL_YEAR, "text=/notifications/i"], away: true }],
  ar: ["/accounting/accounts-receivable"],
  "ar-recon": ["/accounting/accounts-receivable?tab=reconciliation"],
  "ar-reconciliation": ["/accounting/accounts-receivable/reconciliations/e9cf1d81-34df-4972-bf08-aaca20245a6d"],
  "ap-runs": ["/accounting/accounts-payable/runs"],
  "ap-run": ["/accounting/accounts-payable/runs/7ba17416-3c32-4d74-b515-ea543932bd81"],
  "ap-settlement": ["/accounting/accounts-payable/runs/7ba17416-3c32-4d74-b515-ea543932bd81/settlements/3863b612-6a78-4f2f-8885-1dcb1f6d30b6"],
  balances: ["/accounting/balances"],
  "balance-driver": ["/accounting/balances/driver/a7fae469-2730-4d7b-9c9f-62df6604b3f4"],
  "ap-settlement-balances": ["/accounting/accounts-payable/runs/7ba17416-3c32-4d74-b515-ea543932bd81/settlements/3863b612-6a78-4f2f-8885-1dcb1f6d30b6", { click: "text=/^Balances/" }],
  "bill-statements": ["/accounting/bills/b4dc591e-2901-4514-87fe-d9a1d71614e0/8bd39139-f5f7-4d24-a653-e67004592cae", { click: "[role=tab]:has-text(\"Statements\"), button:has-text(\"Statements\")" }],
  bills: ["/accounting/bills"],
  "bill-batch": ["/accounting/bills/b4dc591e-2901-4514-87fe-d9a1d71614e0"],
  bill: ["/accounting/bills/b4dc591e-2901-4514-87fe-d9a1d71614e0/8bd39139-f5f7-4d24-a653-e67004592cae"],
  // View PDF → the sheet with the bill's PDF (the dev API's own render, names masked:
  // public/mock-files/…/pdf.pdf). Headless Chromium has no PDF viewer, so the page is
  // rasterised with `pdftoppm -png -r 250 -singlefile <pdf> .recorder/bill-pdf-page`
  // and put in the sheet's frame in place of the blank viewer.
  "bill-pdf": ["/accounting/bills/b4dc591e-2901-4514-87fe-d9a1d71614e0/8bd39139-f5f7-4d24-a653-e67004592cae", { click: '[aria-label="View bill PDF"]', iframeImage: ".recorder/bill-pdf-page.png" }],
  // Slide 5: load 8812 live (scripts/fixups.mjs "The load, live"); the clock is the fixture's
  // LIVE_AT, so the truck's reading is fresh and the ETA counts down from it. Shots that come
  // before the low clearance is shown leave its pin out (HIDE_ALERT); the slide brings it in.
  "load-live": [LOAD8812, { ...L8812, css: HIDE_ALERT }],
  // the whole route with the low clearance on it (Six Points Rd, Bloomington IL)
  "load-live-alert": [LOAD8812, { ...L8812, boxes: { alert: ALERT_BTN, stop2: '[aria-label="Dropoff 2"]' } }],
  // the same map, wheeled in over Dallas: pickup, the truck, the first fuel stop
  "load-live-zoom": [LOAD8812, { ...L8812, css: HIDE_ALERT, wheel: DALLAS, boxes: MAP_BOXES }],
  // …and without the truck: the slide drives the app's own marker along the route itself
  "load-live-zoom-empty": [LOAD8812, { ...L8812, css: HIDE_ALERT + HIDE_TRUCK, wheel: DALLAS, boxes: MAP_BOXES }],
  // wheeled in over Bloomington: the low clearance ahead of the dropoff, its card open
  "load-alert": [LOAD8812, { ...L8812, wheel: { x: 671, y: 472, steps: 22, dy: 400, drag: [-80, 40] }, hover: ALERT_BTN, boxes: { alert: ALERT_BTN, stop2: '[aria-label="Dropoff 2"]' } }],
  // the Road alerts tab
  "load-alerts-tab": [LOAD8812, { ...L8812, click: 'button:has-text("Road alerts")', boxes: { tab: 'button:has-text("Road alerts")' } }],
  // Trip Details → Send to driver: the app's own dialog
  "load-send": [LOAD8812, { ...L8812, css: HIDE_ALERT, click: 'button:has-text("Send to driver")', boxes: SEND_BOXES }],
  // …on Telegram, the template's message in the preview; once with "Send the fuel stops" off
  "load-send-tg-off": [LOAD8812, { ...L8812, settle: 12000, css: HIDE_ALERT, click: ['button:has-text("Send to driver")', '[role="dialog"] [role="tab"]:has-text("Telegram")', '[role="dialog"] [role="switch"] >> nth=1'], boxes: SEND_BOXES }],
  "load-send-tg": [LOAD8812, { ...L8812, settle: 12000, css: HIDE_ALERT, click: ['button:has-text("Send to driver")', '[role="dialog"] [role="tab"]:has-text("Telegram")'], boxes: SEND_BOXES }],
  // HR slide (deck/slides/drivers.tsx): the four HR lists beside the driver page
  "hr-document-requests": ["/hr/document-requests?tab=all&company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  "hr-contracts": ["/hr/contracts?tab=drivers&company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  "hr-contract-requests": ["/hr/contracts?tab=requests&company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  "hr-feedback": ["/hr/feedback?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  "hr-leave-request": ["/hr/leave-request?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d"],
  // Hiring slide, E-sign beat (scripts/fixups.mjs "E-sign"): the first package open, sent today …
  esign: ["/esign?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d", { clock: "2026-11-26T14:40:00Z", click: '[role=row][data-index="0"]' }],
  // … and the same package signed on the driver's phone (fixups' second list, swapped in for this capture only)
  "esign-signed": ["/esign?company=ff19adbc-6afc-40fc-94bb-334c4f2dbd4d", { clock: "2026-11-26T14:40:00Z", click: '[role=row][data-index="0"]', mock: { "GET /api/v1/esign/packages": "esign-packages-signed.json", "GET /api/v1/esign/packages/stats": "esign-packages-signed-stats.json" } }],
};
// Hiring slide, "Consents and the application" beat (scripts/fixups.mjs "hiring-phone"): Marcus Reed's
// Pipeline tab as his consents (1) and then his application (2) are signed on the phone
const MARCUS = (n) => ["/hr/candidates/142c67da-fa19-43f8-b150-b3c9cd35ce36", { clock: "2026-11-26T14:55:00Z", mock: {
  "GET /api/v1/hr/hiring-cases/142c67da-fa19-43f8-b150-b3c9cd35ce36": `hiring-marcus-case-${n}.json`,
  "GET /api/v1/hr/candidates/142c67da-fa19-43f8-b150-b3c9cd35ce36": "hiring-marcus-candidate.json",
  "GET /api/v1/hr/hiring-cases/142c67da-fa19-43f8-b150-b3c9cd35ce36/documents": "hiring-marcus-documents.json",
} }];
Object.assign(PAGES, { "candidate-marcus-0": MARCUS(0), "candidate-marcus-1": MARCUS(1), "candidate-marcus-2": MARCUS(2) });
// Accounting slide, Riley beat (scripts/fixups.mjs "Invoice the batch"): BTC-000111, the batch Riley
// made of the five CH Robinson invoices, first among For Review's batches (failed sends left out) — the list, the batch opened
// (its Batch loads panel), Send to Posting's dialog, and the batch posted through the integration
const AR_NEW = { "GET /api/v1/accounting/ar/batches": "ar-batches-new.json", "GET /api/v1/accounting/ar/invoices": "ar-batch-invoices.json", "GET /api/v1/accounting/ar/invoices/query-config": "ar-invoices-query-config.json", "GET /api/v1/accounting/ar/batches/available-loads": "ar-available-after-batch.json" };
const AR_POSTED = { ...AR_NEW, "GET /api/v1/accounting/ar/batches": "ar-batches-posted.json", "GET /api/v1/accounting/ar/invoices": "ar-batch-invoices-posted.json" };
const AR_CARD = 'button[aria-pressed]:has-text("BTC-000111")';
const AR_BOXES = { card: AR_CARD, send: 'button[aria-label="Send to Posting"]', integration: '[role="dialog"] button:has-text("Integration")', badge: `${AR_CARD} >> text=/Pending|Posted/` };
// "before": the strip without BTC-000111 (and the five invoices still among the completed loads)
const AR_BEFORE = { "GET /api/v1/accounting/ar/batches": "ar-batches-before.json" };
Object.assign(PAGES, {
  "ar-batches-before": ["/accounting/accounts-receivable", { mock: AR_BEFORE, away: true }],
  "ar-batches": ["/accounting/accounts-receivable", { mock: AR_NEW, away: true, boxes: AR_BOXES }],
  "ar-batch": ["/accounting/accounts-receivable", { mock: AR_NEW, click: AR_CARD, away: true, boxes: AR_BOXES }],
  "ar-batch-send": ["/accounting/accounts-receivable", { mock: AR_NEW, click: [AR_CARD, 'button[aria-label="Send to Posting"]'], away: true, boxes: AR_BOXES }],
  "ar-batch-posted": ["/accounting/accounts-receivable", { mock: AR_POSTED, click: AR_CARD, away: true, boxes: AR_BOXES }],
});
const wanted = process.argv.slice(2);
const b = await chromium.launch();
for (const [name, [p, opt = {}]] of Object.entries(PAGES)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const vp = opt.mobile ? { width: 390, height: 844 } : { width: 1600, height: 1000 };
  const page = await b.newPage({ viewport: vp, deviceScaleFactor: 2, ...(opt.tz ? { timezoneId: opt.tz } : {}) });
  // The app's own saved table settings (its "Table settings" switches), set before it boots.
  if (opt.table) {
    const tables = Object.fromEntries(Object.entries(opt.table).map(([id, cfg]) => [id, { columnOrder: [], columnVisibility: {}, columnSizing: {}, ...cfg }]));
    await page.addInitScript((v) => localStorage.setItem("rooler-table-settings", v), JSON.stringify({ state: { tables }, version: 0 }));
  }
  const url = p.startsWith("!") ? BASE.replace(/\/acme-inc$/, "") + p.slice(1) : BASE + p;
  // a fixed wall clock (Date only — timers keep running, so the map still animates)
  if (opt.clock) await page.clock.setFixedTime(new Date(opt.clock));
  // other fixture files for some endpoints, for this capture only (public/mock/index.json is not touched)
  if (opt.mock) await page.route("**/mock/index.json", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), ...opt.mock } });
  });
  // fixtures the page asked for and the mock adapter does not have
  page.on("console", (m) => m.text().includes("[mock] no fixture") && console.log(`  ${name}: ${m.text()}`));
  await page.goto(url, { waitUntil: "load", timeout: 180000 });
  // page-local CSS, e.g. to leave a marker out of a shot the slide animates itself
  if (opt.css) await page.addStyleTag({ content: opt.css });
  await page.waitForTimeout(8000 + (opt.settle ?? 0));
  if (opt.wheel) {
    await page.mouse.move(opt.wheel.x, opt.wheel.y);
    for (let i = 0; i < opt.wheel.steps; i++) { await page.mouse.wheel(0, -opt.wheel.dy); await page.waitForTimeout(350); }
    if (opt.wheel.drag) {
      const [dx, dy] = opt.wheel.drag;
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) { await page.mouse.move(opt.wheel.x + (dx * i) / 12, opt.wheel.y + (dy * i) / 12); await page.waitForTimeout(30); }
      await page.mouse.up();
    }
    await page.mouse.move(5, 5);
    await page.waitForTimeout(5000);
  }
  if (opt.hover) { await page.locator(opt.hover).first().hover({ force: true }); await page.waitForTimeout(1200); }
  if (opt.clickNth) {
    // the view toggle: second icon button of the first segmented pair
    const toggles = page.locator('[role="radiogroup"] button, [role="tablist"] button');
    if (await toggles.count() > 1) { await toggles.nth(1).click(); await page.waitForTimeout(3000); }
  }
  for (const sel of [opt.click ?? []].flat()) { await page.locator(sel).first().click({ timeout: 8000 }); await page.waitForTimeout(2500 + (opt.settle ?? 0)); }
  // the tooltip opens on hover and on keyboard focus: move off and drop the focus
  if (opt.away) { await page.mouse.move(1595, 995); await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur()); await page.waitForTimeout(1500); }
  // where things landed (CSS px) — the slide's cursor targets and map calibration
  if (opt.boxes) {
    const boxes = {};
    for (const [k, sel] of Object.entries(opt.boxes)) boxes[k] = await page.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, t: (e.getAttribute("title") || e.getAttribute("aria-label") || e.textContent || "").slice(0, 80) }; }));
    fs.writeFileSync(path.resolve(OUT, "../../.recorder", `boxes-${name}.json`), JSON.stringify(boxes, null, 1));
  }
  if (opt.iframeImage) {
    const src = "data:image/png;base64," + fs.readFileSync(path.resolve(OUT, "../..", opt.iframeImage)).toString("base64");
    await page.locator("iframe").first().evaluate((f, s) => {
      const box = document.createElement("div");
      box.style.cssText = "width:100%;height:100%;overflow:hidden;padding:16px";
      box.innerHTML = `<img src="${s}" style="display:block;width:100%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.18)">`;
      f.replaceWith(box);
    }, src);
    await page.waitForTimeout(800);
  }
  await page.screenshot({ path: path.join(OUT, `page-${name}.png`) });
  console.log("saved", name);
  await page.close();
}
await b.close();
