"use client";

import { useState } from "react";

import {
  RecurringChargeFormDialog,
  formatChargedPerRate,
  formatDate,
  formatMoney,
  isPerMileCharge,
  titleCase,
  useInfiniteRecurringChargesQuery,
  type RecurringChargeRow,
} from "@/features/accounting/recurring-charges";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowNarrowRight, IconEdit02 } from "@/shared/ui/icons";

export type DriverChargesSectionProps = {
  driverUuid: string;
};

/**
 * One charge per card (Figma 1305:95029): the deduction's type over its
 * frequency, the amount on the right, then a ruled row with the effective
 * window and the pencil that reopens the charge for editing.
 */
function ChargeCard({ row, onEdit }: { row: RecurringChargeRow; onEdit: () => void }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm leading-5 font-medium text-label">
            {row.financial_type_name}
          </p>
          <p className="truncate text-xs leading-4 text-label-secondary">
            {/* A per-mile charge is on every statement: it has no frequency. */}
            {isPerMileCharge(row.charged_per) ? "Every statement" : titleCase(row.frequency)}
            {row.description ? ` · ${row.description}` : null}
          </p>
        </div>
        <span className="shrink-0 text-sm leading-5 font-medium text-label">
          {isPerMileCharge(row.charged_per)
            ? formatChargedPerRate(row.rate, row.charged_per)
            : formatMoney(row.amount)}
        </span>
      </div>

      <div className="my-2 h-px bg-line" aria-hidden />

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-sm leading-5 text-label">
          <span className="truncate">{formatDate(row.effective_from)}</span>
          <IconArrowNarrowRight className="size-4 shrink-0 text-label-secondary" aria-label="to" />
          <span className="truncate">{formatDate(row.effective_to)}</span>
        </div>
        <Can permission={PERMISSIONS.AP_PAYROLL_UPDATE}>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit the ${row.financial_type_name} charge`}
            className="shrink-0 cursor-pointer text-label transition-opacity hover:opacity-70"
          >
            <IconEdit02 className="size-5" />
          </button>
        </Can>
      </div>
    </div>
  );
}

/**
 * The driver's recurring deductions, scoped to the driver the wizard just
 * created. Charges are their own records — created straight away rather than
 * staged with the contract — so the list reflects the server the moment one is
 * added or edited.
 */
export function DriverChargesSection({ driverUuid }: DriverChargesSectionProps) {
  const [addOpen, setAddOpen] = useState(false);
  // Survives the dialog's close animation on purpose — clearing it with `open`
  // would blank the form mid-exit.
  const [editing, setEditing] = useState<RecurringChargeRow | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const { rows, isLoading, refetch } = useInfiniteRecurringChargesQuery({
    filters: JSON.stringify({ "driver.uuid": { $eq: driverUuid } }),
    limit: 50,
  });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <span className="text-base leading-5 font-semibold text-label">Driver charges</span>
        <span className="h-px flex-1 bg-line" aria-hidden />
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-1">
          <Skeleton className="h-[98px] rounded-xl" />
          <Skeleton className="h-[98px] rounded-xl" />
        </div>
      ) : rows.length === 0 ? (
        <div className="flex min-h-[100px] items-center justify-center rounded-xl border border-line bg-surface px-3 text-sm font-medium text-label-secondary">
          No driver charges found
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {rows.map((row) => (
            <ChargeCard
              key={row.uuid}
              row={row}
              onEdit={() => {
                setEditing(row);
                setEditOpen(true);
              }}
            />
          ))}
        </div>
      )}

      <Can permission={PERMISSIONS.AP_PAYROLL_CREATE}>
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => setAddOpen(true)}
            className="h-9 w-[120px] cursor-pointer rounded-[10px] border-line text-primary shadow-none hover:text-primary"
          >
            Add charge
          </Button>
        </div>
      </Can>

      <RecurringChargeFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        driverUuid={driverUuid}
        onSaved={() => void refetch()}
      />

      <RecurringChargeFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        deduction={editing}
        onSaved={() => void refetch()}
      />
    </div>
  );
}
