import type { ArInvoiceRead } from "@/shared/api/generated/models";
import {
  arDecimalApiStringToCents,
  centsToPositiveAmountInputString,
} from "@/shared/lib/ar-money-amount";

/**
 * Exact remaining balance for the paid-amount field: what the customer was
 * billed, minus what has come in. Uses string → bigint cents (no float).
 * Returns null when nothing is left to pay.
 *
 * The billed figure is `billed_total`, **not** `invoice_amount`. A billable
 * accessorial used to be summed into `invoice_amount`; it is now its own
 * `ArLoadFee` row and reaches the customer through `invoiced_fees_total`
 * (`invoice_amount + invoiced_fees_total = billed_total`). Filling from
 * `invoice_amount` therefore understates the balance by every fee on the
 * invoice — it would quietly short-pay the line.
 *
 * `invoiceAmount` / `lineAmount` are fallbacks for a read that didn't carry a
 * `billed_total`, in descending order of completeness.
 */
export const getRemainingPaidAmountInputFromAmounts = (
  billedTotal: string | null | undefined,
  amountReceived: string | null | undefined,
  invoiceAmount?: string | null,
  lineAmount?: string | null,
): string | null => {
  const billedSrc = billedTotal ?? invoiceAmount ?? lineAmount ?? "0";
  const receivedSrc = amountReceived ?? "0";
  const billedCents = arDecimalApiStringToCents(billedSrc);
  const receivedCents = arDecimalApiStringToCents(receivedSrc);
  const remaining = billedCents > receivedCents ? billedCents - receivedCents : 0n;
  if (remaining <= 0n) return null;
  return centsToPositiveAmountInputString(remaining);
};

export const getLoadRemainingPaidAmountInput = (load: ArInvoiceRead): string | null =>
  getRemainingPaidAmountInputFromAmounts(
    load.billed_total,
    load.amount_received,
    load.invoice_amount,
    load.line_amount,
  );
