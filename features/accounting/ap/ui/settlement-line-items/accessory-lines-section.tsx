"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { Button } from "@/shared/ui/components/button";

import { useDriverPayrollLineTotalsQuery } from "../../hooks/use-driver-payroll-lines-query";

import { DataGridTable } from "@/shared/ui/data-grid-table";
import { getApiErrorMessage } from "@/shared/lib/errors";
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
import { accountingApV2AccessoryLinesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-accessory-lines/accounting-—-ap-v2-accessory-lines";

import {
  useAccessoryLinesQuery,
  useDeleteAccessoryLineMutation,
  useExcludeAccessoryLineMutation,
  useIncludeAccessoryLineMutation,
} from "../../hooks/use-accessory-lines";
import type { AccessoryLineRow } from "../../model/accessory-line";
import { getAccessoryLineColumns } from "./accessory-lines-columns";
import { IncludeAccessoryPanel } from "./include-accessory-panel";
import type { SettlementLineSectionProps } from "./types";

/** Same sequential swap as the Trips section's attach picker. */
const VIEW_TRANSITION = { duration: 0.16, ease: "easeOut" } as const;
const VIEW_OFFSET = { opacity: 0, y: 16 } as const;
const VIEW_CENTER = { opacity: 1, y: 0 } as const;

/**
 * Accessory lines (top-level per load+driver) included into this settlement.
 * Owner: (us). Implements include/exclude + delete; ad-hoc create/edit is a
 * follow-up (needs the load source decided — see README).
 */
export function AccessoryLinesSection({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  editable,
}: SettlementLineSectionProps) {
  const { data: rawQueryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-accessory-lines",
    accountingApV2AccessoryLinesQueryConfig,
  );
  // The picker behind `financial_type.uuid` searches one table holding every
  // category, so this board says it means the accessory types.
  const queryConfig = useMemo(
    () =>
      scopeReferenceField(rawQueryConfig, FINANCIAL_TYPE_FIELD, financialTypeRefScope("accessory")),
    [rawQueryConfig],
  );
  // Local-only filter state — section lives inside a settlement detail view;
  // filters intentionally do NOT persist in the URL.
  const [rules, setRules] = useState<FilterRule[]>([]);
  const extraFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
  } = useAccessoryLinesQuery({
    driverUuid,
    payrollRunUuid,
    extraFilters,
  });

  const includeMutation = useIncludeAccessoryLineMutation();
  const excludeMutation = useExcludeAccessoryLineMutation();
  const deleteMutation = useDeleteAccessoryLineMutation();
  const [pendingDelete, setPendingDelete] = useState<AccessoryLineRow | null>(null);
  const [mode, setMode] = useState<"included" | "include">("included");

  const busy = includeMutation.isPending || excludeMutation.isPending || deleteMutation.isPending;

  const toggleInclude = (row: AccessoryLineRow) => {
    const vars = { lineUuid: row.uuid, dplUuid, payrollRunUuid };
    const mutation = row.is_included ? excludeMutation : includeMutation;
    mutation.mutate(vars, {
      onSuccess: () =>
        showSuccessToast(row.is_included ? "Accessory excluded." : "Accessory included."),
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Could not update the accessory line.")),
    });
  };

  // One shared query key across the four sections, so React Query fetches the
  // settlement totals once and every totals row reads the same figures.
  const { data: totals } = useDriverPayrollLineTotalsQuery(dplUuid);

  const columns = useMemo(
    () =>
      getAccessoryLineColumns({
        editable,
        busy,
        totals,
        onToggleInclude: toggleInclude,
        onDelete: setPendingDelete,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editable, busy, totals],
  );

  const handleDelete = () => {
    if (!pendingDelete) return;
    deleteMutation.mutate(
      { lineUuid: pendingDelete.uuid, dplUuid, payrollRunUuid },
      {
        onSuccess: () => showSuccessToast("Accessory removed."),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Could not remove the accessory line.")),
      },
    );
    setPendingDelete(null);
  };

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {editable && mode === "include" ? (
          <motion.div
            key="include"
            initial={VIEW_OFFSET}
            animate={VIEW_CENTER}
            exit={VIEW_OFFSET}
            transition={VIEW_TRANSITION}
          >
            <IncludeAccessoryPanel
              dplUuid={dplUuid}
              driverUuid={driverUuid}
              payrollRunUuid={payrollRunUuid}
              onIncluded={() => setMode("included")}
              onBack={() => setMode("included")}
            />
          </motion.div>
        ) : (
          <motion.div
            key="included"
            initial={VIEW_OFFSET}
            animate={VIEW_CENTER}
            exit={VIEW_OFFSET}
            transition={VIEW_TRANSITION}
            className="flex max-h-[min(420px,45vh)] min-h-[140px] flex-col"
          >
            <DataGridTable
              tableId={`ap-accessory-lines-${dplUuid}`}
              columns={columns}
              data={rows}
              getRowId={(row) => row.uuid}
              isLoading={isLoading}
              toolbarVariant="bar"
              compactLayout
              flushToolbar
              virtualized={false}
              estimatedRowHeight={40}
              enableUserColumnPinLeft={false}
              enableUserColumnPinRight={false}
              renderToolbarAfterSettings={
                editable ? (
                  <Button
                    size="sm"
                    className="h-9 rounded-[10px]"
                    onClick={() => setMode("include")}
                  >
                    <Plus className="mr-1.5 h-4 w-4" /> Add accessory
                  </Button>
                ) : undefined
              }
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
                    fallback="Failed to load accessory lines"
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
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={<>Remove {pendingDelete?.description ?? "this accessory"}?</>}
        description="The accessory line is detached from the settlement (if included) and removed."
        confirmLabel="Remove"
        onConfirm={handleDelete}
      />
    </>
  );
}
