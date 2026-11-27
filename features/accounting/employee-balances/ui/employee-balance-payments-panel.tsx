import { formatDate, formatMoney } from "@/shared/lib/format";
import type {
  EmployeeBalancePayment,
  EmployeeBalanceScheduleEntry,
} from "@/shared/api/generated/models";
import { ScopedLink } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";

import { formatBalanceMonth } from "../lib/month";
import { sortBalancePayments } from "../model/employee-balance";

/** One installment raised for the balance: its month, statement and run, settled or not. */
function PaymentRow({
  payment,
  statementHref,
  runHref,
}: {
  payment: EmployeeBalancePayment;
  statementHref?: string | null;
  runHref?: string | null;
}) {
  const statementNumber = payment.statement_number?.trim();
  const runNumber = payment.pay_run?.settlement_number?.trim();
  return (
    <div className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
      <span className="w-20 shrink-0 text-sm tabular-nums text-label-secondary">
        {formatBalanceMonth(payment.month)}
      </span>
      <span className="w-28 shrink-0 text-sm font-medium tabular-nums">
        {formatMoney(payment.amount)}
      </span>
      <Badge
        variant="outline"
        className={`font-normal ${payment.settled ? "text-accent-green" : "text-accent-orange"}`}
      >
        {payment.settled ? "Settled" : "Pending"}
      </Badge>
      {/* Where it landed: the statement, and the pay run that statement is on. */}
      {statementNumber ? (
        statementHref ? (
          <ScopedLink
            href={statementHref}
            className="min-w-0 truncate text-xs font-medium text-primary hover:underline"
          >
            {statementNumber}
          </ScopedLink>
        ) : (
          <span className="min-w-0 truncate text-xs font-medium text-label">{statementNumber}</span>
        )
      ) : null}
      {runNumber ? (
        runHref ? (
          <ScopedLink
            href={runHref}
            className="min-w-0 truncate text-xs text-label-tertiary hover:text-primary hover:underline"
          >
            Run {runNumber}
          </ScopedLink>
        ) : (
          <span className="min-w-0 truncate text-xs text-label-tertiary">Run {runNumber}</span>
        )
      ) : null}
      <span className="ml-auto shrink-0 text-xs text-label-tertiary">
        {payment.settled
          ? payment.paid_on
            ? `Paid ${formatDate(payment.paid_on)}`
            : "Settled"
          : "Not settled"}
      </span>
    </div>
  );
}

export interface EmployeeBalancePaymentsPanelProps {
  payments: readonly EmployeeBalancePayment[] | null | undefined;
  /**
   * App-relative address of an installment's statement, supplied by the app
   * layer (the statement page belongs to another feature); without it the
   * statement number is plain text.
   */
  statementHref?: (payment: EmployeeBalancePayment) => string | null;
  /** The same for the pay run the statement is on; without it the run number is plain text. */
  runHref?: (payment: EmployeeBalancePayment) => string | null;
}

/**
 * Every installment raised for a balance. An installment comes off the balance
 * when its statement is settled; until then it is what the balance shows as
 * pending. Read-only: an installment is changed on its statement.
 */
export function EmployeeBalancePaymentsPanel({
  payments,
  statementHref,
  runHref,
}: EmployeeBalancePaymentsPanelProps) {
  const rows = sortBalancePayments(payments);
  return (
    <section className="overflow-hidden rounded-xl border border-line">
      <header className="flex items-center justify-between border-b border-line bg-surface-secondary px-4 py-2.5">
        <h3 className="text-sm font-medium text-label">Payments</h3>
        {rows.length ? (
          <span className="text-xs tabular-nums text-label-tertiary">{rows.length} raised</span>
        ) : null}
      </header>

      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-label-secondary">
          No installments yet — one is raised when the employee&apos;s month joins a payroll run.
        </p>
      ) : (
        <div className="max-h-72 overflow-y-auto">
          {rows.map((payment) => (
            <PaymentRow
              key={payment.uuid}
              payment={payment}
              statementHref={statementHref?.(payment)}
              runHref={runHref?.(payment)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export interface EmployeeBalanceSchedulePanelProps {
  schedule: readonly EmployeeBalanceScheduleEntry[] | null | undefined;
  /** A closed balance takes nothing more — the empty state says so. */
  isOpen: boolean;
}

/** The months still to come, as the backend computes them from what is left. */
export function EmployeeBalanceSchedulePanel({
  schedule,
  isOpen,
}: EmployeeBalanceSchedulePanelProps) {
  const rows = schedule ?? [];
  return (
    <section className="overflow-hidden rounded-xl border border-line">
      <header className="flex items-center justify-between border-b border-line bg-surface-secondary px-4 py-2.5">
        <h3 className="text-sm font-medium text-label">Schedule</h3>
        {rows.length ? (
          <span className="text-xs tabular-nums text-label-tertiary">{rows.length} planned</span>
        ) : null}
      </header>

      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-label-secondary">
          {isOpen
            ? "No months still to come."
            : "This balance is closed — no more installments are taken."}
        </p>
      ) : (
        <div className="max-h-72 overflow-y-auto">
          {rows.map((entry, index) => (
            <div
              key={`${entry.month}-${index}`}
              className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0"
            >
              <span className="w-20 shrink-0 text-sm tabular-nums text-label-secondary">
                {formatBalanceMonth(entry.month)}
              </span>
              <span className="w-28 shrink-0 text-sm font-medium tabular-nums">
                {formatMoney(entry.amount)}
              </span>
              <span className="ml-auto shrink-0 text-xs text-label-tertiary">Not raised yet</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
