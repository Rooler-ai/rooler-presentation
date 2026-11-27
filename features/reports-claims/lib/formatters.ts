const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** Decimal-string / number money → "$1,234.56" (— when missing/invalid). */
export const formatMoney = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? usdFormatter.format(parsed) : "—";
};

export { formatDate } from "@/shared/lib/format";
