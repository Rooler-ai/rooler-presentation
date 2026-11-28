#!/usr/bin/env node
/**
 * Run after mask-fixtures.mjs. Presentation-only reshaping of recorded data (see each block):
 * the calendar week merged, dev junk cleaned, names in one casing, and mock rows where the
 * dev data is test seed. Every block sets fixed values, so a re-run changes nothing.
 */
import fs from "node:fs";
import path from "node:path";

const MOCK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../public/mock");
const idx = JSON.parse(fs.readFileSync(path.join(MOCK, "index.json"), "utf8"));
const file = path.join(MOCK, idx["GET /api/v1/gross-boards"]);
const variants = JSON.parse(fs.readFileSync(file, "utf8"));
const loads = (d) => JSON.stringify(d).split('"load_number"').length - 1;
const base = variants.find((v) => !/page=/.test(v.search)) ?? variants[0];
// the user's week (one page) replaces the dev pages; otherwise merge the dev pages
const all = (base.body.items.length >= 8 ? base.body.items : variants.flatMap((v) => v.body.items)).slice().sort((a, b) => loads(b) - loads(a));
Object.assign(base.body, { items: all, total: all.length, pages: 1 });
fs.writeFileSync(file, JSON.stringify([base]));
console.log(`calendar: ${all.length} dispatchers on one page`);

// Road alerts: only the critical ones, so the map shows what the office acts on (by request).
{
  const f = idx["GET /api/v1/tracking/road-warnings"];
  if (f) {
    const file = path.join(MOCK, f);
    const vs = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const v of vs) {
      if (!/page=1(&|$)/.test(v.search)) { v.body.items = []; v.body.meta = { ...v.body.meta, page: 2, has_next: false }; continue; }
      // the pages of the SAME load / truck only — two recorded loads must not share their alerts
      const scope = decodeURIComponent(v.search).match(/"(?:load|truck)\.uuid":\{"\$eq":"[^"]+"/)?.[0];
      const items = vs.filter((x) => scope && decodeURIComponent(x.search).includes(scope)).flatMap((x) => x.body.items).filter((a) => a.is_critical);
      v.body.items = items;
      v.body.meta = { total: items.length, page: 1, limit: 200, total_pages: 1, has_next: false, has_prev: false };
    }
    fs.writeFileSync(file, JSON.stringify(vs));
    console.log(`road alerts: critical only (${vs.find((v) => /page=1(&|$)/.test(v.search))?.body.items.length} on the load)`);
  }
}

// Dev test records carry "AUDIT TEST … delete me" labels — presentation wording only.
{
  let n = 0;
  for (const f of fs.readdirSync(MOCK).filter((x) => x.endsWith(".json") && x !== "index.json")) {
    const file = path.join(MOCK, f);
    const s = fs.readFileSync(file, "utf8");
    const out = s
      .replaceAll("AUDIT-TEST-TOWHAZ-DELETE-ME", "TX-2026-1124-0317")
      .replaceAll("TEST RUSTAM TEMPLATE", "Daily pre-trip")
      .replaceAll("just happened. what happended", "The truck and trailer on this inspection are not in our fleet.")
      .replaceAll('"name":"Yoqubboy"', '"name":"Dispatch"')
      .replaceAll("search=Boznikov", "search=Powell")
      .replaceAll("1200 Test Parkway", "1200 Industry Parkway") // also inside the claim's AI summary prose
      .replaceAll('"2 app.png"', '"equipment-gps.png"') // dispute attachment file name
      .replaceAll("AUDIT TEST, not a real crash. Delete me.", "Not done within the required window")
      .replace(/AUDIT TEST ([^"]*?) - delete me/g, (_, t) => t[0].toUpperCase() + t.slice(1))
      // claim CLM-2026-0014 (66200edd): test task names, also inside its warning sentence
      .replaceAll("Lorem Ipsum", "Collect the repair estimate")
      .replaceAll("Truck detail Finances tab: insurance fields, finance summary gaps, payment lists", "Send the claim to the insurer")
      .replaceAll('"third task', '"Get the police report').replaceAll(", third task,", ", Get the police report,").replaceAll("· third task", "· Get the police report")
      .replaceAll("with the detail 'hero'", "with no notes")
      .replaceAll("GL4761-TEST-2", "PO-260168") // a work order's reference number
      // the dev company's simulated loads (load list, settlement trips): LD-260NNN everywhere
      .replace(/LD-Simulation-(\d+)/g, (_, d) => `LD-260${String(d).padStart(3, "0")}`);
    if (out !== s) { fs.writeFileSync(file, out); n++; }
  }
  console.log(`test labels: cleaned in ${n} files`);
}

// Accounting: the dev company's QuickBooks *sandbox* sync errors, and its "LD-Simulation-N"
// load numbers, are dev-environment noise — not shown on the slides.
{
  let n = 0;
  const clear = (v) => {
    if (Array.isArray(v)) return v.forEach(clear);
    if (!v || typeof v !== "object") return;
    for (const [k, x] of Object.entries(v)) {
      if (k === "accounting_sync" && x && typeof x === "object" && /fail|error/i.test(JSON.stringify(x.status ?? x))) v[k] = null;
      else clear(x);
    }
  };
  for (const f of fs.readdirSync(MOCK).filter((x) => x.startsWith("GET_accounting_"))) {
    const file = path.join(MOCK, f);
    const s = fs.readFileSync(file, "utf8");
    const vs = JSON.parse(s.replace(/LD-Simulation-(\d+)/g, (_, d) => `LD-260${String(d).padStart(3, "0")}`));
    clear(vs);
    const out = JSON.stringify(vs);
    if (out !== s) { fs.writeFileSync(file, out); n++; }
  }
  console.log(`accounting: sandbox sync errors / simulation load numbers cleaned in ${n} files`);
}

// Dev junk on the driver / truck pages and elsewhere: test names, a raw card number, a broken
// earnings week. Display strings only (exact values) — ids, uuids and query strings untouched.
{
  const NAMES = {
    "Test truck shop": "Midway Truck Service",
    "test procedure": "PM service — A",
    "test descr": "Needs attention first",
    "fredo org": "Fuel card",
    "Fredo-Truck": "GL3290",
    "Test adress": "1840 W Ogden Ave",
    "Test adress 2": "Apt 2",
    "Test adress\nTest adress 2\nLA, California 1111111": "1840 W Ogden Ave\nApt 2\nLos Angeles, California 90021",
    "Load-Sardor-test-1": "LD-260101", "Load-Sardor-test-2": "LD-260102", "sardor-test-3": "LD-260103",
    "sardor-test-4": "LD-260104", "sardor-test=5": "LD-260105", "sardor-test-6": "LD-260106",
    "test at pu": "LD-260107", "test PU AT": "LD-260108",
    "Sardor (Jira)": "Dispatch",
    "Tyrone Hill Street Distribution (test)": "Tyrone Hill Street Distribution",
    "Malik Hamilton test": "Malik Hamilton",
    "TEST: defect found on pre-trip (392.2-SLLEWA1)": "Defect found on pre-trip (392.2-SLLEWA1)",
    "#17 TEST: defect found on pre-trip (392.2-SLLEWA1)": "#17 Defect found on pre-trip (392.2-SLLEWA1)",
    "TEST 777": "Weekly trailer check",
    "Test description": "Trailer walk-around with photos.",
    "Test template": "Short pre-trip for yard moves.",
    "Lorem Ipsum": "Collect the repair estimate",
    "lorem": "estimate",
    "test task": "Sign the lease agreement",
    "test task description": "Driver reviews and signs the lease agreement.",
    "Test — new claim form check (BAC-563)": "Rear bumper damage at the dock",
    "1200 Test Parkway, Joliet, IL 60431": "1200 Industry Parkway, Joliet, IL 60431",
    "Nov 18, 2026 · 1200 Test Parkway, Joliet, IL 60431": "Nov 18, 2026 · 1200 Industry Parkway, Joliet, IL 60431",
    "Test Factoring": "Triumph Factoring",
    "TETS · Description": "Air leak at the rear axle",
    "#9 TETS · Description": "#9 Air leak at the rear axle",
    "SMOKE TEST — do not post": "October remittance",
    "Device test: cracked casing - resolve as test": "Cracked casing on the ELD unit",
    "Settlement statement — mobile approve/disapprove test": "Settlement statement for approval",
    "Driver 196 and co-driver #201 promoted to Load test-chicago": "Driver 196 and co-driver #201 assigned to load LD-260109",
  };
  // the same word means different things per field
  const BY_KEY = {
    "Test": { name: "Preventive maintenance", customer_name: "Tyrone Hill Street Distribution", note: "Estimate received", load_number: "LD-260110" },
    "test": { name: "Priority", title: "Lease agreement", current_stage_title: "Lease agreement", nickname: "Day cab" },
    "TEST": { number: "GL3291", name: "Ryan Brooks" },
    "Hello": { make: "Freightliner" },
  };
  const KEEP = new Set(["uuid", "id", "search", "code", "email", "source_ref"]);
  const earn = (rev) => { const d = Math.round(rev * 35) / 100; return { driver_earnings: d.toFixed(2), company_earnings: (rev - d).toFixed(2), total_revenue: rev.toFixed(2) }; };
  const WEEKS = { "2026-09-07": 16850, "2026-09-14": 12400, "2026-09-21": 18200, "2026-09-28": 14300, "2026-11-02": 9600, "2026-11-16": 6500 }; // a team truck: the app's axis then reads 5K…20K
  let n = 0;
  const walk = (v, k) => {
    if (Array.isArray(v)) return v.map((x) => walk(x, k));
    if (v && typeof v === "object") {
      for (const [kk, x] of Object.entries(v)) v[kk] = walk(x, kk);
      // the fuel card: never the full number on screen
      if ("last4" in v && "nickname" in v && typeof v.card_number === "string" && /^\d{12,19}$/.test(v.card_number)) v.card_number = `•••• •••• •••• ${v.card_number.slice(-4)}`;
      // weekly earnings: one recorded week was in cents (23.4M) and broke the chart's axis
      if ("week" in v && "driver_earnings" in v) Object.assign(v, WEEKS[v.week] ? earn(WEEKS[v.week]) : earn(0));
      return v;
    }
    if (typeof v === "string" && !KEEP.has(k) && Object.hasOwn(NAMES, v)) return NAMES[v];
    if (typeof v === "string" && BY_KEY[v]?.[k]) return BY_KEY[v][k];
    if (typeof v === "string" && k === "meta" && /test/i.test(v)) return v.replace(/"origin_delivery":"[^"]*"/g, '"origin_delivery":"On time"').replace('["test"]', '["On time"]');
    return v;
  };
  for (const f of fs.readdirSync(MOCK).filter((x) => x.endsWith(".json") && x !== "index.json")) {
    const file = path.join(MOCK, f);
    const s = fs.readFileSync(file, "utf8");
    const out = JSON.stringify(walk(JSON.parse(s)));
    if (out !== JSON.stringify(JSON.parse(s))) { fs.writeFileSync(file, out); n++; }
  }
  console.log(`dev junk: display strings cleaned in ${n} files`);
}

// Names: the masker wrote some people in capitals ("CARLOS HICKS", "DAVID COLEMAN") beside
// others in Title Case ("Ivan Powell"), and the app prints a name as stored. One casing, Title
// Case: every all-caps person name (driver / user / candidate objects, full_name, person_name,
// first + last) is collected, then replaced wherever it sits — the name fields and the same
// name inside sentences (409 messages, AI summaries) — so names still match across slides.
// Brokers and companies are never collected (TQL stays TQL). ids, emails, query strings untouched.
{
  const CAPS = /^[A-Z][A-Z'\-]+( [A-Z][A-Z'\-.]*)+$/;
  const WORD = /^[A-Z][A-Z'\-]+$/;
  const isCaps = (s) => typeof s === "string" && CAPS.test(s.trim());
  const title = (s) => s.toLowerCase().replace(/(^|[\s'\-])([a-z])/g, (_, p, c) => p + c.toUpperCase());
  const PERSON = /^(driver|drivers|primary_driver|secondary_driver|co_driver|user|subject_user|submitted_by|person|candidate|referrer|assigned_recruiter|recruiter|created_by|dispatcher|owner|requested_by|decided_by|completed_by|employee|team_driver)$/;
  const NAME_KEYS = new Set(["full_name", "person_name", "driver_name", "primary_driver_name", "secondary_driver_name", "owner_label"]);
  const KEEP = new Set(["uuid", "id", "search", "email", "code", "source_ref"]);
  const files = fs.readdirSync(MOCK).filter((x) => x.endsWith(".json") && x !== "index.json");
  const found = new Set();
  const collect = (v, k) => {
    if (Array.isArray(v)) return v.forEach((x) => collect(x, k));
    if (!v || typeof v !== "object") return;
    if (typeof v.first_name === "string" && typeof v.last_name === "string" && WORD.test(v.first_name) && WORD.test(v.last_name)) found.add(`${v.first_name} ${v.last_name}`);
    for (const [kk, x] of Object.entries(v)) {
      if ((NAME_KEYS.has(kk) || (kk === "name" && k && PERSON.test(k))) && isCaps(x)) found.add(x.trim());
      collect(x, kk);
    }
  };
  const docs = files.map((f) => [f, JSON.parse(fs.readFileSync(path.join(MOCK, f), "utf8"))]);
  docs.forEach(([, d]) => collect(d));
  const names = [...found].sort((a, b) => b.length - a.length);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = names.length ? new RegExp(`(?<![A-Za-z])(${names.map(esc).join("|")})(?![A-Za-z])`, "g") : null;
  let n = 0;
  const fix = (v, k) => {
    if (Array.isArray(v)) return v.map((x) => fix(x, k));
    if (v && typeof v === "object") {
      for (const [kk, x] of Object.entries(v)) v[kk] = fix(x, kk);
      if (typeof v.first_name === "string" && typeof v.last_name === "string" && WORD.test(v.first_name) && WORD.test(v.last_name)) Object.assign(v, { first_name: title(v.first_name), last_name: title(v.last_name) });
      return v;
    }
    if (re && typeof v === "string" && !KEEP.has(k)) return v.replace(re, (m) => title(m));
    return v;
  };
  for (const [f, d] of docs) {
    const before = JSON.stringify(d);
    const out = JSON.stringify(fix(d));
    if (out !== before) { fs.writeFileSync(path.join(MOCK, f), out); n++; }
  }
  console.log(`names: ${names.length} all-caps names in Title Case, ${n} files`);
}

// Slide 5, "The load, live" — load 8812 (trip 009852, Carrollton TX → Normal IL), recorded
// with its truck parked weeks ago and a one-stop plan. Shown as the trip just after pickup:
// the truck on its saved route at mile 2 (I-35E southbound, before the first fuel stop),
// with the routing screen's two-stop plan (same stations, real coordinates), and the trip
// not yet sent, so its own "Send to driver" button is on screen. The capture pins the
// browser clock to LIVE_AT (capture-pages.mjs `clock`), so speed / ETA read as current.
{
  const LOAD = "ad6a0710-71d6-4e7d-befd-ee5ed49530df";
  const TRIP = "4605d039-28c4-459b-8c47-e034356788f8";
  const TRUCK = "c183f396-52f7-4a1a-80f3-59473a4fd0c7";
  const LIVE_AT = "2026-11-08T21:30:00Z";
  const FACILITY = { pickup: "Lakeside Distribution", dropoff: "Midwest Cold Storage" };
  const AT = { lat: 32.927872, lng: -96.90167, heading: 170, location: "I-35E, Farmers Branch, TX 75234" };
  const KPH = 93.3; // 58 mph
  // the routing screen's Route 1 (public/figma/fuel-routing.png, left): deadhead 50.3 mi, loaded
  // 810.16 mi, 12h 53m 41s, revenue $2,400, driver gross $640.32, fuel $801.35, RPM $2.79
  const ROUTE_MI = 810.16, DEADHEAD_MI = 50.3, AT_MI = 2, DURATION_MIN = 773.68, RATE = 2400, DRIVER_GROSS = 640.32;
  const TOTAL_MI = Math.round((ROUTE_MI + DEADHEAD_MI) * 100) / 100;
  const miles = { loaded_miles: ROUTE_MI, deadhead_miles: DEADHEAD_MI, total_miles: TOTAL_MI };
  const milesLeft = Math.round((ROUTE_MI - AT_MI) * 100) / 100;
  const eta = new Date(Date.parse(LIVE_AT) + DURATION_MIN * (milesLeft / ROUTE_MI) * 60_000).toISOString().replace(/\.\d+Z$/, "Z");
  const edit = (key, fn) => {
    const f = idx[key];
    if (!f) return console.log(`load live: ${key} not recorded`);
    const file = path.join(MOCK, f);
    const vs = JSON.parse(fs.readFileSync(file, "utf8"));
    vs.forEach(fn);
    fs.writeFileSync(file, JSON.stringify(vs));
  };
  const truck = (t) => t && t.uuid === TRUCK && Object.assign(t, {
    current_lat: AT.lat, current_long: AT.lng, current_location: AT.location,
    speed_kph: KPH, position_at: LIVE_AT, motion_state: "moving", motion_duration: 22,
  });
  const notSent = (t) => t && t.uuid === TRIP && (Object.assign(t, { dispatched: false, trip_status: "assigned", ...miles }), truck(t.truck));
  edit(`GET /api/v1/loads/${LOAD}`, (v) => {
    const l = v.body;
    Object.assign(l, { effective_status: "assigned", is_dispatched: false, total_miles: TOTAL_MI, calculated_rpm: RATE / TOTAL_MI });
    notSent(l.trip); (l.trips ?? []).forEach(notSent);
    for (const w of l.waypoints) if (w.type === "dropoff") Object.assign(w, { miles_left: milesLeft, eta });
    // the facilities by name (the masker read them as people). The pickup stays Completed: the
    // truck is past it on the map, and a pending pickup would become the selected stop and
    // blank the map's Miles left / ETA. The dropoff is Enroute (the app's `enroute`): the truck
    // is on its way to it.
    for (const w of l.waypoints) {
      if (w.type === "dropoff") w.waypoint_status = "enroute";
      const name = FACILITY[w.type];
      if (name && w.place) Object.assign(w.place, { name, display_name: name });
    }
  });
  edit(`GET /api/v1/trips/${TRIP}/route`, (v) => { if (v.body) Object.assign(v.body, miles, { duration_minutes: DURATION_MIN }); });
  edit(`GET /api/v1/trips/${TRIP}/financials`, (v) => {
    for (const l of v.body?.linehaul ?? []) Object.assign(l, { loaded_miles: ROUTE_MI.toFixed(2), empty_miles: DEADHEAD_MI.toFixed(2), total_miles: TOTAL_MI.toFixed(2), gross_rate: RATE.toFixed(2), rate_type: "percentage", rate_value: (DRIVER_GROSS / RATE * 100).toFixed(4), driver_pay: DRIVER_GROSS.toFixed(2) });
  });
  edit(`GET /api/v1/loads/${LOAD}/stages`, (v) => {
    v.body.current = "assigned";
    for (const s of v.body.stages) if (s.key === "dispatched" || s.key === "enroute") Object.assign(s, { reached: false, at: null });
  });
  edit("GET /api/v1/tracking/positions/current", (v) => {
    for (const p of v.body.items ?? []) if (p.truck_uuid === TRUCK) Object.assign(p, {
      lat: AT.lat, lon: AT.lng, heading: AT.heading, speed_kph: KPH, position_at: LIVE_AT, age_seconds: 40,
      miles_left: milesLeft, progress_fraction: AT_MI / ROUTE_MI, eta, location: AT.location, motion_state: "moving",
    });
  });
  // the routing screen's plan: QuikTrip #1935 (9235 John W Carpenter Fwy, Dallas) at mile 3.5 and
  // the Flying J by Sikeston, MO at ~mile 590 — named as on the routing screen (the station
  // itself is at I-57 exit 12, by Sikeston). Coordinates are the stations'.
  edit(`GET /api/v1/trips/${TRIP}/fuel-plan`, (v) => {
    const a = v.body.active;
    if (!a) return;
    const base = { action: "partial", plan_mode: a.mode, plan_mpg: 7, plan_fuel_at_destination: 102.4 };
    Object.assign(a, {
      mpg: 7, start_gallons: 70, total_gallons: 150, total_cost: 801.35, fuel_at_destination: 102.4, stops_count: 2,
      stops: [
        { ...base, stop_order: 0, station_name: "QuikTrip #1935", chain: "quiktrip", street_address: "9235 John W Carpenter Fwy", city: "Dallas", state: "TX", zip: "75247", lat: 32.826327, lng: -96.886374, gallons: 50, cost: 281.45, route_miles: 3.5 },
        { ...base, stop_order: 1, station_name: "Flying J Travel Center", chain: "pfj", street_address: "2460 E US Highway 60", city: "Sikeston", state: "MO", zip: "63801", lat: 36.922058, lng: -89.313915, gallons: 100, cost: 519.9, route_miles: 590 },
      ],
    });
  });
  // A low clearance on the road ahead, the navigator's own row (`/tracking/road-warnings`):
  // OpenStreetMap's maxheight=13'9" on Six Points Road, Bloomington IL (way 710729721,
  // a railroad underpass) — on this trip's saved route at mile 892, 14 m from the line.
  edit("GET /api/v1/tracking/road-warnings", (v) => {
    if (!decodeURIComponent(v.search).includes(`"load.uuid":{"$eq":"${LOAD}"`) || !/page=1(&|$)/.test(v.search)) return;
    const ago = (min) => new Date(Date.parse(LIVE_AT) - min * 60_000).toISOString();
    const row = (n, kind, isCritical, lat, lng, details, min) => ({
      uuid: `5d1c0e6a-2f8b-4c41-9d7e-3a6b8e2f4c1${n}`, trip_uuid: TRIP, driver_uuid: "d307188a-d12d-49fc-b127-a50b1bc42aeb", truck_uuid: TRUCK, load_uuid: LOAD,
      warning_key: `${kind.toUpperCase()}:${n}`, kind, status: "AHEAD", is_critical: isCritical, recorded_at: ago(min),
      latitude: lat, longitude: lng, distance_m: null, details,
      truck_profile: { height_cm: 411, axle_count: 5, is_default: false, gross_weight_kg: 36287 },
      is_default_truck: false, shown: true, spoken: isCritical, is_mock: false, is_active: true,
    });
    const sign = (type) => ({ category: "WARNING_SIGN", sign_text: null, sign_type: type, weather_type: "UNKNOWN", vehicle_types: [], general_warning: "UNKNOWN", is_priority_sign: false });
    // the navigator's kinds the app names (entities/road-alert): the low clearance above, and
    // the ordinary ones along the same saved route — points on the line at route miles 21
    // (I-635 into I-30), 176 (I-30, Texarkana), 402 (I-40, Arkansas), 895.5 (Normal, IL)
    v.body.items = [
      { ...row(0, "truckRestriction", true, 40.4587442, -89.0273501, { hazmat: [], limit_cm: 419, limit_kg: null, time_rule: null, is_general: false, restriction: "height", tunnel_category: null }, 1), warning_key: "TRUCK_RESTRICTION:0" },
      row(1, "trafficMerge", false, 32.84167, -96.6342, { side: "RIGHT" }, 2),
      row(2, "laneDecrease", false, 33.47488, -94.259, {}, 3),
      row(3, "roadSign", false, 34.94403, -91.04922, sign("ANIMAL_CROSSING"), 4),
      row(4, "schoolZone", false, 40.48766, -89.05442, {}, 5),
    ];
    v.body.meta = { total: v.body.items.length, page: 1, limit: 200, total_pages: 1, has_next: false, has_prev: false };
  });
  // The saved route through the fuel stop: the dispatcher saved the plan with QuikTrip #1935 on it,
  // so the map's own blue line runs pickup → I-35E south → the station → back north onto I-635 and
  // on. Road coordinates in scripts/data/load8812-fuel-detour.json; spliced where they leave and
  // rejoin the recorded line.
  edit(`GET /api/v1/trips/${TRIP}/route`, (v) => {
    const g = v.body?.geometry;
    if (g?.type !== "LineString") return;
    const detour = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "data/load8812-fuel-detour.json"), "utf8"));
    if (g.coordinates.some(([x, y]) => x === detour.qt[0] && y === detour.qt[1])) return; // already spliced
    const nearest = (p) => g.coordinates.reduce((best, q, i) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; return d < best.d ? { i, d } : best; }, { i: 0, d: Infinity }).i;
    const leave = nearest(detour.out[0]);
    const rejoin = nearest(detour.back.at(-1));
    g.coordinates = [...g.coordinates.slice(0, leave + 1), ...detour.out, ...detour.back.slice(1), ...g.coordinates.slice(rejoin)];
    v.body.point_count = g.coordinates.length;
  });
  // Send trip to driver → Telegram: the message the dispatch template renders
  // (`GET /trips/{uuid}/dispatch/preview`), one per "Send the fuel stops" switch.
  {
    const route = "https://www.google.com/maps/dir/32.945577,-96.914083/32.826327,-96.886374/36.922058,-89.313915/40.500939,-89.056103";
    const lines = (fuel) => [
      "Load #8812 — CW Carriers USA Inc · PO SH1621643",
      `PICKUP Nov 6 — ${FACILITY.pickup}`,
      "1215 West Crosby Road, Suite 250, Carrollton, TX 75006",
      "Check in at the guard shack, dock 4. Ref S525489SI26.",
      "",
      `DELIVERY Nov 9, 08:00–15:00 — ${FACILITY.dropoff}`,
      "2601 West College Avenue, Normal, IL 61761",
      "Call 30 min out. Do not arrive before 08:00.",
      "",
      ...(fuel ? ["Fuel: 2 stops · 150 gal · $801.35", "QuikTrip #1935 Dallas TX → Flying J Sikeston MO", ""] : []),
      `Route: ${route}`,
    ].join("\n");
    const key = `GET /api/v1/trips/${TRIP}/dispatch/preview`;
    const file = idx[key] ?? "GET_trips_dispatch_preview-load8812.json";
    const body = (fuel) => ({ success: true, name: "Dispatch", message_type: "dispatch", rendered_message: lines(fuel), load_number: "8812", trip_uuid: TRIP });
    fs.writeFileSync(path.join(MOCK, file), JSON.stringify([true, false].map((fuel) => ({ search: `?include_fuel_stops=${fuel}&include_route_map=true`, status: 200, body: body(fuel) }))));
    if (!idx[key]) { idx[key] = file; fs.writeFileSync(path.join(MOCK, "index.json"), JSON.stringify(idx, null, 1)); }
  }
  console.log(`load live: truck at mile ${AT_MI} (${AT.lat}, ${AT.lng}), ${milesLeft} mi left, ETA ${eta}, 2 fuel stops, 5 road alerts, dispatch preview`);
}

// Fleet slide: the dev company's work orders, maintenance schedule, issue #8 and inventory types
// are mostly test rows ("123", "test mntc 3", "CLAUDE-TEST cell 4", "fdasfasf", a type named "1").
// Presentation data in their place — the same screens, plausible values; nothing in the UI changes.
{
  const edit = (key, fn) => {
    const f = idx[key];
    if (!f) return console.log(`fleet: ${key} not recorded`);
    const file = path.join(MOCK, f);
    const vs = JSON.parse(fs.readFileSync(file, "utf8"));
    vs.forEach(fn);
    fs.writeFileSync(file, JSON.stringify(vs));
  };
  const TODAY = Date.parse("2026-11-26T12:00:00Z");
  const day = (n) => new Date(TODAY + n * 864e5).toISOString().slice(0, 10);
  const at = (n, h = 14) => new Date(TODAY + n * 864e5 + (h - 12) * 36e5).toISOString().replace(/\.\d+Z$/, ".000000Z");

  // Work orders — 16 rows, newest first: what the shop has open now, then what was closed.
  const SHOPS = ["Love's Truck Care", "TA Truck Service - Meridian MS", "Southern Tire Mart", "Speedco — Amarillo, TX", "Midway Truck Service", "Rush Truck Center — Dallas"];
  const WO = [
    // number, type, status, priority, shop, truck, parts, labor, days ago
    ["WO-000168", "repair", "open", "high", 2, "GL4761", 412.5, 280, 0],
    ["WO-000167", "repair", "in_progress", "critical", 0, "GL6876", 1240.8, 540, 1],
    ["WO-000166", "preventive_maintenance", "in_progress", "medium", 3, "GL5330", 186.4, 150, 1],
    ["WO-000165", "inspection", "open", "medium", 4, "GL2578", 0, 165, 2],
    ["WO-000164", "repair", "on_hold", "high", 5, "GL6887", 2310, 720, 3],
    ["WO-000163", "repair", "draft", "low", 1, "GL0687", 96.2, 85, 3],
    ["WO-000162", "preventive_maintenance", "completed", "medium", 3, "GL5270", 214.75, 150, 4],
    ["WO-000161", "repair", "completed", "high", 2, "GL4759", 1688, 360, 6],
    ["WO-000160", "inspection", "completed", "medium", 4, "GL0921", 38.5, 165, 7],
    ["WO-000159", "repair", "completed", "critical", 0, "GL9877", 865.3, 420, 8],
    ["WO-000158", "preventive_maintenance", "completed", "medium", 3, "GL6876", 192.1, 150, 9],
    ["WO-000157", "repair", "completed", "high", 1, "GL0919", 540, 310, 11],
    ["WO-000156", "repair", "completed", "medium", 5, "GL4163", 1320.45, 480, 12],
    ["WO-000155", "inspection", "completed", "medium", 4, "GL8943", 0, 165, 14],
    ["WO-000154", "preventive_maintenance", "completed", "medium", 3, "GL4761", 204.6, 150, 15],
    ["WO-000153", "repair", "completed", "high", 2, "GL2553", 712.9, 260, 17],
  ];
  // only the list page's own request — the driver / truck pages filter the same endpoint
  const unfiltered = (v) => !/filters=/.test(decodeURIComponent(v.search ?? "")) && v.body?.items?.length;
  edit("GET /api/v1/fleet/work-orders", (v) => {
    if (!unfiltered(v)) return;
    const src = v.body.items;
    const drivers = src.map((x) => x.driver).filter(Boolean);
    v.body.items = WO.map(([n, type, status, priority, shop, truck, parts, labor, ago], i) => {
      const base = src[i % src.length];
      const total = Math.round((parts + labor) * 100) / 100;
      const done = status === "completed";
      return {
        ...base, tags: [], work_order_number: n, work_order_type: type, status, priority,
        vendor: { uuid: `00000000-0000-4000-8000-0000000000${String(shop).padStart(2, "0")}`, name: SHOPS[shop] },
        truck: { ...(base.truck ?? {}), uuid: base.truck?.uuid ?? `00000000-0000-4000-9000-${String(i).padStart(12, "0")}`, truck_number: truck },
        trailer: null, secondary_driver: null, driver: drivers[i % drivers.length] ?? null, procedure: null, bill: null,
        total_parts: parts.toFixed(2), total_labor: labor.toFixed(2), subtotal: total.toFixed(2), tax_amount: "0.00", fee_amount: "0.00",
        total_cost: total.toFixed(2), amount_paid: done ? total.toFixed(2) : "0", balance_due: done ? "0" : total.toFixed(2),
        payment_status: done ? "paid" : "unpaid", completed_at: done ? at(-ago + 1) : null,
        scheduled_on: day(-ago), due_date: day(-ago + 2), created_at: at(-ago, 9), updated_at: at(-ago + (done ? 1 : 0), 16),
        location: null, meta: null, accounting_sync: null,
      };
    });
    v.body.meta = { ...v.body.meta, total: WO.length };
  });
  edit("GET /api/v1/fleet/work-orders/summary", (v) => {
    const by = (k) => WO.filter((w) => w[2] === k).length;
    v.body = { total: WO.length, by_status: { draft: by("draft"), open: by("open"), in_progress: by("in_progress"), on_hold: by("on_hold"), completed: by("completed"), cancelled: 0 },
      by_priority: { low: WO.filter((w) => w[3] === "low").length, medium: WO.filter((w) => w[3] === "medium").length, high: WO.filter((w) => w[3] === "high").length, critical: WO.filter((w) => w[3] === "critical").length } };
  });

  // Maintenance — recurring services per truck, due around today.
  const MT = [
    // title, truck, days until due, interval days
    ["Oil change", "GL4761", -3, 90], ["PM-A service", "GL6876", 2, 90], ["Annual DOT inspection", "GL5330", 5, 365],
    ["Brake inspection", "GL2578", 9, 180], ["Tire rotation", "GL6887", 12, 120], ["Oil change", "GL0687", 18, 90],
    ["DPF cleaning", "GL5270", 24, 365], ["Coolant flush", "GL4759", 31, 365], ["PM-B service", "GL0921", 38, 180],
    ["Brake inspection", "GL9877", 45, 180], ["Tire rotation", "GL0919", 52, 120], ["Annual DOT inspection", "GL4163", 60, 365],
    ["Oil change", "GL8943", 66, 90], ["Reefer unit service", "GL2553", 74, 180],
  ];
  const mStatus = (d) => (d < 0 ? "expiry" : d <= 7 ? "due_soon" : "upcoming");
  edit("GET /api/v1/fleet/maintenance", (v) => {
    if (!unfiltered(v)) return;
    const src = v.body.items;
    v.body.items = MT.map(([title, truck, d, every], i) => ({
      ...src[i % src.length], maintenance_number: i + 1, title, note: null, display_status: mStatus(d), is_recurring: true, is_active: true, is_archived: false,
      truck: { uuid: src[i % src.length].truck?.uuid ?? `00000000-0000-4000-a000-${String(i).padStart(12, "0")}`, truck_number: truck }, trailer: null,
      procedure_category: null, procedure: null, track_by_date: true, date_interval_days: every, next_due_date: day(d), prev_service_at: day(d - every),
      date_advance_notice_days: 7, days_until_due: d, track_by_miles: false, odometer_interval_miles: null, next_due_miles: null, miles_until_due: null,
    }));
    v.body.meta = { ...v.body.meta, total: MT.length };
  });
  edit("GET /api/v1/fleet/maintenance/counts", (v) => {
    const c = (s) => MT.filter((m) => mStatus(m[2]) === s).length;
    v.body = { upcoming: c("upcoming"), due_soon: c("due_soon"), expiry: c("expiry"), total: MT.length };
  });

  // Issue #8: a real-sounding title and note on its own page.
  const ISSUE = "842afa99-3d13-4780-a817-ce8f60d14acf";
  const fixIssue = (x) => { if (x?.uuid === ISSUE) Object.assign(x, { title: "Flat tire — passenger-side drive", display_name: "#8 Flat tire — passenger-side drive", note: "Driver reports a flat on the passenger-side drive tire. Needs a tire service close to the truck." }); };
  edit(`GET /api/v1/fleet/issues/${ISSUE}`, (v) => fixIssue(v.body));
  // on the list it is the case the slide opens (the Figma issue page: IS-000024, GL5330 engine derate)
  edit("GET /api/v1/fleet/issues", (v) => (v.body.items ?? []).forEach((x) => {
    if (x?.uuid !== ISSUE) return;
    Object.assign(x, { issue_number: 24, title: "GL5330 engine derate", display_name: "#24 GL5330 engine derate", note: "SPN 3251 FMI 0: DPF pressure high. Engine derate is on.",
      truck: { ...x.truck, truck_number: "GL5330" }, due_date: day(0), days_until_due: 0, display_status: "due_soon", created_at: at(0, 11), updated_at: at(0, 11) });
  }));

  // Inventory: the type named "1" and two empty test types.
  edit("GET /api/v1/fleet/inventory-assets/summary", (v) => {
    v.body.items = v.body.items.filter((r) => r.total > 0);
    for (const r of v.body.items) if (r.asset_type.name === "1") r.asset_type.name = "Tire Chains";
    if (v.body.meta) v.body.meta.total = v.body.items.length;
  });
  // the Types table lists /asset-types and joins the summary: same rename, same empty types out
  edit("GET /api/v1/fleet/asset-types", (v) => {
    if (!Array.isArray(v.body)) return;
    v.body = v.body.filter((t) => !["Preventive maintenance", "Spare tires"].includes(t.name));
    for (const t of v.body) if (t.name === "1") t.name = "Tire Chains";
  });
  console.log(`fleet: ${WO.length} work orders, ${MT.length} maintenance services, issue #8 and inventory types cleaned`);
}

// HR slide ("Every driver, everything HR"): the dev company's HR lists are near-empty or hold
// test typing. Mock DATA only, in the API's own shapes and enum values: Ivan Powell's events
// and weekly earnings, document requests, drivers' contract requests (sent from the driver
// app), feedback comments / departments, and a few more leave requests. People are the
// fixture's own (already masked) drivers.
{
  const DRIVER = "2e64eb09-4924-4503-a7d8-e873d1e35547";
  const CO = { uuid: "ff19adbc-6afc-40fc-94bb-334c4f2dbd4d", name: "Acme Logistics" };
  const file = (key) => idx[key] && path.join(MOCK, idx[key]);
  const edit = (key, fn) => {
    const f = file(key);
    if (!f) return console.log(`hr: ${key} not recorded`);
    const vs = JSON.parse(fs.readFileSync(f, "utf8"));
    vs.forEach(fn);
    fs.writeFileSync(f, JSON.stringify(vs));
  };
  const meta = (n, limit = 50) => ({ total: n, page: 1, limit, total_pages: n ? Math.ceil(n / limit) : 0, has_next: n > limit, has_prev: false });
  const uid = (n) => `7a0c${String(n).padStart(4, "0")}-5e1d-4c2a-9b7f-${String(n).padStart(12, "0")}`;
  // people: the fixture's drivers (masked), Ivan Powell left out where he'd repeat
  const drv = (() => {
    const f = file("GET /api/v1/drivers");
    const items = f ? JSON.parse(fs.readFileSync(f, "utf8"))[0].body.items : [];
    const title = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    const seen = new Set(["Ivan Powell", "David Coleman", "Priya Perry"]); // Ivan + the two recorded leave requests
    return items.map((d) => ({ uuid: d.uuid, name: title((d.full_name ?? `${d.first_name} ${d.last_name}`).replace(/\s+/g, " ").trim()) }))
      .filter((d) => d.uuid !== DRIVER && !seen.has(d.name) && seen.add(d.name));
  })();
  const P = (i) => drv[i % drv.length] ?? { uuid: uid(900 + i), name: "Marcus Bennett" };
  const OFFICE = { uuid: "6815d5ee-b418-4cc9-a300-df0fe0b1d51d", full_name: "Dana Reyes" };

  // ---- Ivan Powell: a full earnings chart (every week of the period)
  const EARN = [16850, 12400, 18200, 14300, 15100, 11800, 16400, 13900, 9600, 14700, 12900, 15600];
  edit("GET /api/v1/analytics/driver-weekly-earnings", (v) => {
    if (!v.search.includes(DRIVER) || !Array.isArray(v.body)) return;
    v.body.forEach((w, i) => {
      const rev = EARN[i % EARN.length], d = Math.round(rev * 35) / 100;
      Object.assign(w, { driver_earnings: d.toFixed(2), company_earnings: (rev - d).toFixed(2), total_revenue: rev.toFixed(2) });
    });
  });

  // ---- Ivan Powell: safety events (labels / statuses as the API writes them)
  const EV = [
    { at: "2026-11-21T15:42:00", behavior: "following_distance", label: "Following distance", detail: "Under 1 s behind at 62 mph", loc: "I 70, Hays, KS", rs: "needs_review", sl: "Needs review", pts: -2.4 },
    { at: "2026-11-12T09:18:00", behavior: "harsh_braking", label: "Harsh braking", detail: "0.52 g at 48 mph", loc: "I 35, Ardmore, OK", rs: "coachable", sl: "Needs coaching", pts: -1.8 },
    { at: "2026-10-30T22:05:00", behavior: "speeding", label: "Speeding", detail: "Up to 74 mph in a 65", loc: "US 287, Amarillo, TX", rs: "coached", sl: "Coached", pts: -3.2 },
    { at: "2026-10-17T13:31:00", behavior: "following_distance", label: "Following distance", detail: "1.2 s behind at 58 mph", loc: "I 44, Joplin, MO", rs: "dismissed", sl: "Dismissed", pts: 0 },
    { at: "2026-10-03T06:47:00", behavior: "harsh_braking", label: "Harsh braking", detail: "0.47 g at 41 mph", loc: "I 40, Little Rock, AR", rs: "acknowledged", sl: "Acknowledged", pts: -1.5 }, // short: the Events tab's column cuts longer labels
    { at: "2026-09-22T18:12:00", behavior: "speeding", label: "Speeding", detail: "Up to 70 mph in a 65", loc: "I 55, Sikeston, MO", rs: "dismissed", sl: "Dismissed", pts: 0 },
  ];
  edit(`GET /api/v1/safety/drivers/${DRIVER}/events`, (v) => {
    const base = v.body?.items?.find((e) => e.behavior === "speeding");
    if (!base || v.body.items.length > 1) return;
    const rows = EV.map((e, i) => ({
      ...base, uuid: uid(100 + i), occurred_at: e.at, behavior: e.behavior, label: e.label, detail: e.detail,
      alert_count: 1, alerts: [{ uuid: uid(100 + i), occurred_at: e.at, detail: e.detail }], location: e.loc,
      truck: { uuid: "1d4e2f8a-0b6c-4c1e-9f3a-2b5d8e7c6a41", truck_number: "GL2578", make: null },
      provider_coaching_status: e.rs === "needs_review" ? "needs_review" : null, review_status: e.rs, status_label: e.sl,
      outcome: e.rs === "dismissed" ? "Dismissed: the camera shows a vehicle cutting in." : e.rs === "coached" || e.rs === "acknowledged" ? "Coached in person." : null,
      score_points: e.pts, dismissal_gives_back: -e.pts,
      coaching: e.rs === "coached" || e.rs === "acknowledged" ? { ...base.coaching, assignment_uuid: uid(200 + i) } : null,
    }));
    base.outcome = "Coached in person. The driver acknowledged it in the app.";
    v.body.items = [rows[0], rows[1], rows[2], rows[3], rows[4], rows[5], base].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
    v.body.meta = meta(v.body.items.length);
  });
  edit(`GET /api/v1/safety/drivers/${DRIVER}/events/summary`, (v) => {
    Object.assign(v.body, {
      events: 7, dismissed: 2, needs_action: 2, to_review: 1, to_coach: 1,
      most_common: { label: "Speeding", count: 3, of: 7 }, per_1000_miles: 0.47,
      last_event: { date: "2026-11-21", days_ago: 5, label: "Following distance" },
      behaviors: [{ key: "speeding", label: "Speeding", count: 3 }, { key: "following_distance", label: "Following distance", count: 2 }, { key: "harsh_braking", label: "Harsh braking", count: 2 }],
      open_badge: 2,
    });
  });

  // ---- Document requests (what the office asked candidates to send)
  const DOCS = [
    ["medical_card", "Medical card", "requested", "2026-11-25T14:10:00Z", ["sms", "email"]],
    ["mvr", "MVR", "requested", "2026-11-25T10:32:00Z", ["sms"]],
    ["cdl_back", "CDL back", "requested", "2026-11-24T16:05:00Z", ["telegram"]],
    ["psp_report", "PSP report", "requested", "2026-11-24T09:48:00Z", ["email"]],
    ["cdl_front", "CDL front", "received", "2026-11-23T15:20:00Z", ["sms", "email"]],
    ["clearinghouse_query", "Clearinghouse query", "received", "2026-11-23T11:02:00Z", ["email"]],
    ["medical_card", "Medical card", "received", "2026-11-22T13:44:00Z", ["telegram"]],
    ["cdl_front", "CDL front", "received", "2026-11-21T08:15:00Z", ["sms"]],
    ["mvr", "MVR", "requested", "2026-11-20T17:30:00Z", ["sms", "email"]],
  ];
  const docRows = DOCS.map(([kind, label, status, at, channels], i) => ({
    uuid: uid(300 + i), doc_kind: kind, doc_label: label, note: null, status, channels,
    driver_bot_linked: channels.includes("telegram"),
    received_at: status === "received" ? new Date(Date.parse(at) + (3 + i) * 3600_000).toISOString() : null,
    cancelled_at: null, last_notified_at: at, created_at: at,
    hiring_case_uuid: uid(400 + i), person_name: P(i + 3).name,
  }));
  const cancelled = (() => {
    const f = file("GET /api/v1/hr/hiring/document-requests");
    const vs = f ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
    const big = vs.filter((v) => v.body?.items).sort((a, b) => b.body.items.length - a.body.items.length)[0];
    return (big?.body.items ?? []).filter((r) => r.status === "cancelled").map((r, i) => ({ ...r, person_name: P(20 + i).name }));
  })();
  edit("GET /api/v1/hr/hiring/document-requests", (v) => {
    if (!v.body?.items) return;
    const all = [...docRows, ...cancelled];
    const st = decodeURIComponent(v.search).match(/"status":\{"\$eq":"(\w+)"/)?.[1];
    const rows = st ? all.filter((r) => r.status === st) : all;
    const limit = +(new URLSearchParams(v.search).get("limit") ?? 50);
    v.body.items = rows.slice(0, limit);
    v.body.meta = meta(rows.length, limit);
  });

  // ---- Contract requests (drivers ask from the driver app: extend, end, new terms)
  const REQ = [
    { kind: "extension", end: "2027-12-31", reason: "Happy with the lane and the truck — I'd like another year.", at: "2026-11-25T18:20:00Z" },
    { kind: "new_terms", terms: { rate_type: "cpm", rate_value: "68" }, reason: "Two years without a claim — asking for a higher per-mile rate.", at: "2026-11-25T09:05:00Z" },
    { kind: "termination", last: "2026-12-19", reason: "Moving closer to family in Ohio.", at: "2026-11-24T21:40:00Z" },
    { kind: "extension", end: "2027-06-30", reason: "Extend six months, same terms.", at: "2026-11-24T12:12:00Z" },
    { kind: "new_terms", terms: { contract_type: "lease_operator" }, reason: "Want to move to the lease-purchase program.", at: "2026-11-23T15:33:00Z" },
    { kind: "extension", end: "2027-11-30", reason: null, at: "2026-11-22T08:47:00Z" },
  ];
  const reqRows = REQ.map((r, i) => {
    const p = P(i + 1);
    return {
      uuid: uid(500 + i), company: CO, contract_kind: "driver", kind: r.kind, status: "pending",
      contract: { uuid: uid(600 + i), contract_number: String(8878700 + i * 37), status: "active", contract_start_date: "2026-01-05", contract_end_date: "2026-12-31" },
      driver: { uuid: p.uuid, name: p.name }, vendor: null, requested_by: { uuid: p.uuid, name: p.name },
      requested_end_date: r.end ?? null, last_day: r.last ?? null, proposed_terms: r.terms ?? null, reason: r.reason,
      decided_by: null, decided_at: null, decision_note: null, result_contract: null, offboarding_process_uuid: null, warnings: [], created_at: r.at,
    };
  });
  edit("GET /api/v1/settings/hr/contract-requests", (v) => {
    const limit = +(new URLSearchParams(v.search).get("limit") ?? 50);
    v.body = { items: reqRows.slice(0, limit), meta: meta(reqRows.length, limit) };
  });

  // ---- Feedback: the test typing replaced, departments named
  const DEPT = { "133630da-94ce-42f3-be9c-34316e88587e": "Dispatch", "94e0bc76-76ba-4fda-9a2d-f3e139586ac7": "Safety" };
  const DEPT_NAMES = ["Dispatch", "Safety", "Accounting", "Maintenance"];
  const deptName = (d) => d && (DEPT[d.uuid] ?? DEPT_NAMES[parseInt(d.uuid.slice(0, 2), 16) % DEPT_NAMES.length]);
  const COMMENTS = {
    "9d52ee55": "Got me home on time for my daughter's birthday. Thank you.",
    "6922cd37": "Slow to respond to my messages last week.",
    "3256be2a": "Helpful and professional dispatching.",
    "1023de0b": "Settlement questions took three days to get an answer.",
    "e08dfb1d": "Detention pay was missing on two loads.",
    "80f45dd9": "Shop got the truck back on the road the same day.",
    "54c952cf": "Always picks up the phone at night.",
    "2a8f3b32": "Fuel card was declined twice at the pump.",
    "ed2b8077": "Best routing I've had — no wasted miles.",
    "87893bb9": "Home time request was approved late.",
  };
  edit("GET /api/v1/hr/feedback", (v) => {
    (v.body?.items ?? []).forEach((r, i) => {
      if (r.subject_user?.full_name) r.subject_user.full_name = r.subject_user.full_name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      if (r.submitted_by) { const p = P(i + 14); r.submitted_by = { uuid: p.uuid, full_name: p.name }; }
      const c = COMMENTS[r.uuid.slice(0, 8)];
      if (c) r.comment = c;
      if (r.department) r.department.name = deptName(r.department);
    });
  });
  edit("GET /api/v1/hr/feedback/summary", (v) => {
    for (const d of v.body?.by_department ?? []) d.department.name = deptName(d.department);
  });

  // ---- Leave requests: a few more, pending and upcoming, beside the recorded two
  const LEAVE = [
    ["vacation", "2026-12-21", "2027-01-02", 13, "pending", null, "keeps_truck", "Christmas with family"],
    ["sick", "2026-11-26", "2026-11-28", 3, "pending", null, null, null],
    ["personal", "2026-12-08", "2026-12-10", 3, "approved", "upcoming", "keeps_truck", "Court date"],
    ["vacation", "2026-12-14", "2026-12-27", 14, "approved", "upcoming", "drop_at_yard", null],
    ["unpaid", "2026-11-17", "2026-11-23", 7, "approved", "ended", "truck_reassigned", null],
    ["vacation", "2026-11-23", "2026-11-27", 5, "rejected", null, null, "Thanksgiving week"],
  ];
  const leaveRows = LEAVE.map(([type, s, e, n, status, phase, plan, reason], i) => {
    const p = P(i + 8);
    const at = new Date(Date.parse("2026-11-25T10:00:00Z") - i * 86400_000 * 1.6).toISOString();
    return {
      uuid: uid(700 + i), driver: { uuid: p.uuid, full_name: p.name }, leave_type: type, start_date: s, end_date: e, days_count: n,
      reason, status, requested_by: OFFICE, decided_by: status === "pending" ? null : OFFICE, decided_at: status === "pending" ? null : at,
      decision_note: status === "rejected" ? "Peak week — please pick other dates." : null, created_at: at, updated_at: at, company: CO,
      returned_on: phase === "ended" ? e : null, truck_plan: plan, phase, activated_at: phase === "ended" ? s + "T08:00:00Z" : null,
      offboarding_process_uuid: null, return_checklist: null, reason_hidden: type === "sick", warnings: [],
    };
  });
  edit("GET /api/v1/hr/leave-requests", (v) => {
    if (!v.body?.items) return;
    const rec = v.body.items.filter((r) => !r.uuid.startsWith("7a0c")).map((r) => ({ ...r, driver: r.driver && { ...r.driver, full_name: r.driver.full_name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) }, requested_by: OFFICE, decided_by: r.decided_by && OFFICE }));
    v.body.items = [...leaveRows, ...rec];
    v.body.meta = meta(v.body.items.length);
  });
  console.log(`hr: ${EV.length + 1} events for Ivan Powell, ${docRows.length} document requests, ${reqRows.length} contract requests, ${leaveRows.length} leave requests added`);
}

// HR slide, part 2 — Ivan Powell's page without empty cards: the Main cards follow the weekly
// earnings above (Oct / Nov), the HR tab gets a leave, two referrals and feedback about him,
// and the safety score counts the scored events added above (same points, same dates).
{
  const DRIVER = "2e64eb09-4924-4503-a7d8-e873d1e35547";
  const USER = "7400dacd-4046-49d2-96fa-c3a70256a246"; // his app user (referrals, feedback)
  const CO = { uuid: "ff19adbc-6afc-40fc-94bb-334c4f2dbd4d", name: "Acme Logistics" };
  const edit = (key, fn) => {
    const f = idx[key] && path.join(MOCK, idx[key]);
    if (!f) return console.log(`hr2: ${key} not recorded`);
    const vs = JSON.parse(fs.readFileSync(f, "utf8"));
    vs.forEach(fn);
    fs.writeFileSync(f, JSON.stringify(vs));
  };
  const meta = (n) => ({ total: n, page: 1, limit: 100, total_pages: n ? 1 : 0, has_next: false, has_prev: false });

  // Main: month cards — Nov = weeks Nov 2…23 of the chart, Oct = Oct 5…26 (35 % to the driver)
  const MONTH = {
    "2026-11-01": { trips: 11, loaded_miles: 8420, total_miles: 9310, utilization_pct: "86.00", total_revenue: "52800.00", driver_earnings: "18480.00", fuel_cost: "4210.40", toll_cost: "186.25", work_order_cost: "640.00", net: "29283.35" },
    "2026-10-01": { trips: 12, loaded_miles: 9140, total_miles: 10120, utilization_pct: "90.00", total_revenue: "57200.00", driver_earnings: "20020.00", fuel_cost: "4562.80", toll_cost: "210.50", work_order_cost: "0.00", net: "32406.70" },
  };
  edit("GET /api/v1/analytics/driver-detail-cards", (v) => {
    const m = v.search.includes(DRIVER) && MONTH[new URLSearchParams(v.search).get("start_date")];
    if (m) Object.assign(v.body, m, { on_time_delivery_pct: "96.00" });
  });

  // HR tab: a leave taken this month, two referrals, feedback about him
  const leave = {
    uuid: "7a0c0800-5e1d-4c2a-9b7f-000000000800", driver: { uuid: DRIVER, full_name: "Ivan Powell" }, leave_type: "vacation",
    start_date: "2026-11-03", end_date: "2026-11-06", days_count: 4, reason: "Family visit", status: "approved",
    requested_by: null, decided_by: { uuid: "6815d5ee-b418-4cc9-a300-df0fe0b1d51d", full_name: "Dana Reyes" }, decided_at: "2026-10-27T15:10:00Z",
    decision_note: null, created_at: "2026-10-27T09:40:00Z", updated_at: "2026-11-06T18:00:00Z", company: CO, returned_on: "2026-11-07",
    truck_plan: "keeps_truck", phase: "ended", activated_at: "2026-11-03T08:00:00Z", offboarding_process_uuid: null, return_checklist: null, reason_hidden: false, warnings: [],
  };
  edit("GET /api/v1/hr/leave-requests", (v) => {
    if (decodeURIComponent(v.search).includes(`"driver.uuid":{"$eq":"${DRIVER}"`)) { v.body.items = [leave]; v.body.meta = meta(1); }
  });
  edit(`GET /api/v1/hr/drivers/${DRIVER}/leave-balance`, (v) => {
    const vac = v.body.items?.find((i) => i.leave_type === "vacation");
    if (vac) Object.assign(vac, { used: 4, remaining: vac.entitlement - 4 });
  });
  const reward = (n, name, status, at, paid) => ({
    uuid: `7a0c0810-5e1d-4c2a-9b7f-00000000081${n}`, status, referrer: { uuid: USER, full_name: "Ivan Powell" },
    candidate: { uuid: `7a0c0820-5e1d-4c2a-9b7f-00000000082${n}`, full_name: name }, bonus_amount: "150.00",
    eligibility_note: status === "paid" ? "Stayed 12 days" : "Hired · eligible after 12 days", paid_at: paid, created_at: at, updated_at: paid ?? at, company: CO,
  });
  edit("GET /api/v1/hr/referral-rewards", (v) => {
    if (!v.search.includes(USER)) return;
    v.body.items = [reward(1, "Marcus Bennett", "pending", "2026-11-18T10:20:00Z", null), reward(2, "Owen Fisher", "paid", "2026-10-02T14:05:00Z", "2026-10-21T09:00:00Z")];
    v.body.meta = meta(2);
  });
  edit("GET /api/v1/analytics/driver-hr-cards", (v) => {
    if (!v.search.includes(DRIVER)) return;
    const nov = v.search.includes("2026-11-01");
    Object.assign(v.body, nov
      ? { payable_amount: "150.00", paid_amount: "0", total_amount: "150.00", referrals_count: 1, hired_count: 1, days_approved: 4, days_requested_total: 4, entitlement_remaining_days: 26, feedback_count: 3, avg_rating: 4.3, positive_count: 2, negative_count: 1, unacknowledged_count: 1 }
      : { payable_amount: "0", paid_amount: "150.00", total_amount: "150.00", referrals_count: 1, hired_count: 1, days_approved: 0, days_requested_total: 4, entitlement_remaining_days: 30, feedback_count: 2, avg_rating: 4, positive_count: 1, negative_count: 1, unacknowledged_count: 0 });
  });
  edit("GET /api/v1/hr/feedback/summary", (v) => {
    const m = v.body?.by_member;
    if (m && !m.some((x) => x.subject_user.uuid === USER)) m.push({ total: 3, positive: 2, negative: 1, unacknowledged: 1, avg_rating: 4.3, subject_user: { uuid: USER, full_name: "Ivan Powell" } });
  });

  // Safety score: the four scored events added above count in Driving (points as on the Events tab)
  const SCORED = [
    { uuid: "7a0c0100-5e1d-4c2a-9b7f-000000000100", at: "2026-11-21T15:42:00", behavior: "following_distance", label: "Following distance", status: "needs_review", pts: -2.4, day: "Nov 21" },
    { uuid: "7a0c0101-5e1d-4c2a-9b7f-000000000101", at: "2026-11-12T09:18:00", behavior: "harsh_braking", label: "Harsh braking", status: "coachable", pts: -1.8, day: "Nov 12" },
    { uuid: "7a0c0102-5e1d-4c2a-9b7f-000000000102", at: "2026-10-30T22:05:00", behavior: "speeding", label: "Speeding", status: "coached", pts: -3.2, day: "Oct 30" },
    { uuid: "7a0c0104-5e1d-4c2a-9b7f-000000000104", at: "2026-10-03T06:47:00", behavior: "harsh_braking", label: "Harsh braking", status: "acknowledged", pts: -1.5, day: "Oct 3" },
  ];
  const extra = -SCORED.reduce((s, e) => s + e.pts, 0); // 8.9
  edit(`GET /api/v1/drivers/${DRIVER}/safety-score`, (v) => {
    const b = v.body;
    const drv = b.sources?.find((s) => s.key === "driving");
    if (!drv || drv.lost > 7.2) return;
    drv.lost = Math.round((drv.lost + extra) * 10) / 10; // 16.0
    drv.score = Math.round(100 - drv.lost / (drv.weight_used / 100)); // the source's own 0–100
    const used = b.sources.filter((s) => s.used);
    b.score = Math.round(100 - used.reduce((n, s) => n + s.lost, 0));
    for (const h of b.history ?? []) if (h.as_of === b.as_of) h.score = b.score; else h.score = Math.min(h.score, b.score + 5); // the trend card ends on today's score
    if (b.driving) Object.assign(b.driving, { events_counted: (b.driving.events_counted ?? 1) + SCORED.length, points: (b.driving.points ?? 0) + SCORED.length, per_1000_miles: 0.337 });
    const rows = SCORED.map((e) => ({ event_uuid: e.uuid, event_uuids: [e.uuid], occurred_at: e.at, behavior: e.behavior, label: e.label, alert_count: 1, status: e.status, points: 1, score_points: e.pts, dismissal_gives_back: -e.pts, text: `${e.label}, ${e.day} −${-e.pts}` }));
    b.pulling_down.driving = [...b.pulling_down.driving, ...rows].sort((a, c) => a.score_points - c.score_points);
  });
  edit(`GET /api/v1/safety/drivers/${DRIVER}/events/summary`, (v) => {
    const s = v.body.score;
    if (!s || s.events.length > 1) return;
    s.driving_lost = Math.round((s.driving_lost + extra) * 10) / 10;
    s.events = [...s.events, ...SCORED.map((e) => ({ event_uuid: e.uuid, label: e.label, occurred_at: e.at, score_points: e.pts, dismissal_gives_back: -e.pts }))];
  });
  console.log(`hr2: Ivan Powell — month cards, leave, 2 referrals, feedback, ${SCORED.length} scored events in the safety score`);
}

// Hiring slide, last beat (E-sign): the dev company has two live packages, one of them test
// typing ("· test", "HQ main line", "Test rule") and two voided test sends. Mock DATA in the
// API's own shapes, enum values and backend sentences (app/esign/services/events.py): the
// recorded "Company driver package" (its five real documents) sent to five of the fixture's
// (masked) drivers, at different points. The first one is sent today; a second list,
// public/mock/esign-packages-signed.json (+ -stats), has the same package signed from the
// phone — capture-pages.mjs swaps it in for the "esign-signed" capture only.
{
  const file = (key) => idx[key] && path.join(MOCK, idx[key]);
  const pf = file("GET /api/v1/esign/packages");
  if (!pf) console.log("esign: not recorded");
  else {
    const vs = JSON.parse(fs.readFileSync(pf, "utf8"));
    const rec = vs[0].body.items.find((p) => p.documents?.length === 5) ?? vs[0].body.items[0];
    const CO = rec.company;
    const df = file("GET /api/v1/drivers");
    const title = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    const seen = new Set(["Ivan Powell"]);
    const drv = (df ? JSON.parse(fs.readFileSync(df, "utf8"))[0].body.items : [])
      .map((d) => title((d.full_name ?? `${d.first_name} ${d.last_name}`).replace(/\s+/g, " ").trim()))
      .filter((n) => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(n) && !seen.has(n) && seen.add(n));
    const NAMES = [drv[3] ?? "Marcus Bennett", drv[4] ?? "Elena Hayes", drv[5] ?? "Owen Griffin", drv[6] ?? "Nadia Cruz", drv[7] ?? "Caleb Ford"];
    const uid = (n, k) => `5e5a${String(n).padStart(4, "0")}-0c1d-4e2a-8b7f-${String(k).padStart(12, "0")}`;
    const DOCS = rec.documents.map(({ uuid, doc_key, name, rule_code, needs_carrier }) => ({ uuid, doc_key, name, rule_code, needs_carrier }));
    const t = (s) => `2026-11-${s}Z`;
    // one package: i = row, signed = how many of its documents the driver signed, opened = opened at all
    const pkg = (i, { sent, opened, signed = 0, signedAt = [], docs = 5, overdue = false, reminders = [], completed = null }) => {
      const name = NAMES[i];
      const email = `${name.toLowerCase().replace(" ", ".")}@acme.test`;
      const ds = DOCS.slice(0, docs).map((d, k) => {
        const s = k < signed;
        const driver_status = s ? "signed" : opened ? "opened" : "pending";
        return { ...d, uuid: i === 0 ? d.uuid : uid(i, k), driver_status, carrier_status: null, status: s ? "completed" : opened ? "driver_opened" : "driver", send_on: null, sent_at: t(sent), signed_at: s ? t(signedAt[k]) : null, updated_at: t(s ? signedAt[k] : opened ?? sent), has_signed_copy: s };
      });
      const timeline = [
        { kind: "sent", at: t(sent), text: `Sent to ${email}` },
        ...reminders.map((at) => ({ kind: "reminded", at: t(at), text: "Sent the daily reminder" })),
        ...(opened ? [{ kind: "opened", at: t(opened), text: "The driver opened the package" }] : []),
        ...ds.filter((d) => d.signed_at).map((d) => ({ kind: "signed", at: d.signed_at, text: "The driver signed" })),
        ...(completed ? [{ kind: "completed", at: t(completed), text: "Every signature is in" }] : []),
      ].sort((a, b) => a.at.localeCompare(b.at));
      const status = completed ? "completed" : signed ? "partly_signed" : opened ? "opened" : "sent";
      return {
        ...rec,
        uuid: i === 0 ? rec.uuid : uid(i, 99), owner_uuid: i === 0 ? rec.owner_uuid : uid(i, 98),
        title: `${name} · Company driver package`, template_name: "Company driver package", status,
        sent_to_email: email, sent_at: t(sent), opened_at: opened ? t(opened) : null, completed_at: completed ? t(completed) : null,
        declined_at: null, decline_reason: null, voided_at: null,
        reminded_at: reminders.length ? t(reminders.at(-1)) : null, reminder_count: reminders.length,
        last_event_at: timeline.at(-1).at, signatures: { signed, total: docs }, overdue, your_turn_since: null,
        recipients: [{ ...rec.recipients[0], uuid: i === 0 ? rec.recipients[0].uuid : uid(i, 97), name, email, status: completed ? "signed" : opened ? "opened" : "sent", opened_at: opened ? t(opened) : null, signed_at: completed ? t(completed) : null }],
        documents: ds, owner_label: name, current_email: null, last_event: timeline.at(-1), timeline, company: CO,
      };
    };
    const A_SENT = { sent: "26T14:10:12.000000" };
    const A_SIGNED = { sent: "26T14:10:12.000000", opened: "26T14:22:40.000000", signed: 5, completed: "26T14:31:05.000000", signedAt: ["26T14:24:18.000000", "26T14:25:51.000000", "26T14:27:33.000000", "26T14:29:10.000000", "26T14:31:05.000000"] };
    const rest = [
      pkg(1, { sent: "25T16:02:00.000000", opened: "26T08:41:00.000000", signed: 3, signedAt: ["26T08:44:20.000000", "26T08:46:02.000000", "26T08:49:37.000000"] }),
      pkg(2, { sent: "25T19:15:00.000000", opened: "26T07:58:00.000000" }),
      pkg(3, { sent: "24T13:30:00.000000", opened: "24T18:05:00.000000", signed: 5, completed: "24T18:19:44.000000", signedAt: ["24T18:08:10.000000", "24T18:10:31.000000", "24T18:13:02.000000", "24T18:16:25.000000", "24T18:19:44.000000"] }),
      pkg(4, { sent: "21T15:00:00.000000", docs: 2, overdue: true, reminders: ["22T15:30:00.012672", "23T15:30:00.007430", "25T15:30:00.016617"] }),
    ];
    const list = (a) => [a, ...rest];
    const stats = (rows) => {
      const by = { sent: 0, opened: 0, partly_signed: 0, waiting_on_you: 0, completed: 0, declined: 0, voided: 0 };
      rows.forEach((r) => by[r.status]++);
      const waiting = by.sent + by.opened + by.partly_signed;
      return { open: waiting, waiting_on_driver: waiting, waiting_on_driver_overdue: rows.filter((r) => r.overdue).length, waiting_on_you: 0, completed: by.completed, declined: 0, by_status: by, packages_total: rows.length, documents_total: rows.reduce((n, r) => n + r.documents.length, 0) };
    };
    const meta = (n) => ({ total: n, page: 1, limit: 25, total_pages: 1, has_next: false, has_prev: false });
    const sentRows = list(pkg(0, A_SENT));
    const signedRows = list(pkg(0, A_SIGNED));
    vs.forEach((v) => { v.body = { items: sentRows, meta: meta(sentRows.length) }; });
    fs.writeFileSync(pf, JSON.stringify(vs));
    fs.writeFileSync(path.join(MOCK, "esign-packages-signed.json"), JSON.stringify(vs.map((v) => ({ ...v, body: { items: signedRows, meta: meta(signedRows.length) } }))));
    const sf = file("GET /api/v1/esign/packages/stats");
    if (sf) {
      const ss = JSON.parse(fs.readFileSync(sf, "utf8"));
      fs.writeFileSync(sf, JSON.stringify(ss.map((v) => ({ ...v, body: stats(sentRows) }))));
      fs.writeFileSync(path.join(MOCK, "esign-packages-signed-stats.json"), JSON.stringify(ss.map((v) => ({ ...v, body: stats(signedRows) }))));
    }
    // Documents tab: every document of the same packages, open ones first (backend's default order)
    const docf = file("GET /api/v1/esign/documents");
    if (docf) {
      const rows = sentRows.flatMap((p) => p.documents.map((d) => ({ ...d, package: { uuid: p.uuid, title: p.title, template_name: p.template_name, status: p.status }, owner_type: p.owner_type, owner_uuid: p.owner_uuid, owner_label: p.owner_label, waiting_on: d.status === "completed" ? "nobody" : "driver", company: CO })));
      rows.sort((a, b) => (a.waiting_on === "nobody") - (b.waiting_on === "nobody"));
      const ds = JSON.parse(fs.readFileSync(docf, "utf8"));
      fs.writeFileSync(docf, JSON.stringify(ds.map((v) => ({ ...v, body: { items: rows, meta: meta(rows.length) } }))));
    }
    console.log(`esign: ${sentRows.length} packages (${NAMES.join(", ")}); signed variant written`);
  }
}

// Small consistency fixes between slides (QA pass). Fixed values, so a re-run changes nothing.
{
  const edit = (key, fn) => {
    const f = idx[key] && path.join(MOCK, idx[key]);
    if (!f) return console.log(`qa: ${key} not recorded`);
    const vs = JSON.parse(fs.readFileSync(f, "utf8"));
    vs.forEach(fn);
    fs.writeFileSync(f, JSON.stringify(vs));
  };
  const money = (x) => (Math.round(x * 100) / 100).toFixed(2);

  // ---- Hiring: Trevor Morales's card counts the required steps (4 of 8), his page lists 10.
  // Insurance notification and First-day forms count as required, so the card reads 4 of 10
  // and the page's 10 steps agree (the slide ticks two more to Done: 6 of 10).
  const TREVOR = "142c67da-fa19-43f8-b150-b3c9cd35ce36";
  let progress = null;
  edit(`GET /api/v1/hr/hiring-cases/${TREVOR}`, (v) => {
    const steps = v.body?.steps;
    if (!steps) return;
    for (const st of steps) if (st.step_key === "insurance_notice" || st.step_key === "first_day_forms") st.required = true;
    progress = { done: steps.filter((st) => st.status === "done").length, total: steps.filter((st) => st.required).length };
    v.body.progress = progress;
  });
  const setProgress = (v) => {
    const visit = (x) => {
      if (Array.isArray(x)) return x.forEach(visit);
      if (!x || typeof x !== "object") return;
      if (x.uuid === TREVOR && x.progress && progress) x.progress = { ...progress };
      Object.values(x).forEach(visit);
    };
    visit(v.body);
  };
  edit("GET /api/v1/hr/candidates/board", setProgress);
  edit("GET /api/v1/hr/candidates", setProgress);

  // ---- Ivan Powell's Events tab: the app's column cuts "Coached · acknowledged" to "Coached · acknov…"
  edit("GET /api/v1/safety/drivers/2e64eb09-4924-4503-a7d8-e873d1e35547/events", (v) => {
    for (const e of v.body?.items ?? []) if (e.status_label === "Coached · acknowledged") e.status_label = "Acknowledged";
  });

  // ---- Hiring schedule: the row prints scheduled_at in the event's timezone (CST), the line
  // under it is the backend's sentence, written in UTC. Orientation 8:00 AM, road test 9:00 AM
  // Houston time, and the sentence written from the same instant in the same timezone.
  const SCHED = { orientation: "2026-11-27T14:00:00Z", road_test: "2026-11-28T15:00:00Z" };
  edit("GET /api/v1/hr/hiring/events", (v) => {
    for (const e of v.body?.items ?? []) {
      if (SCHED[e.step_key]) e.scheduled_at = SCHED[e.step_key];
      const d = new Date(e.scheduled_at);
      const tz = e.timezone ?? "America/Chicago";
      const day = d.toLocaleDateString("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric", year: "numeric" });
      const time = d.toLocaleTimeString("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: true });
      e.sub_line = `${day}, ${time}${e.location ? ` · ${e.location}` : ""}`;
    }
  });

  // ---- Accounts receivable, For Review: the dev company's QA seed (50 copies of one load —
  // "QA-AP8-…", one driver, TQL, $2,450, Dallas → Houston). Load numbers, brokers, drivers
  // (the fixture's own masked drivers), lanes and amounts varied; invoice numbers kept.
  const BROKERS = ["CH Robinson", "TQL", "CW Carriers USA Inc", "Coyote Logistics", "Echo Global Logistics", "Arrive Logistics", "Landstar", "J.B. Hunt Transport", "Uber Freight"]
    .map((name, i) => ({ uuid: `b40c0000-7e1a-4c3b-9d2e-${String(i + 1).padStart(12, "0")}`, name }));
  const PL = (name, line1, city, state, zip) => ({ name, address_line1: line1, city, state, postal_code: zip, address: `${line1}, ${city}, ${state} ${zip}` });
  const LANES = [
    [PL("Walmart DC 6094", "1801 Industrial Blvd", "Dallas", "TX", "75207"), PL("Home Depot RDC", "500 Port Rd", "Houston", "TX", "77029")],
    [PL("Tyson Foods", "2200 W Don Tyson Pkwy", "Springdale", "AR", "72762"), PL("Kroger DC", "4111 Executive Pkwy", "Westerville", "OH", "43081")],
    [PL("Georgia-Pacific", "1600 Peachtree St", "Atlanta", "GA", "30309"), PL("Target DC", "7000 Target Pkwy N", "Chicago", "IL", "60629")],
    [PL("Lakeside Distribution", "1215 W Crosby Rd", "Carrollton", "TX", "75006"), PL("Midwest Cold Storage", "2601 W College Ave", "Normal", "IL", "61761")],
    [PL("Sysco Memphis", "4359 BF Goodrich Blvd", "Memphis", "TN", "38118"), PL("Publix DC", "2600 Old Winter Haven Rd", "Lakeland", "FL", "33801")],
    [PL("Owens Corning", "1 Owens Corning Pkwy", "Toledo", "OH", "43659"), PL("Lowe's RDC", "1605 Curtis Bridge Rd", "Wilkesboro", "NC", "28697")],
    [PL("Cargill Meat", "1000 E Hwy 50", "Dodge City", "KS", "67801"), PL("H-E-B Warehouse", "4710 N Pan Am Expy", "San Antonio", "TX", "78218")],
    [PL("PepsiCo Plant", "3501 NE 1st St", "Oklahoma City", "OK", "73117"), PL("Costco Depot", "3800 N Kings Hwy", "Denver", "CO", "80216")],
    [PL("Dole Packaged Foods", "2400 S Fresno St", "Phoenix", "AZ", "85040"), PL("Amazon SAT2", "6000 Enterprise Ave", "Albuquerque", "NM", "87106")],
    [PL("International Paper", "6400 Poplar Ave", "Memphis", "TN", "38197"), PL("Walmart DC 6018", "3101 Industrial Dr", "Shelbyville", "TN", "37160")],
    [PL("Smithfield Foods", "200 Commerce St", "Smithfield", "VA", "23430"), PL("Food Lion DC", "2110 Executive Dr", "Salisbury", "NC", "28147")],
    [PL("Whirlpool DC", "8001 Caroline Ave", "Tulsa", "OK", "74115"), PL("Best Buy DC", "1150 S Lone Elm Rd", "Olathe", "KS", "66061")],
  ];
  const RATES = [2450, 3180, 1875, 4200, 2725, 1650, 3540, 2290, 5125, 1980, 2860, 3375, 2100, 4650, 1725, 2975, 3820];
  const NOV = (d) => `2026-11-${String(d).padStart(2, "0")}`;
  const arDrivers = (() => {
    const f = idx["GET /api/v1/drivers"] && path.join(MOCK, idx["GET /api/v1/drivers"]);
    const items = f ? JSON.parse(fs.readFileSync(f, "utf8"))[0].body.items : [];
    const seen = new Set();
    return items.map((d) => ({ uuid: d.uuid, name: (d.full_name ?? "").trim() })).filter((d) => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(d.name) && !seen.has(d.name) && seen.add(d.name));
  })();
  edit("GET /api/v1/accounting/ar/batches/available-loads", (v) => {
    (v.body?.items ?? []).forEach((r, i) => {
      const rate = RATES[(i * 7) % RATES.length];
      const [from, to] = LANES[(i * 5) % LANES.length];
      const pu = 25 - Math.floor(i / 6), dl = pu + 1 + (i % 3 === 0 ? 1 : 0);
      const drv = arDrivers[(i * 3) % Math.max(arDrivers.length, 1)];
      r.load = { ...r.load, load_number: String(4561 - i * 4 - (i % 3)) };
      r.load_broker = BROKERS[(i * 4 + (i >> 2)) % BROKERS.length];
      if (drv) r.drivers = [{ ...(r.drivers?.[0] ?? {}), uuid: drv.uuid, name: drv.name }];
      Object.assign(r, { line_amount: rate.toFixed(1), invoice_amount: money(rate), billed_total: money(rate), short_paid: money(rate) });
      if (r.first_waypoint) Object.assign(r.first_waypoint, from, { scheduled_start_date: NOV(pu), scheduled_end_date: NOV(pu) });
      if (r.last_waypoint) Object.assign(r.last_waypoint, to, { scheduled_start_date: NOV(dl), scheduled_end_date: NOV(dl) });
    });
  });

  // ---- Settlement PR-000052 (Ivan Powell, Aug 3–9): the dev seed's nine copies of one
  // 4,274-mile Utah → New Jersey trip (38,907 mi in a week). A regional week instead: nine
  // trips, 2,741 mi, paid at his contract's 34 % of the load's gross; the same two balance
  // deductions ($450). Every total — statement, run, run list — follows from the rows.
  const PCT = 34;
  const TRIPS = [
    // origin, destination, pickup day, delivery day, loaded, empty, gross
    [["Dallas", "TX"], ["Houston", "TX"], 3, 3, 239, 14, 725],
    [["Houston", "TX"], ["New Orleans", "LA"], 3, 4, 348, 9, 975],
    [["New Orleans", "LA"], ["Birmingham", "AL"], 4, 4, 343, 22, 950],
    [["Birmingham", "AL"], ["Memphis", "TN"], 5, 5, 241, 11, 700],
    [["Memphis", "TN"], ["Nashville", "TN"], 5, 6, 212, 16, 650],
    [["Nashville", "TN"], ["Little Rock", "AR"], 6, 6, 355, 24, 1000],
    [["Little Rock", "AR"], ["Tulsa", "OK"], 7, 7, 275, 26, 800],
    [["Tulsa", "OK"], ["Oklahoma City", "OK"], 7, 8, 106, 12, 400],
    [["Oklahoma City", "OK"], ["San Antonio", "TX"], 8, 9, 467, 21, 1250],
  ];
  const AUG = (d) => `2026-08-${String(d).padStart(2, "0")}`;
  const STATEMENT = "3863b612-6a78-4f2f-8885-1dcb1f6d30b6", RUN = "7ba17416-3c32-4d74-b515-ea543932bd81";
  const rows = TRIPS.map(([o, d, pu, dl, L, E, g]) => ({ o, d, pu, dl, L, E, g, pay: Math.round(g * PCT) / 100 }));
  const T = {
    trips: rows.length, miles: rows.reduce((n, r) => n + r.L + r.E, 0), load: rows.reduce((n, r) => n + r.g, 0), pay: rows.reduce((n, r) => n + r.pay, 0), ded: 450,
  };
  T.net = T.pay - T.ded;
  edit(`GET /api/v1/accounting/ap/driver-payroll-lines/${STATEMENT}/load-lines`, (v) => {
    const items = v.body?.items ?? [];
    // newest first, as recorded (LD-260012 … LD-260004)
    items.forEach((it, i) => {
      const r = rows[rows.length - 1 - i];
      if (!r) return;
      Object.assign(it.origin ?? {}, { city: r.o[0], state: r.o[1], scheduled_date: AUG(r.pu) });
      Object.assign(it.destination ?? {}, { city: r.d[0], state: r.d[1], scheduled_date: AUG(r.dl) });
      Object.assign(it, {
        gross_rate: money(r.g), loaded_miles: money(r.L), empty_miles: money(r.E), total_miles: money(r.L + r.E), driver_pay: money(r.pay),
        rate_type: "percentage", rate_value: PCT.toFixed(4), cpm_rates: null, effective_rate_per_mile: (r.pay / (r.L + r.E)).toFixed(4),
      });
    });
  });
  const line = { total_trips: T.trips, total_miles: money(T.miles), load_pay: money(T.load), total_trip_gross: money(T.pay), accessories: "0.00", other_pays: "0.00", total_gross: money(T.pay), total_deductions: money(T.ded), total_net: money(T.net) };
  const totals = { trips_count: T.trips, total_miles: money(T.miles), load_pay: money(T.load), total_trip_gross: money(T.pay), accessories: "0.00", other_pays: "0.00", gross: money(T.pay), total_deductions: money(T.ded), net: money(T.net) };
  edit(`GET /api/v1/accounting/ap/driver-payroll-lines/${STATEMENT}`, (v) => Object.assign(v.body, line));
  edit(`GET /api/v1/accounting/ap/driver-payroll-lines/${STATEMENT}/totals`, (v) => {
    // year to date: the recorded figures before this statement, plus this one
    const YTD_BEFORE = { gross: 11551.91, net: 9261.91 };
    Object.assign(v.body, totals, { rpm: (T.pay / T.miles).toFixed(2), ytd_gross: money(YTD_BEFORE.gross + T.pay), ytd_net: money(YTD_BEFORE.net + T.net) });
  });
  edit(`GET /api/v1/accounting/ap/payroll-runs/${RUN}/totals`, (v) => Object.assign(v.body, totals));
  edit("GET /api/v1/accounting/ap/driver-payroll-lines", (v) => (v.body?.items ?? []).forEach((it) => { if (it.uuid === STATEMENT) Object.assign(it, line); }));
  const run = { total_gross: money(T.pay), total_deductions: money(T.ded), total_net: money(T.net) };
  edit("GET /api/v1/accounting/ap/payroll-runs", (v) => (v.body?.items ?? []).forEach((it) => { if (it.uuid === RUN) Object.assign(it, run, { total_pay: money(T.pay), total_accessories: "0.00" }); }));
  edit(`GET /api/v1/accounting/ap/payroll-runs/${RUN}`, (v) => Object.assign(v.body, run));

  console.log(`qa: Trevor Morales ${progress?.done} of ${progress?.total}; schedule in CST; AR list varied; PR-000052 ${T.trips} trips, ${T.miles} mi, gross $${money(T.pay)}, net $${money(T.net)}`);
}

// Fleet slide, PTI beat: the inspection the driver just sent (the Figma PTI page, PTI-019098,
// Jasmine Hamilton, GL4761) on top of the PTI list — captured as page-pti-new.png. The list
// without it (page-pti.png) is the "before" state.
{
  const f = idx["GET /api/v1/fleet/pti-occurrences"];
  if (f) {
    const file = path.join(MOCK, f);
    const vs = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const v of vs) {
      const list = v.body?.occurrences;
      if (!list?.length || /driver_uuid|truck_uuid|filters=/.test(v.search ?? "") || list[0].reference_number === "PTI-019098") continue;
      list.unshift({
        ...list[0], uuid: "5f1d2c0e-7a41-4c8b-9e2a-0d6b3c9a1098", reference_number: "PTI-019098", due_date: "2026-11-09", status: "submitted",
        driver: { uuid: "7a3e9c51-2f0b-4d8e-b1c4-5e6f7a8b9c0d", full_name: "Jasmine Hamilton" },
        vehicles: [{ uuid: "12370b76-e4cc-415a-8dd9-9b7b1e58862b", number: "GL4761", type: "truck" }, { uuid: "4b0e2a77-9c1d-4f3a-8e5b-6d7c8e9f0a1b", number: "T8455", type: "trailer" }],
        total_steps: 11, completed_steps: 11, last_activity_at: "2026-11-09T06:12:00", reminder_sent_at: null, created_at: "2026-11-09T05:40:00Z",
        ai_review_status: "completed", ai_flagged: true,
      });
      v.body.total = (v.body.total ?? list.length - 1) + 1;
    }
    fs.writeFileSync(file, JSON.stringify(vs));
    // the same list without it, swapped in for capture-pages' `pti` (the "before" state) only
    const before = vs.map((v) => {
      const list = v.body?.occurrences;
      if (!list?.length || list[0].reference_number !== "PTI-019098") return v;
      return { ...v, body: { ...v.body, occurrences: list.slice(1), total: (v.body.total ?? list.length) - 1 } };
    });
    fs.writeFileSync(path.join(MOCK, "pti-occurrences-before.json"), JSON.stringify(before));
    console.log("fleet: PTI-019098 on top of the PTI list (pti-occurrences-before.json without it)");
  }
}

// Violations (slide 10, beat 2): FMCSA-only inspections the dev data never matched to a unit
// read "Unknown truck / Unknown trailer". Each gets an invented fleet number in the fleet's own
// style (GL#### trucks, T#### trailers), fixed by a hash of where it sits, never one already in
// the fleet. The warning banner's trailer is T3202 (the top unit of the year).
{
  const files = ["GET /api/v1/safety/violations", "GET /api/v1/safety/violations/summary", "GET /api/v1/safety/violations/insights"].map((k) => idx[k]).filter(Boolean);
  const all = files.map((f) => [f, JSON.parse(fs.readFileSync(path.join(MOCK, f), "utf8"))]);
  const taken = new Set(all.flatMap(([, d]) => JSON.stringify(d).match(/\b(?:GL\d{4}|T\d{4}|W\d{5})\b/g) ?? []));
  const h = (s) => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
  const given = new Map();
  const number = (kind, key) => {
    const k = `${kind}|${key}`;
    if (given.has(k)) return given.get(k);
    let n = h(k), num;
    do { num = kind === "truck" ? `GL${1000 + (n % 9000)}` : `T${1000 + (n % 9000)}`; n += 7919; } while (taken.has(num));
    taken.add(num); given.set(k, num);
    return num;
  };
  const label = (kind, num) => `${kind === "truck" ? "Truck" : "Trailer"} ${num}`;
  const unknown = /^Unknown (truck|trailer)$/;
  let n = 0;
  for (const [f, vs] of all) {
    for (const v of vs) {
      const b = v.body;
      // the list's rows: one unit per inspection and kind
      for (const g of b.items ?? []) for (const it of g.items ?? []) {
        const m = unknown.exec(it.unit_label ?? "");
        if (!m) continue;
        const num = number(m[1], it.inspection?.uuid ?? it.uuid);
        it.unit = { ...it.unit, kind: m[1], number: num }; it.unit_label = label(m[1], num); n++;
      }
      (b.top_units ?? []).forEach((u, i) => {
        const m = unknown.exec(u.label ?? "");
        if (!m) return;
        const num = number(m[1], `top${i}|${u.points}|${u.count}`);
        u.unit = { ...u.unit, kind: m[1], number: num }; u.label = label(m[1], num); n++;
      });
      for (const c of b.cards ?? []) {
        const p = c.payload ?? {};
        for (const it of p.items ?? []) {
          // the sentence reads "<unit>’s <component>": the issue's title would be capitalised mid-sentence
          if (c.kind === "dvir_repeat" && !it.component_label && /^Defect found on pre-trip \(([^)]+)\)$/.test(it.title ?? "")) it.component_label = `pre-trip defect (${RegExp.$1})`;
          if (!unknown.test(it.unit_label ?? "")) continue;
          it.unit = { kind: "trailer", uuid: "4ec5e486-c832-4fd2-b920-2bc6d58cb0d0", number: "T3202" }; it.unit_label = "Trailer T3202"; n++;
        }
        const fixList = (list, key) => list.map((s, i) => { const m = unknown.exec(s); if (!m) return s; n++; return label(m[1], number(m[1], `${key}|${i}`)); }).sort();
        for (const code of p.codes ?? []) if (code.units) code.units = fixList(code.units, `${c.kind}|${code.code}`);
        if (Array.isArray(p.units) && p.units.every((s) => typeof s === "string")) p.units = fixList(p.units, `${c.kind}|${p.code}`);
      }
    }
    fs.writeFileSync(path.join(MOCK, f), JSON.stringify(vs));
  }
  console.log(`violations: ${n} unknown units given fleet numbers`);
}

// BEGIN hiring-phone
// Hiring slide, "Consents and the application" beat: Marcus Reed signs his consents and his DOT
// application on the phone while his candidate page (Pipeline tab) updates. Nothing here was
// recorded — candidate links need real tokens. Mock DATA in the API's own shapes:
//   - the public consent packet: the backend's default documents and texts
//     (backend app/hr/hiring/services/consents_texts.py, placeholders filled for Acme Logistics,
//     one employer release) → scripts/data/hiring-consents.json;
//   - the driver application: the backend's 16-page form definition, Marcus's answers cleaned by
//     its own clean_page, and its page states / completeness (applications_form.py)
//     → scripts/data/hiring-application.json;
//   - the candidate page: the recorded case (142c67da) re-dressed as Marcus, a new applicant, in
//     three states (consents waiting · consents signed · application signed), with the backend's
//     blocker titles and details (services/blockers.py). capture-pages.mjs swaps them per capture.
// The link token "demo-marcus-reed" is a fixture name only.
{
  const DATA = path.resolve(path.dirname(new URL(import.meta.url).pathname), "data");
  const TOKEN = "demo-marcus-reed";
  const put = (file, body, key) => {
    fs.writeFileSync(path.join(MOCK, file), JSON.stringify([{ search: "", status: 200, body }]));
    if (key && idx[key] !== file) { idx[key] = file; fs.writeFileSync(path.join(MOCK, "index.json"), JSON.stringify(idx, null, 1)); }
  };
  // ---- consents
  const C = JSON.parse(fs.readFileSync(path.join(DATA, "hiring-consents.json"), "utf8"));
  const packet = (accepted) => {
    const documents = C.documents.map((d, i) => ({ ...d, read: true, accepted: i < accepted, extra: null }));
    const req = documents.filter((d) => d.required);
    return {
      carrier: { name: "Acme Logistics", logo_url: null, phone: "(214) 555-0100", email: "hiring@acme.test", address: "2200 Commerce St, Dallas, TX 75201" },
      person: { name: "Marcus Reed", initials: "MR", email: "m.reed@acme.test" },
      status: accepted ? "partially_accepted" : "opened", expires_at: "2026-12-10T14:10:00Z",
      progress: { accepted: req.filter((d) => d.accepted).length, required: req.length }, documents,
      signed_at: null, signature_intent_text: C.signature_intent_text, can_sign: accepted >= documents.length,
    };
  };
  const CK = `/api/v1/public/hiring/consents/${TOKEN}`;
  put("hiring-consents.json", packet(0), `GET ${CK}`);
  put("hiring-consents-1.json", packet(1));
  put("hiring-consents-all.json", packet(C.documents.length));
  put("hiring-consents-sign.json", { signed_at: "2026-11-26T14:31:05Z", documents: C.documents.length, message: `${C.documents.length} documents signed and sent to Acme Logistics. You can close this page. We will contact you about next steps.` }, `POST ${CK}/sign`);
  // ---- the application
  const A = JSON.parse(fs.readFileSync(path.join(DATA, "hiring-application.json"), "utf8"));
  const AK = `/api/v1/public/hiring/applications/${TOKEN}`;
  const fresh = A.pages_full.map((p) => ({ ...p, visited: false, missing_count: 0, complete: false }));
  put("hiring-application-start.json", {
    carrier_name: "Acme Logistics", signed_in_as: null, existing_unsigned: false, share_authorized: false,
    share_text: A.share_text, share_text_version: A.share_text_version, signed: false, signed_at: null,
    completeness: { percent: 0, pages_left: 16, pages_complete: 0, page_count: 16 }, pages: fresh,
  }, `GET ${AK}`);
  // the same start page once the share box is ticked (the capture's jump to Review and sign)
  const startRead = JSON.parse(fs.readFileSync(path.join(MOCK, "hiring-application-start.json"), "utf8"))[0].body;
  put("hiring-application-start-shared.json", { ...startRead, share_authorized: true, existing_unsigned: true, completeness: A.completeness_full, pages: A.pages_full });
  put("hiring-application-form.json", A.definition, `GET ${AK}/form`);
  const draft = (page) => ({ uuid: "5e5a0101-0c1d-4e2a-8b7f-000000000001", version: 1, values: A.answers, restricted_answered: A.restricted_answered, visited: A.pages_full.map((p) => p.number).filter((n) => n < page), current_page: page, completeness: A.completeness_full, pages: A.pages_full });
  put("hiring-application-draft.json", draft(1), `GET ${AK}/draft`);
  put("hiring-application-draft-16.json", draft(16));
  put("hiring-application-saved.json", { saved: true, page: 16, errors: {}, values: A.answers, completeness: A.completeness_full, pages: A.pages_full }, `PATCH ${AK}/draft`);
  put("hiring-application-review.json", { missing_count: 0, missing: [], problems: [], invalid: [], warnings: [], can_sign: true, certification_version: A.certification_version, certification_text: A.certification_text, authorization_text: A.authorization_text, signature_text: A.signature_text }, `GET ${AK}/review`);
  put("hiring-application-signed.json", { signed: true, submission_uuid: "5e5a0101-0c1d-4e2a-8b7f-000000000002", version: 1, signed_at: "2026-11-26T14:52:40Z", message: "Application signed and sent to Acme Logistics", next: "A recruiter will contact you about next steps." }, `POST ${AK}/sign`);
  // ---- the candidate page (Pipeline tab), same case uuid, swapped in per capture
  const CASE = "/api/v1/hr/hiring-cases/142c67da-fa19-43f8-b150-b3c9cd35ce36";
  const caseFile = idx[`GET ${CASE}`];
  if (!caseFile) console.log("hiring phone: candidate case not recorded");
  else {
    const rec = JSON.parse(fs.readFileSync(path.join(MOCK, caseFile), "utf8"))[0].body;
    const blank = (s) => ({ ...s, status: "not_started", previous_status: null, started_at: null, completed_at: null, completed_by: null, completed_manually: false, children: (s.children ?? []).map(blank) });
    const DONE = { consents: "2026-11-26T14:31:05Z", application: "2026-11-26T14:52:40Z" };
    const SENT = "2026-11-26T14:10:12Z";
    const step = (s, n) => {
      const k = ["consents", "application"].indexOf(s.step_key);
      if (k < 0) return blank(s);
      if (k < n) return { ...blank(s), status: "done", started_at: SENT, completed_at: DONE[s.step_key] };
      return { ...blank(s), status: "waiting", started_at: SENT };
    };
    // the backend's blocker definitions (services/blockers.py): code, owner, title, detail, sla, link
    const B = (code, owner, title, detail, sla, link, since = null) => ({ code, owner, title, detail, link_target: link, since, sla_hours: sla, overdue: false, days_waiting: 0, ref: null });
    // in the backend's order: the longest waiting first (the two sent links), then the rest
    const blockers = (n) => [
      ...(n < 1 ? [B("consents_unsigned", "driver", "Consents have not been signed", "Waiting for the driver to sign.", 72, "step:consents", SENT)] : []),
      ...(n < 2 ? [B("application_unsigned", "driver", "Application has not been signed", "Waiting for the driver to finish and sign.", 72, "step:application", SENT)] : []),
      ...(n < 2 ? [
        B("ssn_missing", "you", "SSN is missing from the application", "Ask the driver to finish the application", 24, "application"),
        B("dob_missing", "you", "Date of birth is missing", "Required for the PSP report", 24, "application"),
      ] : []),
      B("cdl_missing", "driver", "No CDL on file", "Waiting for the driver to upload the front and back", 72, "step:cdl_verification"),
    ];
    const marcus = (n) => ({
      ...rec, case_number: 112, name: "Marcus Reed", entered_name_raw: "Marcus Reed", email: "m.reed@acme.test", phone: "(214) 555-0142",
      stage: "applicant", position_type: "company_driver", applied_at: "2026-11-26T13:58:00Z", start_date: null,
      progress: { done: n, total: rec.steps.length }, steps: rec.steps.map((s) => step(s, n)), blockers: blockers(n),
      duplicates: [], home_zip: "75204", cdl_class: "A", years_driving: "5_plus", contacted_at: "2026-11-26T14:02:00Z",
      ai_call: rec.ai_call && { ...rec.ai_call, purpose: "new_lead", purpose_label: "New lead", duration_seconds: 184, reached_at: "2026-11-26T14:02:00Z", summary: "Spoke with Marcus. Class A CDL, 6 years, wants company driver. Consents and the application sent to his phone." },
      tabs: { ...rec.tabs, documents: 0 },
    });
    [0, 1, 2].forEach((n) => put(`hiring-marcus-case-${n}.json`, marcus(n)));
    const candFile = idx["GET /api/v1/hr/candidates/142c67da-fa19-43f8-b150-b3c9cd35ce36"];
    if (candFile) {
      const c = JSON.parse(fs.readFileSync(path.join(MOCK, candFile), "utf8"))[0].body;
      put("hiring-marcus-candidate.json", { ...c, first_name: "Marcus", last_name: "Reed", full_name: "Marcus Reed", email: "m.reed@acme.test", phone: "(214) 555-0142", state: "Texas", location_city: "Dallas", experience_years: "6.0", comments: "CDL A (TX); endorsements N, T; Dry van, reefer", stage: "applicant", stage_entered_at: "2026-11-26T13:58:00Z", created_at: "2026-11-26T13:58:00Z", updated_at: "2026-11-26T14:10:12Z" });
    }
    const docFile = idx[`GET ${CASE}/documents`];
    if (docFile) {
      const d = JSON.parse(fs.readFileSync(path.join(MOCK, docFile), "utf8"))[0].body;
      const tiles = d.tiles.map((t) => ({ ...t, status: "missing", sub: "Not uploaded", document: null, history_count: 0 }));
      put("hiring-marcus-documents.json", { ...d, tiles, on_file: 0, missing: tiles.length, summary: `0 of ${tiles.length} on file · ${tiles.length} missing` });
    }
  }
  console.log(`hiring phone: consents (${C.documents.length} documents), application (16 pages), candidate case in 3 states`);
}
// END hiring-phone

// ---------- realtime tokens: the recorded ones are real (short-lived) dev JWTs — never ship them ----------
{
  for (const f of fs.readdirSync(MOCK).filter((x) => /^GET_realtime_.*token.*\.json$/.test(x))) {
    const vs = JSON.parse(fs.readFileSync(path.join(MOCK, f), "utf8"));
    for (const v of vs) if (v.body && typeof v.body.token === "string") v.body.token = "deck-mock-token";
    fs.writeFileSync(path.join(MOCK, f), JSON.stringify(vs));
  }
}

// Accounting slide, Riley beat ("Invoice the batch"): Riley batches the CH Robinson invoices
// waiting in For Review — the five recorded ones (loads 4561, 4501, 4491, 4424, 4417; INV-009811
// among them, $13,275.00) — as BTC-000111, the next number after the recorded BTC-000110. The
// cursor then sends it to posting through the factor's integration. Variant files only, rebuilt
// from the recorded files on every run; capture-pages.mjs swaps them in for the `ar-batch-*`
// captures (the base fixtures, and page-ar.png's cards, stay as recorded):
//   ar-batches-before.json                         the batch list before it (no BTC-000111)
//   ar-batches-new.json / ar-batches-posted.json   the batch list with BTC-000111 pending / posted
// All three leave out the dev data's failed sends ("Delivery Failed": BTC-000041, BTC-000018), by request.
//   ar-batch-invoices.json / -posted.json          its invoice lines (GET /ar/invoices, batch.uuid)
//   ar-available-after-batch.json                  completed loads without the five
//   ar-invoices-query-config.json                  the invoice filter config (the available-loads one)
{
  const bf = idx["GET /api/v1/accounting/ar/batches"];
  const lf = idx["GET /api/v1/accounting/ar/batches/available-loads"];
  const qf = idx["GET /api/v1/accounting/ar/batches/available-loads/query-config"];
  if (!bf || !lf) console.log("ar batch: not recorded");
  else {
    const UUID = "b7c0f111-5a3e-4d2b-9c1a-000000000111";
    const LOADS = ["4561", "4501", "4491", "4424", "4417"];
    const read = (f) => JSON.parse(fs.readFileSync(path.join(MOCK, f), "utf8"));
    const write = (f, v) => fs.writeFileSync(path.join(MOCK, f), JSON.stringify(v));
    const avail = read(lf);
    const rows = avail[0].body.items.filter((r) => LOADS.includes(r.load?.load_number) && r.load_broker?.name === "CH Robinson");
    rows.sort((a, b) => LOADS.indexOf(a.load.load_number) - LOADS.indexOf(b.load.load_number));
    const total = rows.reduce((n, r) => n + Number(r.invoice_amount), 0).toFixed(2);
    const batches = read(bf);
    const tpl = batches.flatMap((v) => v.body.items).find((b) => b.reference_number === "BTC-000110");
    const batch = (status) => ({
      ...tpl, uuid: UUID, reference_number: "BTC-000111", status, total_amount: total, load_count: rows.length,
      due_date: "2026-12-17", posted_at: status === "posted" ? "2026-11-27T15:36:20.000000" : null, paid_at: null,
      created_at: "2026-11-27T15:34:10.000000", updated_at: status === "posted" ? "2026-11-27T15:36:20.000000" : "2026-11-27T15:34:10.000000",
      company_factor: { ...tpl.company_factor, is_connected: true }, notes: [],
      accounting_sync_summary: { synced: 0, failed: 0, total: rows.length },
    });
    const kept = (items) => items.filter((b) => b.uuid !== UUID && b.status !== "delivery_failed");
    const listWith = (status) => batches.map((v) => ({ ...v, body: { ...v.body, items: [...(status ? [batch(status)] : []), ...kept(v.body.items)] } }));
    write("ar-batches-before.json", listWith(null));
    write("ar-batches-new.json", listWith("pending"));
    write("ar-batches-posted.json", listWith("posted"));
    const lines = (st) => rows.map((r) => ({ ...r, batch: { uuid: UUID, reference_number: "BTC-000111" }, load_invoice_status: st, attached_at: "2026-11-27T15:34:10.000000" }));
    const page = (items) => [{ search: `?page=1&limit=100&sort=created_at:desc&filters=${encodeURIComponent(JSON.stringify({ "batch.uuid": { $eq: UUID } }))}`, status: 200, body: { items, meta: { total: items.length, page: 1, limit: 100, total_pages: 1, has_next: false, has_prev: false } } }];
    write("ar-batch-invoices.json", page(lines("pending")));
    write("ar-batch-invoices-posted.json", page(lines("invoiced")));
    write("ar-available-after-batch.json", avail.map((v) => {
      const items = v.body.items.filter((r) => !rows.some((x) => x.uuid === r.uuid));
      return { ...v, body: { ...v.body, items, meta: v.body.meta && { ...v.body.meta, total: v.body.meta.total - (v.body.items.length - items.length) } } };
    }));
    if (qf) write("ar-invoices-query-config.json", read(qf));
    console.log(`ar batch: BTC-000111 — ${rows.length} CH Robinson invoices, $${total} (pending / posted variants)`);
  }
}
