"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { ChargeKind } from "@/shared/api/generated/models";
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
import { accountingApV2ChargeLinesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-charge-lines/accounting-—-ap-v2-charge-lines";

import {
  useChargeLinesByKindQuery,
  useDeleteChargeLineMutation,
} from "../../hooks/use-charge-lines";
import type { ChargeLineRow } from "../../model/charge-line";
import { ChargeLineFormDialog } from "./charge-line-form-dialog";
import { getChargeLineColumns } from "./charge-lines-columns";
import type { SettlementLineSectionProps } from "./types";

/**
 * Charge lines on a settlement (money charged FROM the driver). Add/edit/delete
 * are gated behind `editable` (true only on an unsettled settlement of a draft
 * run). Mutations live in `hooks/use-charge-lines.ts`; the form is
 * `charge-line-form-dialog.tsx`.
 */
export function ChargeLinesSection({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  editable,
  heading,
  uncapped = false,
}: SettlementLineSectionProps) {
  const { data: rawQueryConfig, isLoading: isConfigLoading } = useQueryConfig(
    `ap-charge-lines:${dplUuid}`,
    () => accountingApV2ChargeLinesQueryConfig(),
  );
  // The picker behind `financial_type.uuid` searches one table holding every
  // category, so this board says it means the deduction types.
  const queryConfig = useMemo(
    () =>
      scopeReferenceField(rawQueryConfig, FINANCIAL_TYPE_FIELD, financialTypeRefScope("deduction")),
    [rawQueryConfig],
  );
  const [rules, setRules] = useState<FilterRule[]>([]);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Ad-hoc charges only. Recurring templates and balance installments each have
  // their own tab, asked for by `kind` rather than sliced out of one response.
  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
  } = useChargeLinesByKindQuery(dplUuid, ChargeKind.one_time, filters);
  const deleteMutation = useDeleteChargeLineMutation();

  const [dialog, setDialog] = useState<{ open: boolean; line: ChargeLineRow | null }>({
    open: false,
    line: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<ChargeLineRow | null>(null);

  const openCreate = () => setDialog({ open: true, line: null });

  // Sum of the rows on screen — the settlement's `total_deductions` also counts
  // the recurring-seeded lines, so it cannot label this subset.
  // "$0.00" for an empty list, not a blank cell — the totals row of every table
  // in the Summary tab reads the same way, and a blank row looks broken.
  const total = useMemo(
    () => rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0).toFixed(2),
    [rows],
  );

  const columns = useMemo(
    () =>
      getChargeLineColumns({
        editable,
        onEdit: (line) => setDialog({ open: true, line }),
        onDelete: setDeleteTarget,
        total,
      }),
    [editable, total],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({
        dplUuid,
        payrollRunUuid,
        lineUuid: deleteTarget.uuid,
      });
      showSuccessToast("Charge removed.");
      setDeleteTarget(null);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <>
      <div className={cn("flex min-h-[140px] flex-col", !uncapped && "max-h-[min(420px,45vh)]")}>
        <DataGridTable
          tableId={`ap-charge-lines-${dplUuid}`}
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
                <Plus className="mr-1.5 h-4 w-4" /> Add charge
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
          <ChargeLineFormDialog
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
            title="Delete this charge?"
            description={
              <>
                This removes{" "}
                <span className="font-medium text-foreground">
                  {deleteTarget?.description ?? "the charge"}
                </span>{" "}
                from the settlement. This action cannot be undone.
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
