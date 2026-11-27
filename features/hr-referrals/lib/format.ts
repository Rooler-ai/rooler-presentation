const DATETIME_FMT = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const CURRENCY_FMT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatReferralDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : DATETIME_FMT.format(d);
}

/** Backend sends bonus amounts as decimal strings. */
export function formatBonusAmount(amount: string | null | undefined): string {
  if (!amount) return "—";
  const n = Number(amount);
  return Number.isNaN(n) ? amount : CURRENCY_FMT.format(n);
}
