import type { EmployeePayLine, PayCharge, PayChargeKind } from "@/shared/api/generated/models";
import { sumCents } from "@/shared/lib/money-cents";

import { balanceRoom } from "./line-form";

/**
 * What put a charge on the month — the backend's `PayChargeKind`: typed by
 * hand (`one_time`), an installment of one of the person's balances
 * (`balance`; one typed with a balance picked is that too), or a recurring
 * charge (`recurring`). A statement's page gives each its own tab, as a
 * driver's statement does: Charges, Balances, Recurring.
 */
export type { PayChargeKind };

/** What the split reads: the kind as it arrives, which may be one this build does not know. */
interface KindOf {
  kind?: string | null;
}

/**
 * Anything the backend does not name `balance` or `recurring` — `one_time`,
 * no kind at all, a kind added later — is an ordinary charge, so no charge is
 * left out of every tab.
 */
export const chargeKindOf = (charge: KindOf): PayChargeKind =>
  charge.kind === "balance" || charge.kind === "recurring" ? charge.kind : "one_time";

export const chargesOfKind = <T extends KindOf>(
  charges: readonly T[] | null | undefined,
  kind: PayChargeKind,
): T[] => (charges ?? []).filter((charge) => chargeKindOf(charge) === kind);

/**
 * The sum of the charges on screen, as a decimal string. `charge_total` on the
 * line counts every kind, so it cannot head one kind's list. Added in cents:
 * a sum of floats would drift.
 */
export const sumCharges = (charges: readonly Pick<PayCharge, "amount">[]): string =>
  (sumCents(...charges.map((charge) => charge.amount)) / 100).toFixed(2);

/**
 * Everything taken off a statement — its advances and its charges — as a
 * driver's "Deductions": gross − deductions = payout. The backend's
 * `total_deductions`, else the two added in cents.
 */
export const deductionsOf = (
  line: Pick<EmployeePayLine, "total_deductions" | "advance" | "charge_total">,
): string => line.total_deductions ?? (sumCents(line.advance, line.charge_total) / 100).toFixed(2);

/**
 * What an extra installment starts at when a balance is picked: the balance's
 * own installment, or what it still has room for when that is less. As a
 * person would type it (`"100"`, `"33.5"`); `""` when nothing is left.
 */
export const installmentDefaultAmount = (balance: {
  installment_amount: string;
  remaining_after_pending: string;
}): string => {
  const room = balanceRoom(balance);
  const installment = Number(balance.installment_amount);
  const amount =
    Number.isFinite(installment) && installment > 0 ? Math.min(installment, room) : room;
  return amount > 0 ? String(amount) : "";
};
