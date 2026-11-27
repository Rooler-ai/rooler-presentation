"use client";

import { formatMoney } from "../lib/formatters";

export interface MoneySpreadCellProps {
  netAmount: string;
  retailAmount?: string | null;
  discountAmount?: string | null;
  currency: string;
}

/**
 * Carriers reconcile on the spread between the pump price and what they were
 * invoiced, so both are shown: net (what the driver gets charged) leads, retail
 * is struck through underneath with the discount as a green delta.
 */
export function MoneySpreadCell({
  netAmount,
  retailAmount,
  discountAmount,
  currency,
}: MoneySpreadCellProps) {
  const hasSpread =
    retailAmount !== null &&
    retailAmount !== undefined &&
    retailAmount !== "" &&
    Number(retailAmount) !== Number(netAmount);
  const discount = discountAmount ? Number(discountAmount) : 0;

  return (
    <div className="flex flex-col leading-tight">
      <span className="font-medium tabular-nums">{formatMoney(netAmount, currency)}</span>
      {hasSpread ? (
        <span className="text-xs tabular-nums text-label-tertiary">
          <s>{formatMoney(retailAmount, currency)}</s>
          {discount > 0 ? (
            <span className="ml-1 text-emerald-600 dark:text-emerald-400">
              −{formatMoney(discountAmount, currency)}
            </span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
