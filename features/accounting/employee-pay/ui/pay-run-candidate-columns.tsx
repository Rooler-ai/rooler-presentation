import {
  EMPLOYEE_PAY_TYPE_LABELS,
  isManualBasis,
  payTypeHasCommission,
  payTypeHasSalary,
} from "@/entities/employee";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatMoney, titleCase } from "@/shared/lib/format";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

const Money = ({
  value,
  strong = false,
  negative = false,
  muted = false,
}: {
  value: string;
  strong?: boolean;
  negative?: boolean;
  muted?: boolean;
}) => (
  <span
    className={cn(
      "block text-sm tabular-nums",
      strong && "font-medium",
      negative ? "text-status-red" : muted ? "text-label-tertiary" : "text-label",
    )}
  >
    {formatMoney(value)}
  </span>
);

/** A zero in a column of mostly-zeros reads as noise — it is dimmed, not hidden. */
const isZero = (value: string): boolean => Number(value) === 0;

/** A figure the line's pay type does not have — every pay type is listed together. */
const NotApplicable = () => <span className="text-sm text-label-tertiary">—</span>;

/**
 * The columns of the "New pay run" picker — a person's month before it is on a
 * run (the backend's suggested set): name, role, team, pay type, then Salary
 * (fixed, hybrid), Counted + Commission (commission, hybrid), Bonus, Gross,
 * Advance, Charge, Net. A cell the line's own pay type has no figure for is a
 * dash.
 *
 * No column carries an accessor: the picker's order is the server's, and a
 * tick is the only action on a row.
 */
export const payRunCandidateColumns: ColumnDef<EmployeePayLine>[] = [
  {
    id: "employee",
    header: "Employee",
    cell: ({ row }) => (
      <span className="text-sm font-medium">{row.original.employee.full_name || "—"}</span>
    ),
    size: 200,
    minSize: 160,
  },
  {
    id: "role",
    header: "Role",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">
        {row.original.employee.role?.name ? titleCase(row.original.employee.role.name) : "—"}
      </span>
    ),
    size: 130,
    minSize: 100,
  },
  {
    id: "team",
    header: "Team",
    cell: ({ row }) => {
      const teams = row.original.employee.teams ?? [];
      const [first, ...rest] = teams;
      return (
        <span className="text-sm text-label-secondary" title={teams.map((t) => t.name).join(", ")}>
          {first ? `${first.name}${rest.length ? ` +${rest.length}` : ""}` : "—"}
        </span>
      );
    },
    size: 140,
    minSize: 100,
  },
  {
    id: "pay_type",
    header: "Pay type",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">
        {EMPLOYEE_PAY_TYPE_LABELS[row.original.pay_type] ?? "—"}
      </span>
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "salary",
    header: "Salary",
    cell: ({ row }) =>
      !payTypeHasSalary(row.original.pay_type) ? (
        <NotApplicable />
      ) : (
        <div className="flex flex-col items-start">
          <Money value={row.original.salary_amount} />
          {row.original.prorated &&
          row.original.days_covered != null &&
          row.original.days_in_month != null ? (
            <span className="text-xs text-label-tertiary">
              {row.original.days_covered} of {row.original.days_in_month} days
            </span>
          ) : null}
        </div>
      ),
    size: 120,
    minSize: 100,
  },
  {
    // Loads for a dispatcher, hired drivers for a recruiter — whatever the
    // contract's basis counts; a typed commission counts nothing.
    id: "counted",
    header: "Counted",
    cell: ({ row }) => {
      const line = row.original;
      if (!payTypeHasCommission(line.pay_type) || isManualBasis(line.commission_basis)) {
        return <NotApplicable />;
      }
      return (
        <span className="text-sm text-label tabular-nums">
          {line.units_count ?? line.loads_count}
        </span>
      );
    },
    size: 130,
    minSize: 120,
  },
  {
    id: "commission",
    header: "Commission",
    cell: ({ row }) =>
      !payTypeHasCommission(row.original.pay_type) ? (
        <NotApplicable />
      ) : (
        <div className="flex flex-col items-start">
          <Money
            value={row.original.commission_amount}
            muted={isZero(row.original.commission_amount)}
          />
          {row.original.commission_overridden ? (
            <span className="text-xs text-label-tertiary">typed</span>
          ) : null}
        </div>
      ),
    size: 150,
    minSize: 130,
  },
  {
    id: "bonus",
    header: "Extra pay",
    cell: ({ row }) => <Money value={row.original.bonus} muted={isZero(row.original.bonus)} />,
    size: 110,
    minSize: 90,
  },
  {
    id: "gross",
    header: "Gross",
    cell: ({ row }) => <Money value={row.original.gross_pay} />,
    size: 120,
    minSize: 100,
  },
  {
    id: "advance",
    header: "Advance",
    cell: ({ row }) => <Money value={row.original.advance} muted={isZero(row.original.advance)} />,
    size: 110,
    minSize: 90,
  },
  {
    id: "charge",
    header: "Charge",
    cell: ({ row }) => (
      <Money value={row.original.charge_total} muted={isZero(row.original.charge_total)} />
    ),
    size: 110,
    minSize: 90,
  },
  {
    id: "net",
    header: "Net",
    cell: ({ row }) => (
      <Money value={row.original.net} strong negative={Number(row.original.net) < 0} />
    ),
    size: 120,
    minSize: 100,
  },
];
