const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** `InventoryAssetRead.amount` has no currency field — always USD. */
export const formatAmount = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  return usdFormatter.format(num);
};

export { formatDate, formatDateTime } from "@/shared/lib/format";
