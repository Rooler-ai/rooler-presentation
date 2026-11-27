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

export const formatGallons = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  return `${num.toLocaleString("en-US", { maximumFractionDigits: 2 })} gal`;
};

export { formatDate, formatDateTime } from "@/shared/lib/format";
