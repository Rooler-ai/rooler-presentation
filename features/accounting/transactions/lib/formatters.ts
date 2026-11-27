import type { AppAccountingLedgerResponsesLedgerTransactionSummary as TransactionSummary } from "@/shared/api/generated/models";

import { DIRECTION_LABELS } from "./transaction-form.schema";

export { formatDate } from "@/shared/lib/format";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export const formatAmount = (value: TransactionSummary["amount"]): string => {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  return Number.isNaN(amount) ? "—" : currencyFormatter.format(amount);
};

/** Direction label — falls back to the raw value if unknown to the form. */
export const formatDirection = (value: TransactionSummary["direction"]): string =>
  value ? (DIRECTION_LABELS[value] ?? value) : "—";
