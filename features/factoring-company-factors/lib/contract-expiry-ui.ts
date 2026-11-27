import { differenceInCalendarDays, format, isBefore, isValid, startOfDay } from "date-fns";

/** Calendar days from today until expiry (inclusive of expiry day) ≤ this → UI “soon”. */
export const CONTRACT_EXPIRING_SOON_MAX_DAYS = 7;

export type ContractExpiryUiStatus = "ok" | "soon" | "expired";

const contractYmdFromApi = (raw: string | null | undefined): string | null => {
  if (!raw || typeof raw !== "string") return null;
  const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m?.[1] ?? null;
};

/** Local calendar date from API (`YYYY-MM-DD` prefix of ISO). Uses `Date(y,m,d)` to avoid `parse` TZ quirks. */
export const parseContractExpiryDay = (raw: string | null | undefined): Date | null => {
  const ymd = contractYmdFromApi(raw);
  if (!ymd) return null;
  const parts = ymd.split("-").map((x) => Number(x));
  const y = parts[0];
  const mo = parts[1];
  const d = parts[2];
  if (
    y === undefined ||
    mo === undefined ||
    d === undefined ||
    Number.isNaN(y) ||
    Number.isNaN(mo) ||
    Number.isNaN(d)
  ) {
    return null;
  }
  const localDay = new Date(y, mo - 1, d);
  if (!isValid(localDay)) return null;
  return startOfDay(localDay);
};

/** Display label (`PP`) or `null` if missing / invalid. */
export const formatContractExpiryLabel = (raw: string | null | undefined): string | null => {
  const day = parseContractExpiryDay(raw);
  if (!day) return null;
  return format(day, "PP");
};

/** Whole calendar days from today’s date until expiry (0 = expires today). `null` if no date or already expired. */
export const getContractExpiryCalendarDaysLeft = (
  raw: string | null | undefined,
): number | null => {
  const expiryDay = parseContractExpiryDay(raw);
  if (!expiryDay) return null;
  const today = startOfDay(new Date());
  if (isBefore(expiryDay, today)) return null;
  return differenceInCalendarDays(expiryDay, today);
};

export const getContractExpiryUiStatus = (raw: string | null | undefined): ContractExpiryUiStatus => {
  const expiryDay = parseContractExpiryDay(raw);
  if (!expiryDay) return "ok";
  const today = startOfDay(new Date());
  if (isBefore(expiryDay, today)) return "expired";
  const daysLeft = differenceInCalendarDays(expiryDay, today);
  if (daysLeft <= CONTRACT_EXPIRING_SOON_MAX_DAYS) return "soon";
  return "ok";
};

const statusRank: Record<ContractExpiryUiStatus, number> = {
  ok: 0,
  soon: 1,
  expired: 2,
};

/** Strongest status across factors (e.g. sidebar badge): expired beats soon beats ok. */
export const getWorstContractExpiryUiStatus = (
  items: readonly { contract_expiry_date?: string | null }[],
): ContractExpiryUiStatus => {
  let worst: ContractExpiryUiStatus = "ok";
  for (const item of items) {
    const s = getContractExpiryUiStatus(item.contract_expiry_date);
    if (statusRank[s] > statusRank[worst]) worst = s;
    if (worst === "expired") break;
  }
  return worst;
};
