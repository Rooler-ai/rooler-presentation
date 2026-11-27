import type { TollTransactionRead } from "@/shared/api/generated/models";

const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** `toll_charge` is a decimal string on the wire — format it against its currency. */
export const formatMoney = (value: string | null | undefined, currency: string = "USD"): string => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  if (currency === "USD") return usdFormatter.format(num);
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(num);
};

/** `TX-121` / `TX-121 (TX)` — agency plus the state that issued it. */
export const formatAgency = (row: TollTransactionRead): string => {
  const name = row.toll_agency?.trim() || row.toll_agency_code?.trim();
  if (!name) return "—";
  const state = row.toll_agency_state?.trim();
  return state ? `${name} (${state})` : name;
};

/**
 * The gantry pair a toll was recorded against. Open-road tolling posts a
 * single plaza, so an entry-only or exit-only toll renders as that one plaza.
 */
export const formatPlazas = (row: TollTransactionRead): string => {
  const entry = row.entry_plaza?.trim();
  const exit = row.exit_plaza?.trim();
  if (entry && exit) return `${entry} → ${exit}`;
  return entry || exit || "—";
};

export { formatDate } from "@/shared/lib/format";
