import { STATUS_CONFIG } from "./status-config";

/**
 * Row order of the board when no column sort is active: statuses in this
 * order, unknown ones after. The default is the legacy `dispatch-table`
 * priority; each user can rearrange it from Table Settings → "Status order"
 * (kept in the browser per user + company, see `useLiveBoardStatusOrder`).
 */
export const DEFAULT_STATUS_ORDER: readonly string[] = [
  "RESERVED",
  "ENROUTE",
  "DISPATCHED",
  "COVERED",
  "HOLD_FOR_LOAD",
  "READY",
  "RE_UPDATE",
  "REST",
  "HOME",
  "VACATION",
  "SHOP",
];

const KNOWN_STATUSES: readonly string[] = STATUS_CONFIG.map((s) => s.value);

/** Rank of an unknown / empty status — always after every configured one. */
export const UNRANKED_STATUS = Number.MAX_SAFE_INTEGER;

/**
 * A stored order made safe to use: upper-cased, de-duplicated, unknown
 * statuses dropped (a status the app no longer has), statuses the app gained
 * since the order was saved appended in their default position.
 */
export const normalizeStatusOrder = (order: readonly unknown[]): string[] => {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const raw of order) {
    if (typeof raw !== "string") continue;
    const value = raw.toUpperCase();
    if (!KNOWN_STATUSES.includes(value) || seen.has(value)) continue;
    seen.add(value);
    kept.push(value);
  }
  for (const value of DEFAULT_STATUS_ORDER) {
    if (!seen.has(value)) {
      seen.add(value);
      kept.push(value);
    }
  }
  return kept;
};

export const isDefaultStatusOrder = (order: readonly string[]): boolean =>
  order.length === DEFAULT_STATUS_ORDER.length &&
  order.every((value, index) => value === DEFAULT_STATUS_ORDER[index]);

/** `status → rank` lookup for comparators; statuses are matched case-insensitively. */
export const buildStatusRank = (order: readonly string[]): ReadonlyMap<string, number> =>
  new Map(order.map((value, index) => [value.toUpperCase(), index]));

export const rankOfStatus = (
  rank: ReadonlyMap<string, number>,
  status: string | null | undefined,
): number => rank.get(status?.toUpperCase() ?? "") ?? UNRANKED_STATUS;

/**
 * Stored JSON → order. Anything unreadable (an older shape, hand-edited
 * storage) falls back to the default rather than breaking the board.
 */
export const parseStoredStatusOrder = (stored: string | null): string[] => {
  if (!stored) return [...DEFAULT_STATUS_ORDER];
  try {
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? normalizeStatusOrder(parsed) : [...DEFAULT_STATUS_ORDER];
  } catch {
    return [...DEFAULT_STATUS_ORDER];
  }
};

/** localStorage key — scoped like the board's other preferences (`usePreferenceScope`). */
export const statusOrderStorageKey = (preferenceScope: string): string =>
  `live-board:status-order:${preferenceScope}`;
