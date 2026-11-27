#!/usr/bin/env node
/**
 * The live board the user pasted (prod-like, 2026-11-26), rebuilt in the API's
 * shape as a recording: .recorder/raw/zz-live-board-user.json. mask-fixtures.mjs
 * then masks it like any recording (people, the carrier, phones, emails) and,
 * being read last, it replaces the dev board.
 *   node scripts/live-board-user.mjs && node scripts/mask-fixtures.mjs .recorder/raw && node scripts/fixups.mjs
 * Email snippets keep the message, not the sender's signature.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const id = (s) => { const h = crypto.createHash("sha1").update(s).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };
const COMPANY = { uuid: "d85be955-1851-4c71-87ad-bccc9a84a8da", name: "Zeegot Logistics" };
const NOW = "2026-11-26T08:15:00";

// [driver, phone, status, contract, truck, location, lat, lng, kph, motion, motionMin, trailer, dispatcher, display, extra?]
// extra: { load: [number, broker, pickup, dropoff, currentType, eta, milesLeft, onTime, schedStart, schedEnd, timeStart, timeEnd], email?: [subject, snippet], co?: [name, phone], tag?: true, meta?: string, reserved?: string, position?: string }
const ROWS = [
  ["JASON LAMOND Jr WILLIAMS", "419-349-5403", "ready", "company_cpm", "GL4733", "7501 Harlem Avenue, Bridgeview, IL, 60455", 41.754042, -87.799133, 0, "stopped", 5, "T8455", "Dillion Nouris", "READY"],
  ["SARANGO RODOLFO", "973-336-7056", "ready", "company_cpm", "GL1880", "19801 Pioneer Avenue, Torrance, CA, 90503", 33.852637, -118.346962, 0, "stopped", 9, "T0915", "Chris Parker", "READY"],
  ["SHIRAZ SAFI", "210-478-9410", "ready", "company_cpm", "GL1889", "7028 West Sherman Street, Phoenix, AZ, 85043", 33.441176, -112.210511, 0, "stopped", 7, "T0910", "Donny T.", "READY"],
  ["MARCUS NEWTON", "323 204 5410", "ready", "company_cpm", "GL4736", "Madera County, CA", 36.853182, -119.951857, 0, "stopped", 7, "T0940", "Alex Adams", "READY"],
  ["NUR AMIR", "206-946-2648", "ready", "lease_operator", "GL9877", "Sak Drive, Crest Hill, IL, 60403", 41.561587, -88.114008, 0, "stopped", 9, "T8441", "Dave Blade", "READY"],
  ["Cordnell Q Hutchins", "+15015233681", "ready", "company_percentage", "GL0688", "87 East South Avenue, Humnoke, AR, 72072", 34.540998, -91.756867, 0, "stopped", 12, "5624753", "Alex Adams", "READY"],
  ["CEMAL GUNDEM KUZU", "530-551-2984", "ready", "lease_operator", "GL5270", "Sheila Street, Commerce, CA, 90040", 33.995714, -118.154854, 0, "stopped", 9, "T0924", "Alex Adams", "READY"],
  ["AZIMJON GAYRATOV", "917-292-4138", "covered", "lease_operator", "GL2564", "I 90, Liberty Lake, WA, 99025", 47.686274, -117.073916, 94, "moving", 6, "T7105", "Steve Marshall", "ENROUTE",
    { co: ["Zulfiya Khadjieva", "+19175002227"], load: ["4438", "Pam logistics", "Lacey, WA", "Indianapolis, IN", "dropoff", "2026-11-27T12:49:55", 1927.68, false, "2026-11-27", "2026-11-27", "09:00:00", "09:00:00"] }],
  ["OMAR ALKOFAHI", "225-907-4743", "rest", "owner_operator", "(OO)05", null, null, null, null, null, null, "5624158", "Steve Marshall", "REST"],
  ["DREW SCHNEIDER", "512-629-7447", "ready", "company_percentage", "GL0035", "24130 South Frontage Road West, Channahon, IL, 60410", 41.455692, -88.199517, 0, "stopped", 9, "T0949", "Casper White", "READY"],
  ["TERRY RUNSHINE", "419-779-5220", "covered", "company_percentage", "GL4729", "750 Stock Trail, Willard, UT, 84340", 41.424575, -112.052367, 0, "stopped", 6, "T7115", "Alex Adams", "ENROUTE",
    { load: ["4850263-1", "Armstrong", "BLACKFOOT, ID", "CITY OF INDUSTRY, CA", "dropoff", "2026-11-26T12:50:52", 723.11, true, "2026-11-27", "2026-11-27", "05:00:00", "05:00:00"] }],
  ["TULLOCH OSHANE", "863-277-1466", "ready", "company_percentage", "GL9881", "169 Clarion Road, Altavista, VA, 24517", 37.141911, -79.268291, 0, "stopped", 10, "T0911", "Dustin Ryan", "READY"],
  ["MERT ALP", "908-427-9066", "ready", "company_percentage", "GL3877", "1493 East Monte Cristo Road, Edinburg, TX, 78542", 26.335993, -98.142299, 0, "stopped", 8, "T0906", "Tommy Smith", "READY"],
  ["LOUIS JEUNE BERTHOLAND", "561-414-1374", "ready", "company_cpm", "GL7002", "965 Firestone Parkway, Nashville, TN, 37086", 36.015515, -86.61751, 0, "stopped", 6, "T0933", "Casper White", "READY"],
  ["REZA TAJIK", "916-620-1880", "covered", "company_cpm", "GL1986", "Westbrook Road, Shreveport, LA, 71129", 32.444754, -93.902811, 0, "stopped", 8, "T0948", "Bruce Smith", "ENROUTE",
    { meta: '["taking 4 hours rest"]', load: ["U6895042", "US Logistics", "MESQUITE, TX", "SHELBY, NC", "dropoff", "2026-11-26T18:38:10", 817.49, true, "2026-11-28", "2026-12-28", "09:00:00", "09:00:00"] }],
  ["Seyhmus Kutlay", "(973) 262 1441", "covered", "company_cpm", "GL8941", "1042 County Road 1250 South, Haubstadt, IN, 47639", 38.175537, -87.548256, 0, "stopped", 6, "T6330", "Benjamin Zeegot", "ENROUTE",
    { load: ["7000468250", "Pepsi Logistics Company, Inc.", "Evansville, IN", "FRESNO, CA", "dropoff", "2026-11-27T13:09:40", 2104.36, true, "2026-11-30", "2026-11-30", "11:00:00", "11:00:00"] }],
  ["TATANICA COOPER CRUZ", "717-372-1990", "ready", "company_percentage", "GL6018", "1051 Anthem Lane, Woodbridge, NC, 28311", 35.152417, -78.899627, 0, "stopped", 8, "T0945", "David Johns", "READY",
    { meta: '{"note":"SWAP TO ZGT AFTER","origin_delivery":"ROCHELLE, IL","appointment":"PU 10:00 AM"}' }],
  ["SHAWN MCFARLAND", "706-956-6466", "covered", "company_percentage", "GL6043", "Mission Boulevard, Jurupa Valley, CA, 91752", 34.016653, -117.526723, 0, "stopped", 9, "T0942", "Aidan Scott", "DISPATCHED",
    { load: ["3501211", "Cargo Express Freight Corp", "City of Industry, CA", "Kansas City, KS", "pickup", "2026-11-26T00:54:37", 29.85, false, "2026-11-25", "2026-11-25", "08:00:00", "17:00:00"],
      email: ["Re: KERUI  3501211 City Of Industry, CA -> Kansas City, KS ", "Great! Thanks for the update."] }],
  ["RUSLAN AZIZOV", "401-226-8293", "home", "company_cpm", "GL2550", "Jane Addams Memorial Tollway, Riley, IL, 60140:60152", 42.14761133, -88.51927724, 0, "stopped", null, "T8009", "Donny T.", "HOME", { position: "2025-06-27T20:11:14" }],
  ["Tiffany Owens", "+13217475945", "covered", "company_cpm", "GL4158", "2496 210th Avenue, Benton Township, IA, 51648", 40.690718, -95.789702, 0, "stopped", 0, "T3202", "Donny T.", "ENROUTE",
    { load: ["132890257", "integrated Connection", "KANSAS CITY, MO", "STOCKTON, CA", "dropoff", "2026-11-27T03:59:57", 1631.07, true, "2026-11-29", "2026-11-28", "00:01:00", "23:59:00"] }],
  ["DOSTON GANIEV", "484-723-9832", "covered", "lease_operator", "GL1290", "I 85, Butner, NC, 27509", 36.1111, -78.750557, 87, "moving", 9, "T7121", "Tommy Smith", "ENROUTE",
    { load: ["10004829", "Trinity Logistics, Inc.", "BELMONT, NC", "SOMERSET, NJ", "dropoff", "2026-11-26T12:12:03", 447.92, true, "2026-11-30", "2026-11-30", "07:30:00", "08:00:00"] }],
  ["SURUCU MEHMET", "657-732-9086", "covered", "company_cpm", "GL1989", "Dwight D. Eisenhower Highway, Sweetwater County, WY", 41.631635, -108.349624, 116, "moving", 1, "T7321", "Steve Marshall", "RESERVED",
    { reserved: "9AV4731", load: ["2457182", "JTS Johanson", "RICHMOND, UT", "OWATONNA, MN", "pickup", "2026-11-26T06:02:10", 243.25, false, "2026-11-25", "2026-11-25", "15:00:00", "15:00:00"] }],
  ["Tolga Tastemur", "+18329443648", "covered", "lease_operator", "GL6013", "651 Barrington Avenue, Ontario, CA, 91764", 34.068914, -117.531243, 0, "stopped", 10, "T0901", "Dave Blade", "ENROUTE",
    { load: ["9BG0063", "J.B. HUNT", "Ontario, CA", "Jamestown, ND", "dropoff", "2026-11-27T07:37:06", 1650.15, true, "2026-11-30", "2026-11-30", "07:00:00", "12:00:00"] }],
  ["CYNTHIA NEWSOME", "662-832-3358", "covered", "company_percentage", "GL6885", "4265 East Guasti Road, Ontario, CA, 91761", 34.065978, -117.563477, 0, "stopped", 15, "T8460", "David Johns", "ENROUTE",
    { tag: true, load: ["70025655", "Echo Drive", "Compton, CA", "GREENWOOD, IN", "dropoff", "2026-11-27T14:56:22", 2029.81, true, "2026-11-30", "2026-11-30", "08:00:00", "08:00:00"] }],
  ["EMAD AL-NAJDAWI", "225-539-1305", "covered", "company_percentage", "GL3891", "Sonny Bono Memorial Freeway, Riverside County, CA", 33.916253, -116.614184, 100, "moving", 4, "GWAE007", "Steve Marshall", "ENROUTE",
    { load: ["132890198", "marubeni", "FOLSOM, CA", "HOUSTON, TX", "dropoff", "2026-11-27T02:56:42", 1452.59, true, "2026-11-30", "2026-11-30", "09:00:00", "09:00:00"] }],
  ["DAMIAN SANTIAGO", "559-903-7454", "covered", "company_cpm", "GL5330", "2025 900 West, Salt Lake City, UT, 84119", 40.727575, -111.91528, 0, "stopped", 9, "T6324", "Alex Adams", "ENROUTE",
    { load: ["32583", "Mersaro Logistics INC", "LOVELL, WY", "GLENDALE, AZ", "dropoff", "2026-11-26T13:41:21", 659.13, true, "2026-11-27", "2026-11-27", "08:00:00", "16:00:00"] }],
  ["VASILEVSKIY ALEKSANDR", "917-588-1255", "covered", "company_cpm", "GL2551", "Barstow Freeway;Mojave Freeway, Apple Valley, CA", 34.642557, -117.218495, 0, "stopped", 11, "T8447", "Alex Paulson", "ENROUTE",
    { load: ["171232", "Archer Cargo", "Santa Fe Springs, CA", "Saddle Brook, NJ", "dropoff", "2026-11-28T03:01:56", 2691.11, true, "2026-11-30", "2026-11-30", "08:00:00", "08:00:00"],
      email: ["Re: Load 171232: Santa Fe Springs, CA - Saddle Brook, NJ", "Once the trailer is loaded, please send us a picture of the loaded freight along with the BOL before the trailer is sealed, so we can review and confirm that everything is good to go."] }],
  ["PATRICIA ANN JOHNSTONE", "619-806-1581", "ready", "company_percentage", "GL6038", "7401 South Choctaw Road, Oklahoma City, OK, 73020", 35.395925, -97.267249, 0, "idling", 13, "T4706", "Tommy Smith", "READY"],
  ["JOSE BAUTISTA BERTIN", "239-207-8857", "ready", "company_percentage", "GL6008", "Dwight D. Eisenhower Highway, Salina, KS", 38.875079, -97.610094, 0, "stopped", 8, "T6321", "Dustin Ryan", "READY"],
  ["JAMES HAMMOND", "706-567-0485", "covered", "company_percentage", "GL1291", "Bakers Ferry Road, Elbert County, GA", 34.083833, -82.805538, 0, "stopped", 7, "T0947", "Dave Blade", "ENROUTE",
    { load: ["69987744", "echo transportation simplified", "BROOKLYN, OH", "MOORE, SC", "dropoff", "2026-11-26T05:31:02", 102.29, true, "2026-11-28", "2026-11-28", "11:00:00", "11:00:00"] }],
  ["SEDAT YILMAZ", "571-835-3043", "covered", "company_percentage", "GL3878", "Maine Turnpike, Kennebunk, ME, 04043", 43.412063, -70.559763, 0, "idling", 8, "GWE004", "Danis Olevsky", "ENROUTE",
    { load: ["0434370", "Universal Freight Systems", "HOLLIS CENTER, ME", "Denver, PA", "dropoff", "2026-11-26T11:57:53", 432.5, true, "2026-11-27", "2026-11-27", "19:30:00", "19:30:00"] }],
  ["ESANOV AKMAL", "267-773-9779", "ready", "lease_operator", "GL9984", "820 Edwardsville Road, Troy, IL, 62294", 38.730492, -89.908266, 0, "stopped", 8, "T8440", "Tommy Smith", "READY"],
  ["Tola Jara", "+16122350230", "shop", "company_cpm", "GL8950", "1533 East 162nd Street, South Holland, IL, 60473", 41.599043, -87.580398, 0, "stopped", 5, "T0943", "Benjamin Zeegot", "SHOP", { tag: true }],
  ["REZAN KARACAN", "+16092628023", "covered", "company_percentage", "GL9876", "I 40, Knoxville, TN, 37916", 35.9608, -83.95577, 102, "moving", 5, "T6329", "David Johns", "ENROUTE",
    { load: ["9812510", "Nolan Transportation Group Inc.", "Baton Rouge, LA", "HAZLE TOWNSHIP, PA", "dropoff", "2026-11-26T14:42:56", 617.18, true, "2026-11-27", "2026-11-27", "07:30:00", "07:30:00"] }],
  ["AYDARSHO MEROVARSHO", "202-766-8188", "covered", "company_percentage", "GL3886", null, null, null, null, null, null, "T0934", "Alex Adams", "DISPATCHED",
    { load: ["S4563228", "SPOT", "Phoenix, AZ", "San Bernardino, CA", "pickup", null, null, true, "2026-11-26", "2026-11-26", "00:15:00", "00:15:00"] }],
  ["TIMA HUDSON", "954-627-4788", "covered", "company_percentage", "GL1283", "801 Southfield Drive, Plainfield, IN, 46168", 39.696901, -86.372527, 0, "stopped", 6, "5627069", "Dave Blade", "RESERVED",
    { reserved: "31490-26843", load: ["012054", "Amnex", "Joliet, IL", "Jeffersonville, OH", "dropoff", "2026-11-26T06:42:52", 165.23, true, "2026-11-27", "2026-11-27", "00:00:00", "00:00:00"] }],
  ["Triston Johnson", "+13373664455", "covered", "company_percentage", "GL1893", "I 40, Lenoir City, TN", 35.871317, -84.321298, 0, "stopped", 5, "5320296", "Dustin Ryan", "ENROUTE",
    { load: ["1962203", "MAGELLAN TRANSPORT LOGISTICS, INC.", "MOREHOUSE, MO", "MIDWAY, TN", "dropoff", "2026-11-26T04:54:35", 83.22, true, "2026-11-26", "2026-11-26", "08:15:00", "08:15:00"],
      email: ["RE: 1962203- MO to TN ", "Please send a copy of the BOL and a photo of the seal when the driver is loaded."] }],
  ["ANTHONY MONJET", "213-882-2343", "covered", "company_percentage", "GL8951", "13273 South Interstate 35, Valley View, TX, 76272", 33.43769, -97.164197, 0, "idling", 11, "T6323", "Dustin Ryan", "ENROUTE",
    { load: ["99281", "Convoy Logistics, LLC", "EL DORADO, AR", "Tehachapi, CA", "dropoff", "2026-11-27T00:07:18", 1365.23, true, "2026-11-30", null, "08:00:00", "14:00:00"],
      email: ["Re: CONVOY LOGISTICS, LLC - Rate Confirmation - SHP_99281", "Noted, thank you."] }],
];

const driver = (name, phone, status, contract, primary) => ({
  uuid: id(`driver:${name}`), user: { uuid: id(`user:${name}`), full_name: name, phone, secondary_phone: null },
  status, contract_type: contract, has_active_contract: true, is_primary: primary, meta: null,
});
const place = (a) => ({ uuid: id(`place:${a}`), short_address: a });

const rows = ROWS.map((r, i) => {
  const [name, phone, status, contract, truck, loc, lat, lng, kph, motion, mdur, trailer, disp, display, x = {}] = r;
  const drivers = [driver(name, phone, status, contract, Boolean(x.co))];
  drivers[0].meta = x.meta ?? null;
  if (x.co) drivers.push(driver(x.co[0], x.co[1], status, contract, false));
  let load = null, current = null;
  if (x.load) {
    const [num, broker, pu, dr, curType, eta, miles, onTime, sd, ed, st, et] = x.load;
    const loadUuid = id(`load:${num}`);
    const wp = [{ uuid: id(`wp:${num}:1`), order: 1, type: "pickup", place: place(pu) }, { uuid: id(`wp:${num}:2`), order: 2, type: "dropoff", place: place(dr) }];
    const target = curType === "pickup" ? wp[0] : wp[1];
    const email = x.email ? [{
      uuid: id(`email:${num}`), nylas_thread_id: id(`thread:${num}`), subject: x.email[0], custom_subject: "", snippet: x.email[1],
      workflow_status: "associated", load: { uuid: loadUuid, load_number: num },
      user_grant: { uuid: id(`grant:${num}`), grant_id: id(`g:${num}`), authenticated_email: "paul@zeegotlogistics.com", provider: "microsoft" },
      created_at: "2026-11-25T19:49:14", updated_at: "2026-11-25T19:49:14", is_associated_with_load: true, needs_attention: false, display_subject: x.email[0],
    }] : [];
    load = { uuid: loadUuid, load_number: num, status: "in_progress", broker: { uuid: id(`broker:${broker}`), name: broker }, waypoints: wp,
      is_team_load: false, is_lane_load: false, assigned_team: null, email_attributes: email };
    current = { uuid: target.uuid, type: curType, status: "enroute", place: target.place, eta, manual_eta_start: null, manual_eta_end: null,
      miles_left: miles, on_time: onTime, scheduled_start_date: sd, scheduled_end_date: ed, scheduled_start_time: st, scheduled_end_time: et };
  }
  return {
    drivers, company: COMPANY, pending_status_change: null,
    tags: x.tag ? [{ uuid: "1fa233b3-0e95-45d0-a030-2cec05388364", name: "NEW DRIVER, VERY WEAK", color: "#ef4444", description: null }] : [],
    truck: { uuid: id(`truck:${truck}`), truck_number: truck, current_location: loc, current_lat: lat, current_long: lng, speed_kph: kph,
      position_at: loc ? (x.position ?? NOW) : null, motion_state: motion, motion_duration: mdur },
    trailer: { uuid: id(`trailer:${trailer}`), trailer_number: trailer },
    managing_team: null,
    dispatcher: { uuid: id(`disp:${disp}`), user: { uuid: id(`disp:${disp}`), full_name: disp, phone: null, secondary_phone: null } },
    load, trip_uuid: load ? id(`trip:${i}`) : null,
    reserved_loads: x.reserved ? [{ uuid: id(`res:${x.reserved}`), load_number: x.reserved, on_hold: false, dispatched: false }] : [],
    current_waypoint: current, display_status: display, updated_at: "2026-11-25T23:37:00",
  };
});

const counts = {};
for (const r of rows) counts[r.display_status] = (counts[r.display_status] ?? 0) + 1;
const entries = [
  { method: "GET", path: "/api/v1/live-board/", search: "?page=1&limit=250", reqBody: null, status: 200,
    body: { drivers: rows, total: rows.length, page: 1, limit: 250, total_pages: 1, has_next: false, has_prev: false } },
  { method: "GET", path: "/api/v1/live-board/stats", search: "", reqBody: null, status: 200,
    body: { status_counts: Object.entries(counts).map(([status, count]) => ({ status, count })), total_drivers: rows.length } },
];
const out = path.join(ROOT, ".recorder/raw/zz-live-board-user.json");
fs.writeFileSync(out, JSON.stringify({ page: "user-pasted live board 2026-11-26", entries }));
console.log(`${rows.length} rows · ${JSON.stringify(counts)} → ${path.relative(ROOT, out)}`);
