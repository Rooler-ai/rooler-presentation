#!/usr/bin/env node
/**
 * The calendar (gross board) the user pasted, week of Nov 16–22 2026, kept compact
 * and rebuilt in the API's shape, shifted +7 days onto the deck's current week:
 *   - GET /api/v1/gross-boards            (the calendar page)
 *   - GET /api/v1/live-board/calendar     (the merged board: live-board rows + their week)
 * Writes .recorder/raw/zz-gross-board-user.json; mask-fixtures.mjs masks it after.
 * Run after scripts/live-board-user.mjs (it reuses that board's rows).
 *
 * Events: "L|load#|lane|rate|miles|start|end"  "E|title|desc|color|start|end"  "D|title|desc|color|rate|start|end"
 * Days are November 2026.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const id = (s) => { const h = crypto.createHash("sha1").update(s).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };
const SHIFT = 7;
const day = (d) => { const dt = new Date(Date.UTC(2026, 10, Number(d) + SHIFT)); return dt.toISOString().slice(0, 10); };
const COMPANY = { uuid: "d85be955-1851-4c71-87ad-bccc9a84a8da", name: "Zeegot Logistics" };

// [dispatcher, miles, revenue, rpm, drivers: [name, truck, trailer, contract, rating, miles, revenue, rpm, events[]]]
const D = [
  ["Alex Adams", 21383, 75900, 3.55, [
    ["TOOLE DYRON", "GL1879", "T0935", "company_percentage", null, 2177, 6000, 2.76, ["L|6533408|WA-NV|3200|1156|17|19", "L|128978|MT-WA|2000|649|16|17", "L|5516641|NV-CA|800|372|19|20", "E|Stuck at DEL||violet|21|22"]],
    ["AYDARSHO MEROVARSHO", "GL3886", "T0934", "company_percentage", 4, 3695, 13650, 3.69, ["L|20261118003|AR-MD|3800|1201|18|20", "L|LD57247|CA-MO|7150|1550|13|18", "L|845900|MD-MO|2700|944|20|23"]],
    ["TERRY RUNSHINE", "GL4729", "T7115", "company_percentage", 4, 3511, 14100, 4.02, ["L|3773841|CA-ID|6800|1154|21|23", "L|L-13712|CA-WA|5100|1205|16|18", "L|31438-60239|WA-CA|2200|1152|18|20"]],
    ["CEMAL GUNDEM KUZU", "GL5270", "T0924", "lease_operator", 5, 3671, 14400, 3.92, ["L|4844115-1|CA-MN|8000|1924|16|19", "L|24745411|KS-UT|3400|1034|20|23", "L|4844220-1|MN-KS|3000|713|19|20"]],
    ["Cordnell Q Hutchins", "GL0688", "5624753", "company_percentage", null, 4605, 16000, 3.47, ["L|132320503||8700|2259|20|23", "L|60116718171|WA-CA|2100|1132|18|20", "L|4095756|CA-WA|5200|1214|16|18"]],
    ["MARCUS NEWTON", "GL4736", "T0940", "company_cpm", null, 3724, 11750, 3.16, ["L|CEN332451|OR-AZ|4750|1450|20|23", "L|10291672|IL-MO|2000|438|17|18", "L|300825|MO-OR|5000|1836|18|20", "E|shop IL||rose|16|17"]],
  ]],
  ["Dave Blade", 12645, 38450, 3.04, [
    ["JAMES HAMMOND", "GL1291", "T0947", "company_percentage", 4, 3584, 10350, 2.89, ["L|333593|NC-GA|1350|472|18|19", "L|2583751|CA-NC|9000|3112|13|18", "E|ENROUT 385895||blue|20|22"]],
    ["McCLEE TYQWAN", "GL1286", "T8435", "company_cpm", null, 1464, 4000, 2.73, ["L|568219|TN-AZ|4000|1464|16|18", "E|ENROUT  31408-87468||blue|20|22", "E|DH to CA||blue|19|19"]],
    ["Tolga Tastemur", "GL6013", "T0901", "lease_operator", null, 2914, 8900, 3.05, ["L|10121846|AZ-UT|2500|1110|17|18", "L|3328623|UT-IL|5000|1451|18|20", "L|31443-42147|IL-OH|1400|353|20|21", "E|ENROUT 31439-64632||blue|22|22", "E|enroute-132741807||blue|16|16"]],
    ["MIGUEL JOSE", "GL2554", "T3219", "lease_operator", 4, 4221, 12950, 3.07, ["L|69962975|TN-NV|4500|1966|16|19", "L|TM11186936|NV-CA|750|301|19|20", "L|1003681|CA-IL|7700|1954|20|23"]],
    ["TIMA HUDSON", "GL1283", "5627069", "company_percentage", null, 462, 2100, 4.55, ["L|L576493|IL-OH|1300|323|18|19", "L|1390316|IN-IL|800|139|18|18", "E|HOME||rose|20|22", "E|HOME||rose|17|17", "E|HOME||rose|16|16"]],
    ["Pean Ritchi", "GL2553", "T6331", "company_percentage", null, 0, 0, 0, ["E|ENROUT  31093||blue|21|22", "E|HOME||rose|16|20"]],
    ["NUR AMIR", "GL9877", "T8441", "lease_operator", null, 0, 150, 0, ["E|ENROUT 2203769||blue|17|22", "D|Draft ($150.00)|0384231 - tonu|rose|150|16|16"]],
  ]],
  ["David Johns", 10833, 34400, 3.18, [
    ["REZAN KARACAN", "GL9876", "T6329", "company_percentage", 4, 3791, 12100, 3.19, ["L|EFJ113622|CA-MI|8500|2326|19|23", "L|CEN333673|ID-CA|1800|960|17|19", "L|0130771|NV-UT|1800|505|16|16"]],
    ["JORGE VASQUEZ", "GL1883", "T7110", "company_percentage", 4, 3091, 10050, 3.25, ["L|309509|IL-KS|2200|615|16|17", "L|10288212|KS-MN|2050|711|17|18", "L|132680167|MN-FL|5800|1765|18|23", "E|Home time||rose|21|23"]],
    ["BAKHTIYOR GULYAMOV", "571", "5624718", "owner_operator", 2, 2559, 7950, 3.11, ["L|SOD135360|NY-FL|4650|1461|20|23", "L|21655|GA-ME|3300|1098|18|19", "E|HOME||rose|17|17", "E|HOME||rose|16|16"]],
    ["CYNTHIA NEWSOME", "GL6885", "T8460", "company_percentage", 1, 1392, 4300, 3.09, ["L|132868057|IL-UT|4300|1392|20|23", "E|DISPATCH SWAP||cyan|16|19"]],
  ]],
  ["Steve Marshall", 30630, 102577, 3.35, [
    ["EMAD AL-NAJDAWI", "GL3891", "GWAE007", "company_percentage", null, 3224, 10700, 3.32, ["L|9980615|AL|900|233|16|17", "L|815911|AL-AZ|4700|1641|17|19", "L|1688812|AZ-SD|5100|1350|21|23", "E|34 hours cycle||rose|20|20"]],
    ["SURUCU MEHMET", "GL1989", "T7321", "company_cpm", 4, 3726, 13450, 3.61, ["L|48328|NE-WA|5250|1697|17|20", "L|0508176|IL-NE|2000|579|16|17", "L|3768461|WA-ND|6200|1450|20|23"]],
    ["ISMAIL DEMIR", "GL9880", "T8436", "lease_operator", 4, 6110, 20850, 3.41, ["L|2979411|IL-IA|1850|572|17|18", "L|4089955|CA-IL|7000|2052|14|17", "L|16916456|WA-NE|7000|1777|20|23", "L|132778226|NE-WA|5000|1709|18|20"]],
    ["OMAR ALKOFAHI", "(OO)05", "5624158", "owner_operator", 4, 3408, 11500, 3.37, ["L|1804838|NE|4000|888|17|19", "L|11-64631-0|AL-OK|2200|751|16|17", "L|1133057|TX-MN|3200|1114|20|23", "L|LD10156|NE-TX|2100|655|19|20"]],
    ["JORGE GONZALES", "GL3895", "T7116", "company_percentage", 5, 4643, 14100, 3.04, ["L|923129|OH-MO|2000|730|16|17", "L|1005597|OR-KS|5800|1809|20|23", "L|4856316-1|IL-NE-OR|6300|2104|17|20"]],
    ["BILAL CELIK", "GL0687", "T8456", "company_percentage", 5, 4235, 14477, 3.42, ["L|291147|ID-CA|3000|846|16|17", "L|0113429|CA-WA|5177|1563|18|20", "L|3739358|WA-IL|6300|1826|20|23"]],
    ["JEFFERSON OREL", "GL5272", "T0931", "lease_owner", null, 3892, 13500, 3.47, ["L|339237|NV-CA|1100|493|18|19", "L|LD155636K|KS-NV|4400|1534|16|18", "L|3238121|CA-MS|8000|1865|19|22"]],
    ["MUHIZI DIEUDONNE", "GL7006", "T0908", "company_percentage", 5, 1392, 4000, 2.87, ["L|2601952|IL-UT|4000|1392|20|23", "E|VACATION||violet|16|19"]],
  ]],
  ["Dillion Nouris", 18386.81, 60360, 3.28, [
    ["IOURI NOVITCHENKO", "GL3883", "5627063", "company_cpm", 5, 4490, 14150, 3.15, ["L|1003926|CA-IL|7700|2099|20|23", "L|1115005|AZ-CA|500|416|19|20", "L|LDS15599179|IL-AR|1900|578|16|17", "L|4832353-1|AR-TX|2450|629|17|18", "L|21393|NM-AZ|1600|768|18|19"]],
    ["Vincent Fredelin", "GL9883", "T0929", "lease_operator", null, 3771, 12600, 3.34, ["L|251517|CA-TX|6400|1591|21|23", "L|674935|MN-NM|5000|1400|16|17", "L|1551007|NM-CA|1200|780|19|20", "E|enroute||violet|18|18"]],
    ["Danielle Stites", "GL3887", "T0923", "company_cpm", null, 3448, 10600, 3.07, ["L|0114532|NV-TX|5100|1423|20|23", "L|33475389|IL-AR|2600|675|17|18", "L|10051250||2900|1350|18|20", "E|enroute||violet|16|16"]],
    ["RAVELY MENDES", "GL1892", "T0927", "company_cpm", null, 3056, 10310, 3.37, ["L|202255|TX|2160|791|16|17", "L|4865421-1|OR-ID|2150|493|19|20", "L|1114474|TX-OR|6000|1772|17|19", "E|draft|trailer issue|violet|21|22"]],
    ["JASON LAMOND Jr WILLIAMS", "GL4733", "T8455", "company_cpm", null, 3621.81, 12700, 3.51, ["L|33469534|IA-CO|3350|680|16|17", "L|643831|CO-UT|1350|568.81|17|18", "L|16918923|CA-MS|8000|2373|19|23"]],
  ]],
  ["Danis Olevsky", 23661, 75700, 3.2, [
    ["ARTUR ZURABIAN", "GL4163", "T7340", "company_percentage", 4, 2888, 12000, 4.16, ["L|4956286|CA-UT|3500|780|16|18", "L|31409-20371|CA-TX|7500|1408|21|22", "L|MFW365982|UT-CA|1000|700|18|19", "E|ELD CYCLE||orange|20|20"]],
    ["CIHAN YILDIRIM", "OO2136", "T0917", "owner_operator", 5, 4290, 13600, 3.17, ["L|284254|IN-AR|1800|490|16|17", "L|16926973|OK-CA|4000|1700|17|20", "L|OR623175|CA-IN|7800|2100|20|23"]],
    ["SUHRAB AHMADZAI", "GL0927", "T6325", "company_cpm", 4, 4542, 14000, 3.08, ["L|200 076053|WI-CA|5000|2100|20|23", "L|4451512|CA-WI|9000|2442|16|19", "E|REST||orange|20|20"]],
    ["MYKOLA YARESKO", "GL3890", "T8003", "company_percentage", null, 5525, 16000, 2.9, ["L|17390|NC-IA|2600|1000|16|17", "L|24734901|WI-CA|4600|2113|17|20", "L|31409-80149|CA-FL|8800|2412|20|23"]],
    ["SEDAT YILMAZ", "GL3878", "GWE004", "company_percentage", 4, 3284, 11400, 3.47, ["L|1550795|ID-MN|4900|1326|20|23", "L|10291669|IL-MO|2000|442|17|18", "L|397526|IL-ID|4500|1516|18|20", "E|YARD IL||orange|16|16"]],
    ["COQUISE HOOD", "GL0918", "T8008", "company_percentage", null, 3132, 8700, 2.78, ["L|4095175||2900|688|17|18", "L|5899912|VA-WI|2100|1006|21|23", "L|3767704|OK-VA|3700|1438|19|20", "E|Stuck at delivery||orange|18|19", "E|SHOP  IL||orange|16|16"]],
  ]],
  ["Chris Parker", 10485, 30600, 2.92, [
    ["JOHN DIAZ", "GL8948", "T8442", "company_cpm", 5, 4147, 12900, 3.11, ["L|100448|CA-OH|8700|2507|20|23", "L|4860290-1|UT-CA|1200|770|18|19", "L|12792|WA-UT|3000|870|17|18", "E|ELD|Refreshing cycle in WA area|orange|16|16"]],
    ["CAN KISA", "GL0921", "T7306", "company_cpm", null, 3219, 8700, 2.7, ["L|10286992|NJ-TX|4200|1619|17|20", "L|2456376|TX-MD|4500|1600|20|23", "E|CANCELLED BY BROKER|TONUs paid|rose|16|17"]],
    ["SARANGO RODOLFO", "GL1880", "T0915", "company_cpm", 4, 3119, 9000, 2.89, ["L|0054904|SC-NJ|1900|684|18|19", "L|312360|NY-NC|2400|647|17|18", "L|2819655|PA-CO|4700|1788|20|23", "E|HOME||rose|13|17"]],
  ]],
  ["Alex Paulson", 11563, 35625, 3.08, [
    ["Michael Anderson", "GL1893", "T0919", "company_percentage", null, 620, 2500, 4.03, ["L|OR623043|IL-KS|2500|620|19|20", "E|LEFT THE COMPANY||rose|21|22", "E|NEW DRIVER||cyan|16|19"]],
    ["VASILEVSKIY ALEKSANDR", "GL2551", "T8447", "company_cpm", 4, 4290, 11825, 2.76, ["L|A-708551|MI-CT|4000|1273|16|17", "L|0127790|WI-NV|5425|1943|20|23", "L|04463|NJ-WI|2400|1074|18|20"]],
    ["AZAR ALIEV", "GL6015", "T7125", "company_percentage", 5, 1950, 6200, 3.18, ["L|771874|PA-MD|2400|445|16|16", "L|4094858|PA-TX|3800|1505|17|20", "E|Home||rose|21|22"]],
    ["Richard Pierre", "GL7001", "T7337", "lease_operator", null, 1094, 3200, 2.93, ["L|489953|NJ-NC|1600|528|17|18", "L|0338462|NC-NJ|1600|566|19|20", "E|LEFT THE COMPANY||rose|21|22", "E|STUCK||violet|16|16"]],
    ["CHRISTOPHER BARBER", "GL9875", "T0925", "company_cpm", 3, 3609, 11900, 3.3, ["L|4836600-1|CA-MN|8000|2532|12|17", "L|3457|MN-WV|3900|1077|17|20", "E|REST||cyan|22|22", "E|REST||cyan|21|21"]],
  ]],
  ["Dustin Ryan", 46095, 147100, 3.19, [
    ["SHJAIYESISSA SHEINICKQUE A WILLIAMS", "GL3276", "T8445", "company_percentage", 5, 4502, 15200, 3.38, ["L|1003203|TX-NM|3500|1480|18|19", "L|1003679|CA-IL|7700|1954|20|23", "L|2809031|IL-TX|4000|1068|16|18"]],
    ["JOSE BAUTISTA BERTIN", "GL6008", "T6321", "company_percentage", 5, 4390, 13300, 3.03, ["L|27413|CA-IN|7600|2227|20|23", "L|132702779|IA-IL|1200|354|16|17", "L|1084762|IL-NV|4500|1809|18|20"]],
    ["KENDELL TREYON McKINNIS", "GL4761", "T0916", "company_percentage", 5, 3256, 12550, 3.85, ["L|4848218-1|CO-CA|1300|1074|18|20", "L|31457-51510|CA-TX|7500|1415|20|22", "L|32443649|IA-CO|3750|767|17|18", "E|LOAD CANCELLED||violet|16|16"]],
    ["TULLOCH OSHANE", "GL9881", "T0911", "company_percentage", 4, 4615, 13900, 3.01, ["L|33445777|IA-CA|4600|1885|17|19", "L|0185727|IL-IA|1500|440|16|17", "L|31421-97276|CA-KY|7800|2290|19|23"]],
    ["ANZHELIKA GLADKA", "GL6017", "T8439", "company_percentage", 5, 4806, 14350, 2.99, ["L|1003675|CA-IL|7700|2984|20|23", "L|9980906|TN-IN|1550|533|16|17", "L|1274488|IN-MO|2200|685|17|18", "L|10003975|KS-CO|2900|604|18|19"]],
    ["ANTHONY MONJET", "GL8951", "T6323", "company_percentage", null, 4465, 14100, 3.16, ["L|15924|TX-MS|2600|790|17|18", "L|1181267|MS-CA|4200|1876|18|20", "L|3750842|CA-IL|7300|1799|20|23", "E|LATE DEL||violet|16|16"]],
    ["SHAMSULKHAK NUROV", "GL9884", "T8453", "lease_operator", 5, 4858, 14400, 2.96, ["L|16687886|IL-NV|4400|1933|18|20", "L|132295068|CA-MI|8700|2455|20|23", "L|69871186|TN-IN|1300|470|16|17"]],
    ["NIKOUSY DESIR", "GL0919", "5627068", "company_percentage", null, 3964, 11900, 3.0, ["L|1002970|AZ-IL|5500|1554|14|17", "L|10048131|TX-IN|2600|1166|20|23", "L|10045805|AR-TX|1500|671|19|20", "L|24478747|IL-OK|2300|573|17|19"]],
    ["ABDULAHAD AHADOV", "GL6876", "T0939", "company_percentage", 4, 2771, 7300, 2.63, ["L|LD377965|TN-MI|1400|596|16|17", "L|2089913|KS-CA|3400|1493|18|20", "L|12796294EVL|IN-KS|2500|682|17|18", "E|SHOP||orange|21|22"]],
    ["EXANDIEU PHARISIEN", "GL5333", "T7108", "company_percentage", null, 3894, 14000, 3.6, ["L|G4512791|WI-NV|5400|1957|16|19", "L|31401-00495|CA-TX|7500|1429|20|22", "L|C226900|NV-CA|1100|508|19|20"]],
    ["RALPH TATOUTE", "GL3880", "T7336", "company_percentage", 4, 3681, 13800, 3.75, ["L|1003290|CA-IL|7700|1978|20|23", "L|005846010|ID-CA|2200|902|18|20", "L|A-711349|CA-ID|3900|801|16|17"]],
    ["OSMAN ABDENABI", "6102", "T7104", "owner_operator", 3, 893, 2300, 2.58, ["L|24774727|MS-OH|2300|893|20|23", "E|LOAD REJECT||violet|18|19", "E|REST||cyan|16|17"]],
  ]],
  ["Aidan Scott", 12204, 36464, 2.99, [
    ["SHAWN MCFARLAND", "GL6043", "T0942", "company_percentage", 3, 2550, 8400, 3.29, ["L|192639|WA-CA|2400|1446|17|19", "L|132730904|CA-TX|6000|1104|20|23", "E|REST||cyan|16|16"]],
    ["JERRY NORTHRIP", "GL6888", "T0946", "company_cpm", 4, 3994, 13014, 3.26, ["L|3329158|IL-UT|4300|1403|16|18", "L|10040423|UT-CA|914|675|18|19", "L|4857092-1|CA-MN|7800|1916|19|23"]],
    ["PATRICE FOY", "GL5269", "T0914", "company_percentage", 4, 2649, 8050, 3.04, ["L|24722369|MS-GA|1650|508|16|17", "L|3745054|GA-TX|2500|831|17|18", "L|16680778|TX-VA|3900|1310|20|23", "E|HOME|Doctor appt|rose|19|19"]],
    ["JAMES EUGENE JOHNSON", "GL8947", "T6333", "company_percentage", 4, 1957, 4600, 2.35, ["L|2658271|TX-UT|4100|1533|16|18", "L|AQKF-132788755|NV-CA|500|424|18|19", "E|ENROUTE LOAD# 651676|broker add new delivery stop, Tuesday delivery|violet|19|22"]],
    ["JEMIKA FRAZIER", "GL6886", "5624440", "company_percentage", null, 1054, 2400, 2.28, ["L|3755936|NC-IL|2400|1054|18|23", "E|HOME||rose|16|17"]],
    ["DENNIS JUNISHA", "GL4757", "5523000", "company_percentage", null, 0, 0, 0, ["E|LOAD CANCELLED||violet|22|22", "E|NEW DRIVER||cyan|16|21"]],
  ]],
];

const event = (s, drv, disp, truck, trailer, i) => {
  const p = s.split("|");
  const base = {
    uuid: id(`ev:${drv}:${i}:${s}`), company: COMPANY, primary_driver_uuid: id(`driver:${drv}`), secondary_driver_uuid: null,
    dispatcher_uuid: id(`disp:${disp}`), truck: { uuid: id(`truck:${truck}`), truck_number: truck }, trailer: { uuid: id(`trailer:${trailer}`), trailer_number: trailer },
    notes: [], created_at: "2026-11-23T13:00:00", updated_at: "2026-11-23T13:00:00",
  };
  if (p[0] === "L") {
    const [, num, lane, rate, miles, a, b] = p;
    return { ...base, object_type: "load", load_summary: { uuid: id(`load:${num}`), load_number: num }, title: `${num} ($${Number(rate).toFixed(1)})`,
      description: lane || null, color: "blue", rate: Number(rate), miles: Number(miles), meta: { done: false }, start_date: day(a), end_date: day(b) };
  }
  if (p[0] === "D") {
    const [, title, desc, color, rate, a, b] = p;
    return { ...base, object_type: "draft", load_summary: null, title, description: desc, color, rate: Number(rate), miles: null, meta: null, start_date: day(a), end_date: day(b) };
  }
  const [, title, desc, color, a, b] = p;
  return { ...base, object_type: "event", load_summary: null, title, description: desc, color, rate: null, miles: null, meta: { done: false }, start_date: day(a), end_date: day(b) };
};

const items = D.map(([disp, miles, rev, rpm, drivers]) => ({
  dispatch: { kind: "dispatcher", uuid: id(`disp:${disp}`), label: disp }, company: COMPANY,
  dispatcher: { uuid: id(`disp:${disp}`), full_name: disp }, total_miles: miles, total_revenue: rev, rpm,
  drivers: drivers.map(([name, truck, trailer, contract, rating, m, r, q, evs]) => ({
    driver: { uuid: id(`driver:${name}`), full_name: name }, co_driver: null, is_team: false,
    truck: { uuid: id(`truck:${truck}`), truck_number: truck }, trailer: { uuid: id(`trailer:${trailer}`), trailer_number: trailer },
    rating, contract_type: contract, contract_uuid: id(`contract:${name}`), has_active_contract: true,
    total_miles: m, total_revenue: r, rpm: q, events: evs.map((s, i) => event(s, name, disp, truck, trailer, i)),
  })),
}));

// merged board: the live board's rows with each driver's week attached
const board = JSON.parse(fs.readFileSync(path.join(ROOT, ".recorder/raw/zz-live-board-user.json"), "utf8"));
const rows = board.entries[0].body.drivers;
const byName = new Map(items.flatMap((d) => d.drivers.map((x) => [x.driver.full_name, x.events])));
const merged = rows.map((r) => ({ ...r, events: byName.get(r.drivers[0].user.full_name) ?? [] }));

const week = [day(16), day(22)];
const entries = [
  { method: "GET", path: "/api/v1/gross-boards", search: `?start_date=${week[0]}&end_date=${week[1]}`, reqBody: null, status: 200,
    body: { items, total: items.length, page: 1, limit: 50, pages: 1 } },
  { method: "GET", path: "/api/v1/live-board/calendar", search: `?page=1&limit=250&start_date=${week[0]}&end_date=${week[1]}`, reqBody: null, status: 200,
    body: { drivers: merged, week_start: week[0], week_end: week[1], total: merged.length, page: 1, limit: 250, total_pages: 1, has_next: false, has_prev: false } },
];
fs.writeFileSync(path.join(ROOT, ".recorder/raw/zz-gross-board-user.json"), JSON.stringify({ page: "user-pasted gross board 2026-11-16 (+7d)", entries }));
console.log(`${items.length} dispatchers · ${items.reduce((n, d) => n + d.drivers.length, 0)} drivers · merged rows with a week: ${merged.filter((r) => r.events.length).length}/${merged.length} · ${week.join("→")}`);
