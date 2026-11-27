import { PayKind } from "@/shared/api/generated/models";
import type {
  AppAccountingApResponsesSummariesFinancialTypeSummary as FinancialTypeSummary,
  PayLineRead,
} from "@/shared/api/generated/models";

import { formatApMoney } from "../lib/formatters";

export interface PayLineRow {
  id: string;
  uuid: string;
  /** What the pay is for. Replaces the old `category` enum; set at creation and
   * immutable afterwards (`PayLineUpdate` doesn't accept it). */
  financialType: FinancialTypeSummary | null;
  description: string | null;
  amount: string;
  /** Units the amount covers; null/empty = flat amount. */
  quantity: string | null;
  is_included: boolean;
  /**
   * Where the pay came from: `balance` (a disbursement or escrow return) or
   * `one_time` (ad-hoc). Accessories are NOT pay lines — separate table, separate
   * endpoints; the statement just renders them alongside.
   */
  kind: PayKind | null;
  balance_uuid: string | null;
  installment_uuid: string | null;
  /** Balance-kind context — the account being paid out names the line. */
  balanceTypeName: string | null;
  /** `balance − target_balance`, floored at 0 — what is left to pay out. */
  balanceRemaining: string | null;
  installmentNumber: number | null;
  installmentTotal: number | null;
  installmentIsLast: boolean;
  /** Null on an applied installment means committed but the money has not moved. */
  installmentRealizedAt: string | null;
}

export const mapPayLineToRow = (line: PayLineRead): PayLineRow => ({
  id: line.uuid,
  uuid: line.uuid,
  financialType: line.financial_type ?? null,
  description: line.description ?? null,
  amount: line.amount,
  quantity: line.quantity ?? null,
  is_included: line.is_included,
  kind: line.kind ?? null,
  balance_uuid: line.balance?.uuid ?? null,
  installment_uuid: line.installment?.uuid ?? null,
  balanceTypeName: line.balance?.financial_type?.name?.trim() ?? null,
  balanceRemaining: line.balance?.remaining ?? null,
  installmentNumber: line.installment?.installment_number ?? null,
  installmentTotal: line.installment?.total_installments ?? null,
  installmentIsLast: line.installment?.is_last ?? false,
  installmentRealizedAt: line.installment?.realized_at ?? null,
});

/** Lines the backend owns — seeded from an installment or a driver balance. */
export const isSystemManagedPayLine = (row: PayLineRow): boolean =>
  row.kind !== null && row.kind !== PayKind.one_time;

/** What names a pay line: its own type, else the account paying it out. */
export const payLineTypeLabel = (row: PayLineRow): string | null =>
  row.financialType?.name?.trim() || row.balanceTypeName || null;

/** "3 of 12 · $1,500 left" for a balance disbursement. */
export const payLineBalanceProgress = (row: PayLineRow): string | null => {
  if (row.kind !== PayKind.balance) return null;
  const parts: string[] = [];
  if (row.installmentNumber != null && row.installmentTotal != null) {
    parts.push(`${row.installmentNumber} of ${row.installmentTotal}`);
  }
  if (row.balanceRemaining != null && Number(row.balanceRemaining) > 0) {
    parts.push(`${formatApMoney(row.balanceRemaining)} left`);
  }
  if (row.installmentIsLast) parts.push("final");
  return parts.length ? parts.join(" · ") : null;
};
