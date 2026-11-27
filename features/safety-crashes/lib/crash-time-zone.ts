/**
 * The crash's time zone in Report a crash (BAC-565 item 4, handoff 40). The
 * server works the zone out from the crash's state (and city, in the states
 * that span two zones) and ignores the `timezone` it is sent unless
 * `timezone_picked` is true. The form shows that zone before the save, so the
 * reporter sees which clock the time they type is read on ("CST, from
 * Shreveport, LA"), and can pick another one on purpose.
 *
 * The client table mirrors the server's rule: one zone per state, and in the
 * split states the zone of most of the state plus the larger towns on the
 * other side. A town missing from that list in a split state may show the
 * state's main zone while the server reads it from the town; the save still
 * uses the server's.
 */

/** "Shreveport, LA" → `{ city: "Shreveport", state: "LA" }`; a bare "LA" has no city. */
export interface CrashPlace {
  city: string | null;
  state: string;
}

const STATE_ZONE: Record<string, string> = {
  AL: "America/Chicago",
  AK: "America/Anchorage",
  AZ: "America/Phoenix",
  AR: "America/Chicago",
  CA: "America/Los_Angeles",
  CO: "America/Denver",
  CT: "America/New_York",
  DE: "America/New_York",
  DC: "America/New_York",
  FL: "America/New_York",
  GA: "America/New_York",
  HI: "Pacific/Honolulu",
  ID: "America/Boise",
  IL: "America/Chicago",
  IN: "America/Indiana/Indianapolis",
  IA: "America/Chicago",
  KS: "America/Chicago",
  KY: "America/New_York",
  LA: "America/Chicago",
  ME: "America/New_York",
  MD: "America/New_York",
  MA: "America/New_York",
  MI: "America/Detroit",
  MN: "America/Chicago",
  MS: "America/Chicago",
  MO: "America/Chicago",
  MT: "America/Denver",
  NE: "America/Chicago",
  NV: "America/Los_Angeles",
  NH: "America/New_York",
  NJ: "America/New_York",
  NM: "America/Denver",
  NY: "America/New_York",
  NC: "America/New_York",
  ND: "America/Chicago",
  OH: "America/New_York",
  OK: "America/Chicago",
  OR: "America/Los_Angeles",
  PA: "America/New_York",
  RI: "America/New_York",
  SC: "America/New_York",
  SD: "America/Chicago",
  TN: "America/Chicago",
  TX: "America/Chicago",
  UT: "America/Denver",
  VT: "America/New_York",
  VA: "America/New_York",
  WA: "America/Los_Angeles",
  WV: "America/New_York",
  WI: "America/Chicago",
  WY: "America/Denver",
};

/** Towns on the other side of a split state's line (lower-case). */
const SPLIT_TOWNS: Record<string, Record<string, string>> = {
  TN: Object.fromEntries(
    [
      "knoxville",
      "chattanooga",
      "johnson city",
      "kingsport",
      "bristol",
      "cleveland",
      "morristown",
      "maryville",
      "oak ridge",
      "athens",
      "greeneville",
      "elizabethton",
      "sevierville",
      "pigeon forge",
      "gatlinburg",
    ].map((town) => [town, "America/New_York"]),
  ),
  TX: { "el paso": "America/Denver", "van horn": "America/Denver" },
  FL: Object.fromEntries(
    [
      "pensacola",
      "panama city",
      "panama city beach",
      "destin",
      "fort walton beach",
      "crestview",
      "niceville",
      "milton",
      "navarre",
      "defuniak springs",
      "marianna",
      "chipley",
    ].map((town) => [town, "America/Chicago"]),
  ),
  KY: Object.fromEntries(
    [
      "paducah",
      "bowling green",
      "owensboro",
      "hopkinsville",
      "henderson",
      "madisonville",
      "murray",
      "mayfield",
      "glasgow",
      "franklin",
    ].map((town) => [town, "America/Chicago"]),
  ),
  IN: Object.fromEntries(
    [
      "evansville",
      "gary",
      "hammond",
      "east chicago",
      "merrillville",
      "valparaiso",
      "michigan city",
      "portage",
      "crown point",
      "jasper",
      "princeton",
      "mount vernon",
    ].map((town) => [town, "America/Chicago"]),
  ),
  MI: Object.fromEntries(
    ["iron mountain", "menominee", "ironwood", "escanaba"].map((town) => [
      town,
      "America/Menominee",
    ]),
  ),
  ID: Object.fromEntries(
    ["coeur d'alene", "lewiston", "moscow", "sandpoint", "post falls", "hayden"].map((town) => [
      town,
      "America/Los_Angeles",
    ]),
  ),
  OR: { ontario: "America/Boise", nyssa: "America/Boise", vale: "America/Boise" },
  ND: Object.fromEntries(
    ["dickinson", "bowman", "beach", "hettinger", "mott"].map((town) => [town, "America/Denver"]),
  ),
  SD: Object.fromEntries(
    ["rapid city", "spearfish", "sturgis", "belle fourche", "custer", "hot springs", "lead"].map(
      (town) => [town, "America/Denver"],
    ),
  ),
  NE: Object.fromEntries(
    ["scottsbluff", "gering", "sidney", "alliance", "chadron", "kimball", "ogallala"].map(
      (town) => [town, "America/Denver"],
    ),
  ),
  KS: Object.fromEntries(
    ["goodland", "sharon springs", "tribune", "saint francis"].map((town) => [
      town,
      "America/Denver",
    ]),
  ),
};

/** The zones a reporter can pick on purpose ("Change"). */
export const CRASH_ZONE_OPTIONS = [
  { value: "America/New_York", label: "Eastern" },
  { value: "America/Chicago", label: "Central" },
  { value: "America/Denver", label: "Mountain" },
  { value: "America/Phoenix", label: "Arizona" },
  { value: "America/Los_Angeles", label: "Pacific" },
  { value: "America/Anchorage", label: "Alaska" },
  { value: "Pacific/Honolulu", label: "Hawaii" },
] as const;

/** The place box's "City, ST" (or a bare "ST"); `null` while no state can be read. */
export const parseCrashPlace = (text: string): CrashPlace | null => {
  const parts = text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const last = parts.at(-1)?.toUpperCase();
  if (!last || !/^[A-Z]{2}$/.test(last) || !STATE_ZONE[last]) return null;
  const city = parts.length > 1 ? parts.slice(0, -1).join(", ") : null;
  return { city, state: last };
};

/** The zone the server derives for a place (see the module note on split states). */
export const zoneForPlace = (place: CrashPlace | null): string | null => {
  if (!place) return null;
  const town = place.city?.toLowerCase().replace(/\s+/g, " ").trim();
  return (town && SPLIT_TOWNS[place.state]?.[town]) || STATE_ZONE[place.state] || null;
};

const parts = (zone: string, at: Date): Record<string, string> =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZoneName: "short",
    })
      .formatToParts(at)
      .map((part) => [part.type, part.value]),
  );

/** The wall clock in `zone` at `now`, as the form's naive `YYYY-MM-DDTHH:MM`. */
export const wallClockNow = (zone: string, now: Date): string => {
  const p = parts(zone, now);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

/**
 * "CST" / "CDT" for a naive local wall time in `zone` (DST is read at that
 * moment); without a wall time, at `now`.
 */
export const zoneAbbr = (zone: string, wall: string | null, now: Date): string => {
  let at = now;
  const match = wall ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(wall) : null;
  if (match) {
    const [, y, mo, d, h, mi] = match.map(Number) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const asUtc = Date.UTC(y, mo - 1, d, h, mi);
    // The zone's offset at that instant, then the instant whose wall time it is.
    const p = parts(zone, new Date(asUtc));
    const shown = Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!);
    at = new Date(asUtc - (shown - asUtc));
  }
  return parts(zone, at).timeZoneName ?? zone;
};
