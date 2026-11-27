"use client";

import { useState } from "react";
import { ArrowLeft, CalendarDays, Plus } from "lucide-react";

import { IconArrowNarrowLeft } from "@/shared/ui/icons";
import { Button } from "@/shared/ui/components/button";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { CompanyBadge, showErrorToast, showSuccessToast, useShowCompanyColumn } from "@/shared/ui";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  PayrollRunStatus,
  type ExportQuery,
  type PayrollRunStatus as PayrollRunStatusType,
} from "@/shared/api/generated/models";

import { usePayrollRunQuery, usePayrollRunTotalsQuery } from "../hooks/use-payroll-runs-query";
import {
  useDeletePayrollRunMutation,
  useTransitionPayrollRunMutation,
} from "../hooks/use-payroll-run-mutations";
import { formatApPeriod } from "../lib/formatters";
import { PAYROLL_RUN_STATUS_CONFIG } from "../model/status-config";
import { PayrollRunMoreMenu } from "./payroll-run-more-menu";
import { PayrollRunStatusActions } from "./payroll-run-status-actions";
import { PayrollRunSummaryCards } from "./payroll-run-summary-cards";
import { RunSettlementsTable } from "./run-settlements-table";
import { CreatePayrollRunView } from "./create-payroll-run-view";
import type { PayrollRunCreateMode } from "./payroll-runs-table";
import type { DriverPayrollLineRow } from "../model/driver-payroll-line";

export interface PayrollRunDetailViewProps {
  runUuid: string;
  onBack: () => void;
  /** Navigate away after the run is deleted. */
  onDeleted: () => void;
  /** Open a settlement's detail route. */
  onOpenSettlement: (row: DriverPayrollLineRow) => void;
  /** The statements table's "Export", supplied by the app layer via `useTableExport`. */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
}

export function PayrollRunDetailView({
  runUuid,
  onBack,
  onDeleted,
  onOpenSettlement,
  onExportAll,
  isExportDisabled,
}: PayrollRunDetailViewProps) {
  const { data: run, isLoading, isError } = usePayrollRunQuery(runUuid);
  const { data: totals } = usePayrollRunTotalsQuery(runUuid);

  // Breadcrumb: show the run number (PR-…) instead of the uuid segment.
  useBreadcrumbLabel(runUuid, run?.settlement_number || (run ? "Draft run" : undefined));

  const transitionMutation = useTransitionPayrollRunMutation();
  const deleteMutation = useDeletePayrollRunMutation();
  // "Add drivers" shows the very screen "New payroll run" is — same tabs,
  // Period pill, filters, columns and CTA — pointed at this run instead of a
  // new one. `null` = the run itself; a mode = the picker on that tab.
  const [pickerMode, setPickerMode] = useState<PayrollRunCreateMode | null>(null);
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  // Whose run this is earns a place only when the page spans several companies.
  const showCompany = useShowCompanyColumn();

  const handleTransition = (status: PayrollRunStatusType, paidOn?: string) => {
    transitionMutation.mutate(
      // `paid_on` only with "paid": the pay day (BAC-547 Part 6).
      { runUuid, data: paidOn ? { status, paid_on: paidOn } : { status } },
      {
        onSuccess: () =>
          showSuccessToast(`Run ${PAYROLL_RUN_STATUS_CONFIG[status].label.toLowerCase()}.`),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Status change was rejected.")),
      },
    );
  };

  const handleDelete = () => {
    deleteMutation.mutate(runUuid, {
      onSuccess: () => {
        showSuccessToast("Payroll run deleted.");
        onDeleted();
      },
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Could not delete the run.")),
    });
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  if (isError || !run) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
        <p className="text-sm text-muted-foreground">This payroll run could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to runs
        </Button>
      </div>
    );
  }

  const isPending = run.status === PayrollRunStatus.pending;

  if (pickerMode && isPending && canUpdate) {
    return (
      <CreatePayrollRunView
        mode={pickerMode}
        onModeChange={setPickerMode}
        target={{
          kind: "add-to-run",
          runUuid,
          runNumber: run.settlement_number ?? null,
          // A run is one company's: its pickers list only that company's
          // drivers / trips, whatever `?company=` says.
          companyUuid: run.company?.uuid ?? null,
          periodStart: run.period_start,
          periodEnd: run.period_end,
        }}
        onCreated={() => setPickerMode(null)}
        onCancel={() => setPickerMode(null)}
      />
    );
  }

  return (
    // The tenant shell pads every page by 16/24/32px, but this detail frame sits flush
    // against the content area (Figma 736:16415) with full-bleed section dividers and a
    // 16px inner inset. Cancel the shell's horizontal + top padding, re-applying 16px inside.
    // Sections stack at their natural height — the settlements table sizes to its content.
    <div className="-mx-4 -mt-4 flex min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6">
      {/* Header bar — back arrow, run number (+ its company under several
          companies), and lifecycle controls. The status
          is not repeated here: the action buttons on the right already say where
          the run is by what they offer. */}
      {/* 55px with its rule, as the sidebar's company row: the two lines meet. */}
      <div className="flex h-[55px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to payroll runs"
            className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-md text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label"
          >
            <IconArrowNarrowLeft className="size-6" />
          </button>
          <h1 className="truncate text-xl/8 font-medium text-label">
            {run.settlement_number ?? "Draft payroll run"}
          </h1>
          {showCompany ? <CompanyBadge company={run.company} className="ml-2" /> : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* The run's window, read-only — it is what every figure below is
              measured over, and the header is the one place it is always on
              screen. */}
          <span className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line px-3 text-sm text-label whitespace-nowrap">
            <CalendarDays className="size-4 shrink-0 text-label-secondary" aria-hidden />
            {formatApPeriod(run.period_start, run.period_end)}
          </span>

          {canUpdate ? (
            <PayrollRunStatusActions
              status={run.status}
              onSelect={handleTransition}
              unsettledCount={totals ? (totals.settlements_by_status?.unsettled ?? 0) : null}
              isPending={transitionMutation.isPending}
            />
          ) : null}

          {/* Walking the run back and deleting it — the heavier moves — behind "⋮". */}
          <PayrollRunMoreMenu
            status={run.status}
            onRetract={handleTransition}
            onDelete={handleDelete}
            isPending={transitionMutation.isPending || deleteMutation.isPending}
          />
        </div>
      </div>

      {/* Summary strip — grouped breakdown cards + headline figures. */}
      <div className="shrink-0 border-b border-line px-4 py-3">
        {totals ? (
          <PayrollRunSummaryCards totals={totals} />
        ) : (
          <Skeleton className="h-[92px] w-full" />
        )}
      </div>

      {/* Settlements table — sizes to its content (capped, scrolls when tall). */}
      <div className="flex flex-col px-4 pb-4">
        <RunSettlementsTable
          runUuid={runUuid}
          onOpenSettlement={onOpenSettlement}
          onExportAll={onExportAll}
          isExportDisabled={isExportDisabled}
          editable={isPending && canUpdate}
          toolbarAfterSettings={
            isPending && canUpdate ? (
              <Button
                size="sm"
                className="h-9 rounded-[10px]"
                onClick={() => setPickerMode("driver")}
              >
                <Plus className="mr-1.5 h-4 w-4" /> Add drivers
              </Button>
            ) : null
          }
        />
      </div>
    </div>
  );
}
