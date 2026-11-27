import type {
  BalanceRead,
  BalanceStatus,
  DriverWithBalances,
  VendorWithBalances,
} from "@/shared/api/generated/models";

/** Who can hold a `Balance` — exactly one of `driver` / `vendor` is set on the record. */
export type BalanceOwnerKind = "driver" | "vendor";

/**
 * Who owes whom, read off the sign of the balance.
 *
 * `direction` is gone — it was a second declaration of what the sign already
 * says, and the two could disagree. Positive means the holder (driver or
 * vendor) owes the company (a loan or advance); negative means the company is
 * holding the holder's money (an escrow).
 */
export const balanceOwedBy = (
  balance: string | number | null | undefined,
): "holder" | "company" | null => {
  const amount = Number(balance);
  if (!Number.isFinite(amount) || amount === 0) return null;
  return amount > 0 ? "holder" : "company";
};

/** "Driver owes" / "Vendor owes" / "Company holds" / "Settled" for a signed balance. */
export const formatBalanceOwner = (
  balance: string | number | null | undefined,
  ownerKind: BalanceOwnerKind,
): string => {
  const owed = balanceOwedBy(balance);
  if (owed === "holder") return ownerKind === "driver" ? "Driver owes" : "Vendor owes";
  if (owed === "company") return "Company holds";
  return "Settled";
};

/** Flat row for the balances table — carries every balance field. */
export interface BalanceRow {
  id: string;
  uuid: string;
  /** Which of driver/vendor holds this account. */
  ownerKind: BalanceOwnerKind;
  ownerUuid: string;
  ownerName: string;
  /** Financial type uuid — a `FinancialType` with category `balance`. */
  balanceTypeUuid: string;
  /** Its display name, e.g. "Truck Loan". Replaces the old `balance_type` enum. */
  balanceType: string;
  description: string | null;
  totalInstallments: number | null;
  installmentsApplied: number;
  installmentAmount: string | null;
  /**
   * Signed balance the account opened at. Not derivable from the others: the
   * opening seeds `total_debited`/`total_credited` and later movements
   * accumulate into the same two, so an account that opened holding $2,500 and
   * returned it is identical to one that opened empty, collected it and
   * returned it.
   */
  openingBalance: string | null;
  /** Signed balance this account is headed for; 0 (the default) means pay it to nothing. */
  targetBalance: string | null;
  /**
   * Does the money go back to them at the end? An escrow and an overpaid loan
   * are the same negative number; this is the only thing that separates them.
   */
  isRefundable: boolean;
  /** Display figures — always positive, so no sign arithmetic in the UI. */
  openingAmount: string;
  targetAmount: string;
  /** How much is still to move, either way. */
  remainingAmount: string;
  /** True when what remains goes back TO the holder rather than being collected. */
  isReturning: boolean;
  totalDebited: string;
  totalCredited: string;
  balance: string;
  status: BalanceStatus;
  openedAt: string | null;
  closedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export const mapBalanceToRow = (b: BalanceRead): BalanceRow => {
  const ownerKind: BalanceOwnerKind = b.driver ? "driver" : "vendor";
  return {
    id: b.uuid,
    uuid: b.uuid,
    ownerKind,
    ownerUuid: b.driver?.uuid ?? b.vendor?.uuid ?? "",
    ownerName: b.driver?.full_name ?? b.vendor?.name ?? "—",
    balanceTypeUuid: b.financial_type.uuid,
    balanceType: b.financial_type.name,
    description: b.description ?? null,
    totalInstallments: b.total_installments ?? null,
    installmentsApplied: b.installments_applied ?? 0,
    installmentAmount: b.installment_amount ?? null,
    openingBalance: b.opening_balance ?? null,
    targetBalance: b.target_balance ?? null,
    isRefundable: b.is_refundable === true,
    openingAmount: b.opening_amount,
    targetAmount: b.target_amount,
    remainingAmount: b.remaining_amount,
    isReturning: b.is_returning === true,
    totalDebited: b.total_debited,
    totalCredited: b.total_credited,
    balance: b.balance,
    status: b.status,
    openedAt: b.opened_at ?? null,
    closedAt: b.closed_at ?? null,
    notes: b.notes ?? null,
    createdAt: b.created_at,
    updatedAt: b.updated_at,
  };
};

/** Flat row for the per-driver aggregated balances table (`GET /balances/drivers`). */
export interface DriverWithBalancesRow {
  id: string;
  driverUuid: string;
  driverName: string;
  receivable: string;
  payable: string;
  netPosition: string;
  balancesCount: number;
}

export const mapDriverWithBalancesToRow = (d: DriverWithBalances): DriverWithBalancesRow => ({
  id: d.driver?.uuid ?? "",
  driverUuid: d.driver?.uuid ?? "",
  driverName: d.driver?.full_name ?? "—",
  receivable: d.receivable,
  payable: d.payable,
  netPosition: d.net_position,
  balancesCount: d.balances_count,
});

/** Flat row for the per-vendor aggregated balances table (`GET /balances/vendors`
 * — the vendor twin of `DriverWithBalancesRow`, field for field). */
export interface VendorWithBalancesRow {
  id: string;
  vendorUuid: string;
  vendorName: string;
  receivable: string;
  payable: string;
  netPosition: string;
  balancesCount: number;
}

export const mapVendorWithBalancesToRow = (v: VendorWithBalances): VendorWithBalancesRow => ({
  id: v.vendor?.uuid ?? "",
  vendorUuid: v.vendor?.uuid ?? "",
  vendorName: v.vendor?.name ?? "—",
  receivable: v.receivable,
  payable: v.payable,
  netPosition: v.net_position,
  balancesCount: v.balances_count,
});
