const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatMoney = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isNaN(num) ? value : usdFormatter.format(num);
};

export { formatDate } from "@/shared/lib/format";
