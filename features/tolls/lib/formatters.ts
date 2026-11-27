import type { TollTransactionRead } from "@/shared/api/generated/models";

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export const formatMoney = (value: string | null | undefined, currency: string = "USD"): string => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  if (currency === "USD") return usdFormatter.format(num);
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(num);
};

import { formatDate } from "@/shared/lib/format";

export { formatDate, formatDateTime } from "@/shared/lib/format";

/** `TX-121` / `TX-121 (TX)` — agency plus the state that issued it. */
export const formatAgency = (toll: TollTransactionRead): string => {
  const name = toll.toll_agency?.trim() || toll.toll_agency_code?.trim();
  if (!name) return "—";
  const state = toll.toll_agency_state?.trim();
  return state ? `${name} (${state})` : name;
};

/**
 * The gantry pair a toll was recorded against. Open-road tolling posts a single
 * plaza, so an entry-only or exit-only toll renders as that one plaza.
 */
export const formatPlazas = (toll: TollTransactionRead): string => {
  const entry = toll.entry_plaza?.trim();
  const exit = toll.exit_plaza?.trim();
  if (entry && exit) return `${entry} → ${exit}`;
  return entry || exit || "—";
};

/** `ABC1234 (TX)` — the plate the provider billed, with its issuing state. */
export const formatPlate = (toll: TollTransactionRead): string => {
  const plate = toll.plate_number?.trim();
  if (!plate) return "—";
  const state = toll.plate_state?.trim();
  return state ? `${plate} (${state})` : plate;
};

/**
 * One line naming a toll for a dialog: amount, agency and the crossing's day
 * (the day an Assign by truck / driver resolves the company on).
 */
export const describeToll = (toll: TollTransactionRead): string => {
  const day = toll.exit_at ?? toll.entry_at ?? toll.post_date;
  const when = day ? ` on ${formatDate(day)}` : "";
  return `The ${formatMoney(toll.toll_charge, toll.currency)} toll at ${formatAgency(toll)}${when}`;
};
