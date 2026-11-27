"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
} from "@/shared/ui";
import {
  QueryFilterButton,
  activeFieldCount,
  QueryFilterError,
  QueryFilterPanel,
  rulesToFiltersParam,
  useQueryConfig,
  scopeReferenceField,
  type FilterRule,
} from "@/shared/ui/query-filters";
import { FINANCIAL_TYPE_FIELD, financialTypeRefScope } from "@/shared/lib/financial-type-scope";
import { accountingApV2PayLinesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-pay-lines/accounting-—-ap-v2-pay-lines";

import { useDeletePayLineMutation, usePayLinesQuery } from "../../hooks/use-pay-lines";
import { useDriverPayrollLineTotalsQuery } from "../../hooks/use-driver-payroll-lines-query";
import type { PayLineRow } from "../../model/pay-line";
import { PayLineFormDialog } from "./pay-line-form-dialog";
import { getPayLineColumns } from "./pay-lines-columns";
import type { SettlementLineSectionProps } from "./types";

/**
 * Pay lines on a settlement (bonus / reimbursement / other). Add/edit/delete
 * are gated behind `editable` (true only on an unsettled settlement of a draft
 * run). Mutations live in `hooks/use-pay-lines.ts`; the form is
 * `pay-line-form-dialog.tsx`.
 */
export function PayLinesSection({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  editable,
  heading,
  uncapped = false,
}: SettlementLineSectionProps) {
  const { data: rawQueryConfig, isLoading: isConfigLoading } = useQueryConfig(
    `ap-pay-lines:${dplUuid}`,
    () => accountingApV2PayLinesQueryConfig(),
  );
  // The picker behind `financial_type.uuid` searches one table holding every
  // category, so this board says it means the pay types.
  const queryConfig = useMemo(
    () => scopeReferenceField(rawQueryConfig, FINANCIAL_TYPE_FIELD, financialTypeRefScope("pay")),
    [rawQueryConfig],
  );
  const [rules, setRules] = useState<FilterRule[]>([]);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
  } = usePayLinesQuery(dplUuid, filters);
  const deleteMutation = useDeletePayLineMutation();

  const [dialog, setDialog] = useState<{ open: boolean; line: PayLineRow | null }>({
    open: false,
    line: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<PayLineRow | null>(null);

  const openCreate = () => setDialog({ open: true, line: null });

  // One shared query key across the four sections, so React Query fetches the
  // settlement totals once and every totals row reads the same figures.
  const { data: totals } = useDriverPayrollLineTotalsQuery(dplUuid);

  const columns = useMemo(
    () =>
      getPayLineColumns({
        editable,
        onEdit: (line) => setDialog({ open: true, line }),
        onDelete: setDeleteTarget,
        totals,
      }),
    [editable, totals],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({
        dplUuid,
        payrollRunUuid,
        lineUuid: deleteTarget.uuid,
      });
      showSuccessToast("Pay line removed.");
      setDeleteTarget(null);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <>
      <div className={cn("flex min-h-[140px] flex-col", !uncapped && "max-h-[min(420px,45vh)]")}>
        <DataGridTable
          tableId={`ap-pay-lines-${dplUuid}`}
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isLoading}
          toolbarVariant="bar"
          renderToolbarLeft={heading ? () => heading : undefined}
          autoHeight={uncapped}
          renderToolbarAfterSettings={
            editable ? (
              <Button size="sm" className="h-9 rounded-[10px]" onClick={openCreate}>
                <Plus className="mr-1.5 h-4 w-4" /> Add pay line
              </Button>
            ) : undefined
          }
          compactLayout
          flushToolbar
          virtualized={false}
          estimatedRowHeight={40}
          enableUserColumnPinLeft={false}
          enableUserColumnPinRight={false}
          renderToolbarEnd={
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
          }
          renderBeforeBody={
            <>
              <QueryFilterError
                isError={isListError}
                error={listError}
                fallback="Failed to load this list"
                onRetry={() => void refetchList()}
                isRetrying={isListFetching}
              />
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                open={filtersOpen}
              />
            </>
          }
        />
      </div>

      {editable ? (
        <>
          <PayLineFormDialog
            open={dialog.open}
            onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
            dplUuid={dplUuid}
            driverUuid={driverUuid}
            payrollRunUuid={payrollRunUuid}
            line={dialog.line}
          />

          <ConfirmDialog
            open={deleteTarget !== null}
            onOpenChange={(open) => {
              if (!open) setDeleteTarget(null);
            }}
            title="Delete this pay line?"
            description={
              <>
                This removes the{" "}
                <span className="font-medium text-foreground">
                  {deleteTarget?.financialType?.name ?? ""}
                </span>{" "}
                pay line from the settlement. This action cannot be undone.
              </>
            }
            confirmLabel="Delete"
            pendingLabel="Deleting…"
            isPending={deleteMutation.isPending}
            onConfirm={() => void handleConfirmDelete()}
          />
        </>
      ) : null}
    </>
  );
}
