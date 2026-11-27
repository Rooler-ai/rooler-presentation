import { payTypeHasCommission, payTypeHasSalary } from "@/entities/employee";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatMoney } from "@/shared/lib/format";

/** One row of the sum: a label and a right-aligned figure. */
function SumRow({
  label,
  value,
  hint,
  strong = false,
  negative = false,
}: {
  label: string;
  value: string;
  hint?: string;
  strong?: boolean;
  negative?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={cn("text-sm", strong ? "font-medium text-label" : "text-label-secondary")}>
        {label}
        {hint ? <span className="ml-1.5 text-xs text-label-tertiary">{hint}</span> : null}
      </span>
      <span
        className={cn(
          "tabular-nums",
          strong ? "text-base font-semibold" : "text-sm font-medium",
          negative ? "text-status-red" : "text-label",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * A month's sum from its parts down to the net: salary, commission, extra pay,
 * gross, less advances and charges, and what the month costs the company.
 */
export function LineSum({ line }: { line: EmployeePayLine }) {
  const hasSalary = payTypeHasSalary(line.pay_type);
  const hasCommission = payTypeHasCommission(line.pay_type);
  const net = Number(line.net);

  return (
    <section className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-card p-3">
      {hasSalary ? <SumRow label="Salary" value={formatMoney(line.salary_amount)} /> : null}
      {hasCommission ? (
        <SumRow
          label="Commission"
          hint={line.commission_overridden ? "typed" : undefined}
          value={formatMoney(line.commission_amount)}
        />
      ) : null}
      <SumRow label="Extra pay" value={formatMoney(line.bonus)} />
      <div className="my-1 h-px bg-line" />
      <SumRow label="Gross" value={formatMoney(line.gross_pay)} strong />
      <SumRow label="Advances" value={`− ${formatMoney(line.advance)}`} />
      <SumRow label="Charges" value={`− ${formatMoney(line.charge_total)}`} />
      <div className="my-1 h-px bg-line" />
      <SumRow
        label={line.paid ? "Net paid" : "Net to pay"}
        value={formatMoney(line.net)}
        strong
        negative={net < 0}
      />
      {net < 0 ? (
        <p className="text-xs text-status-red">
          The advances and charges are larger than the pay for this month.
        </p>
      ) : null}
      <SumRow label="Cost to the company" value={formatMoney(line.cost)} />
    </section>
  );
}
