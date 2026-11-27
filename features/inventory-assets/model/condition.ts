import { capitalize } from "@/shared/lib/format";

/*
 * The state a piece is in as it goes out and as it comes back (BAC-521, ask 7):
 * one fixed list on the backend — new, good, worn, damaged, not back — and
 * optional on every move. Assign records it on the way out (`condition_out`),
 * Return and Move on the way in (`condition_in`; a move carries it on to the
 * next unit, a lost asset reads "not back" by itself). The history reads the
 * pair as "New → Good" (Figma 6692:153845).
 */

export const ASSET_CONDITIONS = ["new", "good", "worn", "damaged", "not_back"] as const;
export type AssetCondition = (typeof ASSET_CONDITIONS)[number];

const LABELS: Record<AssetCondition, string> = {
  new: "New",
  good: "Good",
  worn: "Worn",
  damaged: "Damaged",
  not_back: "Not back",
};

export const isAssetCondition = (value: unknown): value is AssetCondition =>
  typeof value === "string" && (ASSET_CONDITIONS as readonly string[]).includes(value);

/** "needs_repair" → "Needs repair": a value this build doesn't know reads as it comes. */
const humanize = (value: string): string => {
  const words = value.replace(/[_-]+/g, " ").trim();
  return words ? capitalize(words) : "";
};

/** A condition as it reads; null when none was recorded. */
export const conditionLabel = (value: string | null | undefined): string | null => {
  if (!value) return null;
  return isAssetCondition(value) ? LABELS[value] : humanize(value) || null;
};

/**
 * The History's Condition cell: "New → Good" once the stint is over and both
 * ends were recorded, "New" while it is out (or the way back wasn't recorded),
 * "— → Good" when only the way back was. Null when neither was.
 */
export const conditionLine = (
  out: string | null | undefined,
  back: string | null | undefined,
): string | null => {
  const from = conditionLabel(out);
  const to = conditionLabel(back);
  if (from && to) return `${from} → ${to}`;
  if (to) return `— → ${to}`;
  return from;
};

/** The picker's "nothing recorded" row — Radix refuses an empty item value. */
export const CONDITION_NOT_RECORDED = "__none__";

/**
 * What a form offers: the four states a piece in someone's hands can be in —
 * "not back" is the backend's own mark on a lost asset, never picked — under a
 * row that takes the choice back.
 */
export const CONDITION_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: CONDITION_NOT_RECORDED, label: "Not recorded" },
  ...ASSET_CONDITIONS.filter((value) => value !== "not_back").map((value) => ({
    value,
    label: LABELS[value],
  })),
];

/** The form's value → the request's: a real condition, or null for "" / "Not recorded". */
export const toCondition = (value: string | null | undefined): AssetCondition | null =>
  isAssetCondition(value) ? value : null;
