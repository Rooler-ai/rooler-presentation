/**
 * The page's URL contract (other screens link here — the compliance board's
 * "Open the disqualification" / "Open the license report" / "Open the notice"):
 *
 *   /safety/license-holds
 *   ?notice=<uuid>            opens that notice / license action
 *   ?disqualification=<uuid>  opens that disqualification
 *   ?focus=holding|proof|likely|unsigned          the list narrowed to a summary card
 *   ?type=disqualification|license_action|conviction   the list narrowed to one kind of record
 *   ?driver_uuid=<uuid>       the list for one driver
 *   ?closed=true              also lists the closed records
 *
 * The page was three tabs once: `tab=` and the tabs' filters (`kind`,
 * `unsigned`, `holding`, `status`) still arrive on older links and are ignored
 * — a record opens whatever else the link carries.
 */
export const NOTICE_PARAM = "notice";
export const DISQUALIFICATION_PARAM = "disqualification";
export const DRIVER_PARAM = "driver_uuid";
export const FOCUS_PARAM = "focus";
export const TYPE_PARAM = "type";
export const CLOSED_PARAM = "closed";

/** Params of the page's tabbed past: dropped from the URL on the first change made here. */
export const RETIRED_PARAMS = ["tab", "kind", "unsigned", "holding", "status"] as const;

type ParamReader = { get: (key: string) => string | null };

const oneOf = <T extends string>(values: readonly T[], value: string | null): T | null =>
  (values as readonly string[]).includes(value ?? "") ? (value as T) : null;

/** What a summary card narrows the list to (`?focus=`). */
export const ATTENTION_FOCUSES = ["holding", "proof", "likely", "unsigned"] as const;
export type AttentionFocus = (typeof ATTENTION_FOCUSES)[number];

/** `?focus=` → a known focus, else none. */
export const resolveAttentionFocus = (params: ParamReader) =>
  oneOf(ATTENTION_FOCUSES, params.get(FOCUS_PARAM));

/** What a row is — the Type chip and its quick filter (`?type=`). */
export const ATTENTION_KINDS = ["disqualification", "license_action", "conviction"] as const;
export type AttentionKind = (typeof ATTENTION_KINDS)[number];

/** `?type=` → a known kind, else none. */
export const resolveAttentionKind = (params: ParamReader) =>
  oneOf(ATTENTION_KINDS, params.get(TYPE_PARAM));

/** `?closed=true` (or `1`): the closed records are listed too. */
export const showsClosed = (params: ParamReader): boolean => {
  const value = params.get(CLOSED_PARAM);
  return value === "true" || value === "1";
};

/**
 * The query string with these params set (`null` / `""` deletes one) and the
 * retired ones gone; every other param — the company selection — kept.
 */
export const withParams = (current: string, changes: Record<string, string | null>): string => {
  const params = new URLSearchParams(current);
  for (const key of RETIRED_PARAMS) params.delete(key);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
  }
  return params.toString();
};
