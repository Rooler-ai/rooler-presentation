"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { cn } from "@/shared/lib/cn";

import type { LoadLineRow } from "../../model/load-line";
import { BulkActionButton } from "@/shared/ui/table-toolbar";
import { getApiErrorMessage } from "@/shared/lib/errors";
import {
  ConfirmDialog,
  SearchField,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
} from "@/shared/ui";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  QueryFilterButton,
  activeFieldCount,
  QueryFilterError,
  QueryFilterPanel,
  rulesToFiltersParam,
  useQueryConfig,
  type FilterRule,
} from "@/shared/ui/query-filters";
import { accountingApV2PayrollLoadLinesQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-payroll-load-lines/accounting-—-ap-v2-payroll-load-lines";

import { useDetachLoadLineMutation, useLoadLinesQuery } from "../../hooks/use-load-lines";
import { useDriverPayrollLineTotalsQuery } from "../../hooks/use-driver-payroll-lines-query";
import { getLoadLineColumns } from "./load-lines-columns";
import { RecalculateLoadLineDialog } from "./recalculate-load-line-dialog";
import { AttachTripPanel } from "./attach-trip-panel";
import type { SettlementLineSectionProps } from "./types";

/** Sequential swap (mode="wait"): the current view slides down & out, then the
 * next view rises in from the same spot. Same offset for both keys keeps it
 * reading as one continuous motion rather than a flash. */
const VIEW_TRANSITION = { duration: 0.16, ease: "easeOut" } as const;
const VIEW_OFFSET = { opacity: 0, y: 16 } as const;
const VIEW_CENTER = { opacity: 1, y: 0 } as const;

/** Load lines = trips attached to this settlement. Owner: (us). Toggles between
 * two views via a single button (no nested tabs): the attached-trips table
 * (detach via bulk action) and an embedded picker of eligible trips. The picker
 * is only reachable while the settlement is editable (draft). */
export function LoadLinesSection({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  editable,
  heading,
  uncapped = false,
}: SettlementLineSectionProps) {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    `ap-load-lines:${dplUuid}`,
    () => accountingApV2PayrollLoadLinesQueryConfig(dplUuid),
  );
  // Local-only filter state — section lives inside a settlement detail view.
  const [rules, setRules] = useState<FilterRule[]>([]);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Server-side search (load number) — debounced, so a keystroke isn't a
  // request. Local like the filters: the section lives inside a detail view.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
  } = useLoadLinesQuery(dplUuid, { filters, search });
  const [mode, setMode] = useState<"attached" | "attach">("attached");
  const detachMutation = useDetachLoadLineMutation();
  const { onOpenLoad } = useEntityDetailUrlOpeners();

  const [confirm, setConfirm] = useState<{ items: typeof rows; clear: () => void } | null>(null);

  const attachedTripUuids = useMemo(
    () => new Set(rows.map((r) => r.trip_uuid).filter((uuid): uuid is string => uuid !== null)),
    [rows],
  );
  // One shared query key across the four sections, so React Query fetches the
  // settlement totals once and every totals row reads the same figures.
  const { data: totals } = useDriverPayrollLineTotalsQuery(dplUuid);

  // Correcting a line is a pending-run action: the endpoint 409s otherwise, and
  // `editable` already means "settlement unsettled and its run still a draft".
  const [recalcLine, setRecalcLine] = useState<LoadLineRow | null>(null);

  const columns = useMemo(
    () =>
      getLoadLineColumns({
        onOpenLoad,
        totals,
        onRecalculate: editable ? setRecalcLine : undefined,
      }),
    [onOpenLoad, totals, editable],
  );

  const handleDetach = async () => {
    if (!confirm) return;
    try {
      for (const row of confirm.items) {
        await detachMutation.mutateAsync({ dplUuid, pllUuid: row.uuid, payrollRunUuid });
      }
      showSuccessToast(
        `Detached ${confirm.items.length} trip${confirm.items.length === 1 ? "" : "s"}.`,
      );
      confirm.clear();
      setConfirm(null);
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Could not detach the selected trip(s)."));
    }
  };

  const showAttach = editable && mode === "attach";

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {showAttach ? (
          <motion.div
            key="attach"
            initial={VIEW_OFFSET}
            animate={VIEW_CENTER}
            exit={VIEW_OFFSET}
            transition={VIEW_TRANSITION}
          >
            <AttachTripPanel
              dplUuid={dplUuid}
              driverUuid={driverUuid}
              payrollRunUuid={payrollRunUuid}
              attachedTripUuids={attachedTripUuids}
              onAttached={() => setMode("attached")}
              onBack={() => setMode("attached")}
            />
          </motion.div>
        ) : (
          <motion.div
            key="attached"
            initial={VIEW_OFFSET}
            animate={VIEW_CENTER}
            exit={VIEW_OFFSET}
            transition={VIEW_TRANSITION}
            className={cn("flex min-h-[140px] flex-col", !uncapped && "max-h-[min(420px,45vh)]")}
          >
            <DataGridTable
              tableId={`ap-load-lines-${dplUuid}`}
              columns={columns}
              data={rows}
              getRowId={(row) => row.uuid}
              isLoading={isLoading}
              enableSelection={editable}
              toolbarVariant="bar"
              renderToolbarLeft={heading ? () => heading : undefined}
              autoHeight={uncapped}
              renderToolbarAfterSettings={
                editable ? (
                  <Button
                    size="sm"
                    className="h-9 rounded-[10px]"
                    onClick={() => setMode("attach")}
                  >
                    <Plus className="mr-1.5 h-4 w-4" /> Add trip
                  </Button>
                ) : undefined
              }
              renderToolbarRight={() => (
                <SearchField
                  value={searchInput}
                  onChange={setSearchInput}
                  placeholder="Search by load number"
                  aria-label="Search trips by load number"
                  className="w-[220px]"
                />
              )}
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
              renderBulkActions={
                editable
                  ? (selected, _table, { clearSelection }) => (
                      <BulkActionButton
                        tone="destructive"
                        selectedCount={selected.length}
                        onClearSelection={clearSelection}
                        label={detachMutation.isPending ? "Detaching…" : "Detach"}
                        icon={<Trash2 className="h-4 w-4" />}
                        disabled={detachMutation.isPending}
                        onClick={() => setConfirm({ items: selected, clear: clearSelection })}
                      />
                    )
                  : undefined
              }
              compactLayout
              flushToolbar
              unclippedToolbar
              virtualized={false}
              estimatedRowHeight={40}
              enableUserColumnPinLeft={false}
              enableUserColumnPinRight={false}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title={
          <>
            Detach {confirm?.items.length ?? 0} trip{confirm?.items.length === 1 ? "" : "s"}?
          </>
        }
        description="This removes the selected trip(s) from this settlement."
        confirmLabel="Detach"
        contentClassName="sm:max-w-sm"
        isPending={detachMutation.isPending}
        onConfirm={handleDetach}
      />

      <RecalculateLoadLineDialog
        open={recalcLine !== null}
        onOpenChange={(open) => {
          if (!open) setRecalcLine(null);
        }}
        dplUuid={dplUuid}
        payrollRunUuid={payrollRunUuid}
        line={recalcLine}
      />
    </>
  );
}
