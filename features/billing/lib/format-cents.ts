import { formatMoney } from "@/shared/lib/format";

/** Minor-units (cents) amount from Stripe/billing responses → "$1,234.56". */
export const formatCents = (cents: number | null | undefined, currency?: string | null): string => {
  if (cents === null || cents === undefined) return "—";
  return formatMoney(cents / 100, currency ? { currency: currency.toUpperCase() } : undefined);
};
