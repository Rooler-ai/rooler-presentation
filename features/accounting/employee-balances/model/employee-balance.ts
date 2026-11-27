import type {
  CompanySummary,
  EmployeeBalancePayment,
  EmployeeBalanceRead,
} from "@/shared/api/generated/models";

/** The API types `status` as a string; these are its two values. */
export type EmployeeBalanceStatus = "open" | "closed";

/** Anything that is not `closed` reads as open — the state a balance is created in. */
export const employeeBalanceStatus = (status: string | null | undefined): EmployeeBalanceStatus =>
  status === "closed" ? "closed" : "open";

export const isEmployeeBalanceOpen = (balance: { status: string }): boolean =>
  employeeBalanceStatus(balance.status) === "open";

/**
 * A closed balance can be reopened only while something is still owed — the
 * backend answers `409 paid_off` otherwise, so the action is not offered.
 */
export const canReopenEmployeeBalance = (balance: { status: string; balance: string }): boolean => {
  if (isEmployeeBalanceOpen(balance)) return false;
  const left = Number(balance.balance);
  return Number.isFinite(left) && left > 0;
};

/**
 * A balance can be deleted only while nothing has come off it. An installment
 * on a settled statement makes the backend answer `409 has_payments`, so
 * Delete is offered only at a credited total of zero — past that the way out
 * is Close.
 */
export const canDeleteEmployeeBalance = (balance: { total_credited: string }): boolean => {
  const credited = Number(balance.total_credited);
  return Number.isFinite(credited) && credited === 0;
};

/**
 * Nobody changes their own pay: a balance of the signed-in person is read-only
 * to them (the backend answers `403 self_pay`). The balance carries no
 * `can_edit` of its own, so the person is recognised by the user uuid.
 */
export const isOwnEmployeeBalance = (
  employeeUuid: string | null | undefined,
  viewerUuid: string | null | undefined,
): boolean => Boolean(employeeUuid) && Boolean(viewerUuid) && employeeUuid === viewerUuid;

/** Flat row for the employee balances table. */
export interface EmployeeBalanceRow {
  id: string;
  uuid: string;
  employeeUuid: string | null;
  employeeName: string;
  company: CompanySummary;
  description: string;
  /** The sum the balance was opened for. */
  openingBalance: string;
  installmentAmount: string;
  /** Installments on settled statements — what has come off. */
  totalCredited: string;
  /** What is still owed; moves when a statement is settled. */
  balance: string;
  /** Installments on statements not settled yet. */
  pending: string;
  /** Months still to come after the pending ones. */
  installmentsLeft: number;
  status: EmployeeBalanceStatus;
  /** True = the company handed the money over; it is on the ledger. */
  paidOut: boolean;
  openedOn: string;
  closedAt: string | null;
  createdAt: string;
}

export const mapEmployeeBalanceToRow = (b: EmployeeBalanceRead): EmployeeBalanceRow => ({
  id: b.uuid,
  uuid: b.uuid,
  employeeUuid: b.employee?.uuid ?? null,
  employeeName: b.employee?.full_name?.trim() || "—",
  company: b.company,
  description: b.description,
  openingBalance: b.opening_balance,
  installmentAmount: b.installment_amount,
  totalCredited: b.total_credited,
  balance: b.balance,
  pending: b.pending,
  installmentsLeft: b.installments_left,
  status: employeeBalanceStatus(b.status),
  paidOut: b.paid_out === true,
  openedOn: b.opened_on,
  closedAt: b.closed_at ?? null,
  createdAt: b.created_at,
});

/** "3 months left" / "1 month left" / "—" when nothing is still to come. */
export const formatInstallmentsLeft = (count: number | null | undefined): string => {
  if (!count || count <= 0) return "—";
  return `${count} ${count === 1 ? "month" : "months"} left`;
};

/** Payments in the order they were raised: by month, oldest first. */
export const sortBalancePayments = (
  payments: readonly EmployeeBalancePayment[] | null | undefined,
): EmployeeBalancePayment[] => [...(payments ?? [])].sort((a, b) => a.month.localeCompare(b.month));
