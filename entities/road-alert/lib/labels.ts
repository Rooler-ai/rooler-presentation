import {
  formatDistanceFromMetres,
  formatFeetInchesFromCm,
  formatLbsFromKg,
} from "@/shared/lib/units";

import type { RoadAlertHazard } from "../model/hazard";
import type { RoadAlertStage } from "../model/road-alert";
import { capitalize } from "@/shared/lib/format";

/**
 * Words for a road alert. `kind` and `details` are free-form on the backend —
 * the driver app forwards what the navigator said — so everything here names
 * what it recognises and falls back to a humanised form of what it was given.
 * Nothing prints raw JSON and nothing throws on an unexpected shape.
 */

type Details = Record<string, unknown> | null | undefined;

const KM_PER_MILE = 1.609_344;
/** A free-text value longer than this is not a fact for a one-line row. */
const MAX_TEXT_FACT = 40;
/** Facts shown per hazard; the rest of an unusually wide `details` is dropped. */
const MAX_FACTS = 4;

const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** `truckRestriction` / `TRUCK_RESTRICTION` / `truck-restriction` → "Truck restriction". */
export const humanizeRoadAlertWord = (value: string): string => {
  const words = value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-.:]+/g, " ")
    .trim()
    .toLowerCase();
  return words ? capitalize(words) : "";
};

const normalizeKind = (kind: string): string => kind.replace(/[^a-z0-9]/gi, "").toLowerCase();

const textOf = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

/** The navigator's "nothing to say" values — never a fact. */
const EMPTY_WORDS = new Set(["unknown", "none", "undefined", "n/a", "null"]);

/** A text value that says something: not blank and not one of the "unknown" words. */
const meaningfulText = (value: unknown): string | null => {
  const text = textOf(value);
  return text && !EMPTY_WORDS.has(text.toLowerCase()) ? text : null;
};

const numberOf = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/** What a truck restriction limits, as the details name it. */
const RESTRICTION_KEYS = ["restriction", "restriction_type", "type"] as const;

const restrictionOf = (details: Details): string | null => {
  for (const key of RESTRICTION_KEYS) {
    const value = textOf(details?.[key]);
    if (value) return value;
  }
  return null;
};

type RestrictionFamily = "height" | "axle" | "weight" | "length" | "width" | "general";

/** Axle before weight: "axle_weight" is an axle limit. */
const restrictionFamily = (
  restriction: string | null,
  details?: Details,
): RestrictionFamily | null => {
  // "Closed to trucks" arrives as a flag next to an empty or generic restriction.
  if (!restriction) return details?.is_general === true ? "general" : null;
  const value = restriction.toLowerCase();
  if (value.includes("height")) return "height";
  if (value.includes("axle")) return "axle";
  if (value.includes("weight")) return "weight";
  if (value.includes("length")) return "length";
  if (value.includes("width")) return "width";
  if (value.includes("general") || value === "truck" || value === "all") return "general";
  return null;
};

const RESTRICTION_TITLES: Record<RestrictionFamily, string> = {
  height: "Low clearance",
  axle: "Axle weight limit",
  weight: "Weight limit",
  length: "Length limit",
  width: "Width limit",
  general: "No trucks allowed",
};

/** The hazard's name: "Low clearance", "Railroad crossing", or the kind, humanised. */
export const roadAlertTitle = ({
  kind,
  details,
  isCritical,
}: Pick<RoadAlertHazard, "kind" | "details" | "isCritical">): string => {
  switch (normalizeKind(kind)) {
    case "truckrestriction": {
      const restriction = restrictionOf(details);
      const family = restrictionFamily(restriction, details);
      if (family) return RESTRICTION_TITLES[family];
      return restriction
        ? `${humanizeRoadAlertWord(restriction)} restriction`
        : "Truck restriction";
    }
    case "railwaycrossing":
    case "railroadcrossing":
      // The backend marks a rail crossing critical only when it is unprotected.
      return isCritical ? "Unprotected railroad crossing" : "Railroad crossing";
    case "roadsign": {
      // "LANE_MERGE_RIGHT" → "Lane merge right sign"; the sign's own name says more than "Road sign".
      const sign = meaningfulText(details?.sign_type);
      if (!sign) return "Road sign";
      // "STOP_SIGN" already says it: "Stop sign", not "Stop sign sign".
      const name = humanizeRoadAlertWord(sign);
      return /\bsign$/i.test(name) ? name : `${name} sign`;
    }
    case "lanedecrease":
      return "Lane ends";
    case "trafficmerge": {
      const side = meaningfulText(details?.side);
      return side ? `Traffic merging from the ${side.toLowerCase()}` : "Traffic merging";
    }
    case "schoolzone":
      return "School zone";
    default:
      return humanizeRoadAlertWord(kind) || "Road alert";
  }
};

const STAGE_LABELS: Record<RoadAlertStage, string> = {
  AHEAD: "Ahead",
  REACHED: "Reached",
  PASSED: "Passed",
};

export const roadAlertStageLabel = (stage: RoadAlertStage): string => STAGE_LABELS[stage];

/** The current stage's word; an unknown status is humanised, never dropped. */
export const roadAlertStatusLabel = ({
  stage,
  status,
}: Pick<RoadAlertHazard, "stage" | "status">): string =>
  stage ? STAGE_LABELS[stage] : humanizeRoadAlertWord(status) || "Unknown";

/** "0.7 mi ahead" while the hazard is ahead; nothing once reached or passed. */
export const roadAlertDistanceLabel = ({
  stage,
  distanceM,
}: Pick<RoadAlertHazard, "stage" | "distanceM">): string | null => {
  if (stage !== "AHEAD") return null;
  const distance = formatDistanceFromMetres(distanceM);
  return distance ? `${distance} ahead` : null;
};

/** `[suffix, formatter]` — a numeric detail whose key ends in a unit is shown converted. */
const UNIT_SUFFIXES: ReadonlyArray<[string, (value: number, key: string) => string | null]> = [
  ["_cm", (value) => formatFeetInchesFromCm(value)],
  ["_kg", (value) => formatLbsFromKg(value)],
  ["_tonnes", (value) => formatLbsFromKg(value * 1000)],
  ["_tons", (value) => formatLbsFromKg(value * 1000)],
  ["_t", (value) => formatLbsFromKg(value * 1000)],
  ["_kmh", (value) => `${Math.round(value / KM_PER_MILE)} mph`],
  ["_kph", (value) => `${Math.round(value / KM_PER_MILE)} mph`],
  // Metres are a road distance when the key says so, otherwise a dimension.
  [
    "_m",
    (value, key) =>
      key.includes("distance")
        ? formatDistanceFromMetres(value)
        : formatFeetInchesFromCm(value * 100),
  ],
];

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Facts for the kinds whose details are known to read badly key by key (seen on
 * the dev stand, 2026-11-18). Returns the facts and the keys they used up, so
 * the generic pass does not repeat them.
 */
const knownFacts = (kind: string, details: Details): { facts: string[]; used: string[] } => {
  switch (normalizeKind(kind)) {
    case "truckrestriction":
      // The flag is the title ("No trucks allowed") or says nothing.
      return { facts: [], used: ["is_general"] };
    case "roadsign": {
      const text = meaningfulText(details?.sign_text);
      return {
        facts: text && text.length <= MAX_TEXT_FACT ? [`“${text}”`] : [],
        // The sign's type is the title; its category only repeats that it is a sign.
        used: ["sign_type", "sign_text", "category"],
      };
    }
    case "lanedecrease": {
      const from = numberOf(details?.from_lanes);
      const to = numberOf(details?.to_lanes);
      const left = numberOf(details?.lanes_lost_left) ?? 0;
      const right = numberOf(details?.lanes_lost_right) ?? 0;
      const facts: string[] = [];
      if (from !== null && to !== null) facts.push(`${from} → ${plural(to, "lane")}`);
      if (left > 0) facts.push(`${plural(left, "left lane")} lost`);
      if (right > 0) facts.push(`${plural(right, "right lane")} lost`);
      return { facts, used: ["from_lanes", "to_lanes", "lanes_lost_left", "lanes_lost_right"] };
    }
    case "trafficmerge": {
      const road = meaningfulText(details?.road_type);
      const facts = road
        ? [
            road.toLowerCase() === "sliproad"
              ? "From a ramp"
              : `From: ${humanizeRoadAlertWord(road).toLowerCase()}`,
          ]
        : [];
      // The side is the title; the merging road's lane count is not something the office acts on.
      return { facts, used: ["side", "road_type", "lane_count"] };
    }
    default:
      return { facts: [], used: [] };
  }
};

const detailFact = (key: string, value: unknown): string | null => {
  const number = numberOf(value);
  if (number !== null) {
    for (const [suffix, format] of UNIT_SUFFIXES) {
      if (!key.endsWith(suffix)) continue;
      const formatted = format(number, key);
      const label = humanizeRoadAlertWord(key.slice(0, -suffix.length));
      return formatted ? (label ? `${label} ${formatted}` : formatted) : null;
    }
    return `${humanizeRoadAlertWord(key)}: ${intFmt.format(number)}`;
  }
  // A flag is a fact only when it is set: "Priority sign", not "Is priority sign: no".
  if (typeof value === "boolean") {
    return value ? humanizeRoadAlertWord(key.replace(/^is_/, "")) : null;
  }
  const text = meaningfulText(value);
  if (text && text.length <= MAX_TEXT_FACT) {
    return `${humanizeRoadAlertWord(key)}: ${humanizeRoadAlertWord(text).toLowerCase()}`;
  }
  // Nested objects, arrays, long free text: not a one-line fact.
  return null;
};

/** What this truck measured against the limit, when the phone said. */
const truckFact = (family: RestrictionFamily | null, truckProfile: Details): string | null => {
  if (family === "height") {
    const height = formatFeetInchesFromCm(numberOf(truckProfile?.height_cm));
    return height ? `Truck ${height}` : null;
  }
  if (family === "weight") {
    const weight = formatLbsFromKg(numberOf(truckProfile?.gross_weight_kg));
    return weight ? `Truck ${weight}` : null;
  }
  return null;
};

/**
 * The hazard's facts in US units, for the row's second line and the map
 * tooltip: `["Limit 12' 6\"", "Truck 13' 6\""]`. Known keys are converted by
 * their unit suffix (`_cm`, `_m`, `_kg`, `_t`, `_kmh`); any other plain value
 * becomes "Label: value". Empty when there is nothing to say.
 */
export const roadAlertFacts = ({
  kind,
  details,
  truckProfile,
}: Pick<RoadAlertHazard, "kind" | "details" | "truckProfile">): string[] => {
  const isRestriction = normalizeKind(kind) === "truckrestriction";
  const restriction = isRestriction ? restrictionOf(details) : null;
  // The restriction's own key is already the title.
  const titleKey = restriction
    ? RESTRICTION_KEYS.find((key) => textOf(details?.[key]) === restriction)
    : undefined;

  const known = knownFacts(kind, details);
  const facts: string[] = [...known.facts];
  for (const [key, value] of Object.entries(details ?? {})) {
    if (key === titleKey || known.used.includes(key)) continue;
    const fact = detailFact(key, value);
    if (fact) facts.push(fact);
    if (facts.length === MAX_FACTS) break;
  }

  const truck = truckFact(restrictionFamily(restriction, details), truckProfile);
  if (truck) facts.push(truck);
  return facts;
};
