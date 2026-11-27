#!/usr/bin/env node
/**
 * Raw API recordings → masked fixtures for the mock adapter.
 *
 *   node scripts/mask-fixtures.mjs <raw-dir> [<raw-dir> …]
 *
 * <raw-dir> holds recorder output files: { page, entries: [{ method, path, search, status, body }] }.
 * Writes public/mock/index.json + one file per endpoint.
 *
 * Masked: person names (drivers, dispatchers, users, contacts), carrier company
 * names and their email domains, phone numbers, email addresses. Brokers keep
 * their names (public companies). The same original always maps to the same
 * fake, so a driver keeps one name across every screen.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public", "mock");
const rawDirs = process.argv.slice(2);
if (!rawDirs.length) {
  console.error("usage: mask-fixtures.mjs <raw-dir> …");
  process.exit(1);
}

// ---------------------------------------------------------------- gather
const entries = new Map(); // key -> Map(search -> entry)
for (const dir of rawDirs) {
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".json"))) {
    const { entries: list = [] } = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const e of list) {
      if (e.status >= 500) continue;
      const key = `${e.method} ${e.path.replace(/\/$/, "") || "/"}`;
      if (!entries.has(key)) entries.set(key, new Map());
      entries.get(key).set(e.search ?? "", e);
    }
  }
}

// ---------------------------------------------------------------- discover names
const FIRST = ["James","Maria","Robert","Linda","Michael","Daniel","Sofia","David","Grace","Carlos","Aisha","Ethan","Nina","Omar","Lucas","Elena","Marcus","Priya","Samuel","Hannah","Victor","Isabel","Tyrone","Mei","Andre","Olivia","Diego","Fatima","Noah","Leah","Kevin","Rosa","Brandon","Yusuf","Chloe","Ivan","Jasmine","Owen","Lena","Malik","Paula","Gavin","Irina","Hector","Tanya","Felix","Amara","Wesley","Dana","Raj","Carmen","Trevor","Nadia","Caleb","Sasha","Jerome","Erin","Mateo","Keisha","Liam"];
const LAST = ["Carter","Nguyen","Brooks","Ramirez","Patel","Hughes","Coleman","Foster","Reyes","Bennett","Morales","Price","Jenkins","Ortiz","Sanders","Perry","Powell","Long","Russell","Griffin","Diaz","Hayes","Myers","Ford","Hamilton","Graham","Sullivan","Wallace","Woods","Cole","West","Jordan","Owens","Reynolds","Fisher","Ellis","Harrison","Gibson","McDonald","Cruz","Marshall","Ortega","Gomez","Murray","Freeman","Wells","Webb","Simpson","Stevens","Tucker","Porter","Hunter","Hicks","Crawford","Henry","Boyd","Mason","Kennedy","Warren","Dixon"];
const COMPANIES = ["Acme Logistics", "Acme Freight", "Acme Express", "Acme Transport", "Acme Carriers", "Acme Hauling"];
const KEEP = new Set(["Acme Logistics", "Acme Inc", "acme-inc"]);

const hash = (s) => crypto.createHash("sha1").update(s).digest().readUInt32BE(0);
const personMap = new Map(); // original lower -> fake "First Last"
const companyMap = new Map(); // original -> fake
const used = new Set();
const fakePerson = (orig) => {
  const k = orig.trim().toLowerCase();
  if (personMap.has(k)) return personMap.get(k);
  let h = hash(k), fake;
  do { fake = `${FIRST[h % FIRST.length]} ${LAST[(h >>> 8) % LAST.length]}`; h += 7919; } while (used.has(fake));
  used.add(fake);
  personMap.set(k, fake);
  return fake;
};
const fakeCompany = (orig) => {
  if (KEEP.has(orig)) return orig;
  if (!companyMap.has(orig)) companyMap.set(orig, COMPANIES[companyMap.size % COMPANIES.length] + (companyMap.size >= COMPANIES.length ? ` ${companyMap.size}` : ""));
  return companyMap.get(orig);
};

const PERSON_PARENT = /^(user|driver|drivers|co_driver|dispatcher|created_by|updated_by|assigned_to|assignee|recruiter|owner|reviewer|author|member|employee|candidate|manager|contact|approved_by|requested_by|primary_driver|secondary_driver|reported_by|inspector|coach|sender)$/i;
const COMPANY_PARENT = /^(company|companies|carrier|organization)$/i;

const discover = (node, parentKey = "") => {
  if (Array.isArray(node)) return node.forEach((n) => discover(n, parentKey));
  if (!node || typeof node !== "object") return;
  if (typeof node.full_name === "string" && node.full_name.trim().length > 2) fakePerson(node.full_name);
  if (typeof node.first_name === "string" && typeof node.last_name === "string") {
    const full = `${node.first_name} ${node.last_name}`.trim();
    if (full.length > 2) fakePerson(full);
  }
  for (const k of ["driver_name", "person_name", "owner_name", "recruiter_name", "candidate_name", "dispatcher_name", "employee_name", "label"]) {
    if (typeof node[k] === "string" && /^[A-Za-z][A-Za-z.'\- ]+ [A-Za-z.'\- ]+$/.test(node[k]) && k !== "label") fakePerson(node[k]);
  }
  if (typeof node.name === "string") {
    if (COMPANY_PARENT.test(parentKey)) fakeCompany(node.name);
    else if (PERSON_PARENT.test(parentKey) || ("email" in node && "phone" in node && !("mc_number" in node))) fakePerson(node.name); // brokers (mc_number) are public companies, kept
  }
  if (parentKey === "dispatch" && typeof node.label === "string" && node.kind === "dispatcher") fakePerson(node.label);
  for (const [k, v] of Object.entries(node)) discover(v, k);
};
// Carriers that appear in free-text and FMCSA fields (reported_carrier_name …), longest first.
for (const [orig, fake] of [
  ["Zeegot Logistics LLC", "Acme Logistics LLC"], ["Zeegot Logistics", "Acme Logistics"], ["Zeegot", "Acme"],
  ["White Way Amazon", "Acme Express"], ["White Way LLC", "Acme Freight LLC"], ["White Way", "Acme Freight"],
  ["Flip Transportation", "Acme Transport"],
  // Real names typed into free-text fields (an asset type, a dispatcher's short label).
  ["Asadbek Topilov======", "Spare tires"], ["Asadbek Topilov", "Spare tires"], ["Donny T.", "Dana T."],
]) companyMap.set(orig, fake);
for (const variants of entries.values()) for (const e of variants.values()) discover(e.body);

// ---------------------------------------------------------------- replace
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const caseLike = (orig, fake) =>
  orig === orig.toUpperCase() && /[A-Z]/.test(orig) ? fake.toUpperCase() : fake;

const replacers = [];
for (const [orig, fake] of [...companyMap].sort((a, b) => b[0].length - a[0].length)) {
  replacers.push([new RegExp(esc(orig), "gi"), (m) => caseLike(m, fake)]);
  const slug = orig.toLowerCase().replace(/\b(llc|inc|corp)\b/g, "").replace(/[^a-z0-9]/g, "");
  if (slug.length > 3) replacers.push([new RegExp(`${esc(slug)}(llc)?\\.com`, "gi"), () => `${fake.toLowerCase().replace(/[^a-z0-9]/g, "")}.test`]);
}
// People: full names ("First Last" and "Last First") and, in free text, their single
// first / last names — all in ONE pass, so a fake name put in is never re-replaced.
// A single token is replaced only where it is capitalised (a name, not a word), and
// never when it is an ordinary word (test users are called "Test Driver").
const STOP = new Set(["test", "driver", "drivers", "user", "admin", "demo", "road", "truck", "owner", "manager", "dispatch", "dispatcher", "safety", "fleet", "office", "support", "team", "new", "main", "acme", "rooler", "company", "carrier", "account", "the", "and"]);
// a system author called "Rooler" (or "Rooler AI") is the product, not a person
for (const k of [...personMap.keys()]) if (STOP.has(k) || /^rooler( ai)?$/.test(k)) personMap.delete(k);
const persons = [...personMap].sort((a, b) => b[0].length - a[0].length);
const fullMap = new Map(); // lower -> fake
for (const [orig, fake] of persons) {
  fullMap.set(orig, fake);
  const parts = orig.split(/\s+/);
  if (parts.length === 2) fullMap.set(`${parts[1]} ${parts[0]}`, fake);
}
const tokenMap = new Map(); // lower -> fake token
for (const [orig, fake] of persons) {
  const [of, ...ol] = orig.split(/\s+/); const [ff, ...fl] = fake.split(" ");
  if (of && of.length > 2 && !STOP.has(of) && !tokenMap.has(of)) tokenMap.set(of, ff);
  const olast = ol.at(-1);
  if (olast && olast.length > 3 && !STOP.has(olast) && !tokenMap.has(olast)) tokenMap.set(olast, fl.at(-1));
}
const alt = (keys) => [...keys].sort((a, b) => b.length - a.length).map(esc).join("|");
const FULL_RE = fullMap.size ? new RegExp(`\\b(?:${alt(fullMap.keys())})\\b`, "gi") : null;
const NAMES_RE = new RegExp(`\\b(?:${alt([...fullMap.keys(), ...tokenMap.keys()])})\\b`, "gi");
const maskPeople = (s, freeText) => {
  if (!freeText) return FULL_RE ? s.replace(FULL_RE, (m) => caseLike(m, fullMap.get(m.toLowerCase()))) : s;
  return s.replace(NAMES_RE, (m) => {
    const k = m.toLowerCase();
    if (fullMap.has(k)) return caseLike(m, fullMap.get(k));
    if (m[0] !== m[0].toUpperCase()) return m; // "test", "driver" — words, not names
    return caseLike(m, tokenMap.get(k));
  });
};

let phoneN = 0;
const phoneMap = new Map();
const fakePhone = (p) => {
  if (!phoneMap.has(p)) phoneMap.set(p, `(555) 01${String(phoneN++ % 100).padStart(2, "0")}-${String(1000 + (hash(p) % 9000))}`);
  return phoneMap.get(p);
};
const PHONE_RE = /(\+?\d{1,3}[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b|\+\d{10,13}\b/g;
const EMAIL_RE = /\b[\w.+-]+@([\w-]+\.)+[a-z]{2,}\b/gi;

const maskString = (s, key = "") => {
  if (/phone/i.test(key) && s.trim()) return fakePhone(s);
  let out = s;
  // People first: a name can contain the carrier's name ("Benjamin Zeegot").
  // Free text: a sentence (has a space and a lowercase word), not a code or a label.
  out = maskPeople(out, /\s/.test(out) && /\b[a-z]{3,}\b/.test(out));
  for (const [re, fn] of replacers) out = out.replace(re, fn);
  out = out.replace(EMAIL_RE, (m) => (m.endsWith(".test") ? m : `user${hash(m) % 1000}@acme.test`));
  out = out.replace(PHONE_RE, (m) => fakePhone(m));
  return out;
};

const mask = (node, key = "") => {
  if (typeof node === "string") return maskString(node, key);
  if (Array.isArray(node)) return node.map((n) => mask(n, key));
  if (node && typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "first_name" && typeof v === "string" && typeof node.last_name === "string") {
        out[k] = caseLike(v, fakePerson(`${v} ${node.last_name}`.trim()).split(" ")[0]);
      } else if (k === "last_name" && typeof v === "string" && typeof node.first_name === "string") {
        out[k] = caseLike(v, fakePerson(`${node.first_name} ${v}`.trim()).split(" ").slice(1).join(" "));
      } else out[k] = mask(v, k);
    }
    return out;
  }
  return node;
};

// ---------------------------------------------------------------- write
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const index = {};
for (const [key, variants] of entries) {
  const file = `${key.replace(/^(\w+) \/api\/v1/, "$1").replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 80)}-${(hash(key) % 1e6).toString(36)}.json`;
  const list = [...variants.values()].map((e) => ({ search: e.search ?? "", status: e.status, body: mask(e.body) }));
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(list));
  index[key] = file;
}
fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1));
console.log(`${Object.keys(index).length} endpoints · ${personMap.size} people · ${companyMap.size} companies masked → public/mock`);
