import { formatMoney } from "@/shared/lib/format";

/** USD money from a decimal string (the API returns `total`/`fee_value` as strings). */
export const formatInspectionMoney = formatMoney;

/** City + state joined for the Location column. */
export const formatLocation = (
  city: string | null | undefined,
  state: string | null | undefined,
): string => {
  const parts = [city, state].map((p) => p?.trim()).filter(Boolean);
  return parts.length ? parts.join(", ") : "—";
};
