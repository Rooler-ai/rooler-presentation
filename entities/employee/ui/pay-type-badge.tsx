import { cn } from "@/shared/lib/cn";

import { employeePayTypeLabel } from "../lib/pay-type";

/** The pay type as a quiet pill — the same on contracts, the pay sheet and the Employees list. */
export function EmployeePayTypeBadge({
  payType,
  className,
}: {
  payType: string | null | undefined;
  className?: string;
}) {
  if (!payType) return <span className="text-sm text-label-tertiary">—</span>;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-line bg-surface-secondary px-2.5 py-0.5 text-xs font-medium text-label",
        className,
      )}
    >
      {employeePayTypeLabel(payType)}
    </span>
  );
}
