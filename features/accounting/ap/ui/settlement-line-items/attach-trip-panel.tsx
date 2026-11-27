"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { BulkActionButton } from "@/shared/ui/table-toolbar";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { showErrorToast, showSuccessToast, toolbarIconButtonClass } from "@/shared/ui";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilter,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  type FilterRule,
  type QueryConfig,
} from "@/shared/ui/query-filters";
import { accountingApV2PayrollRunsTripsQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-payroll-runs/accounting-—-ap-v2-payroll-runs";

import { useDriverEligibleTripsQuery } from "../../hooks/use-driver-eligible-trips-query";
import { usePayrollRunQuery } from "../../hooks/use-payroll-runs-query";
import { useAttachTripMutation } from "../../hooks/use-load-lines";
import { getCreateRunTripColumns } from "../create-run-columns";

export interface AttachTripPanelProps {
  dplUuid: string;
  driverUuid: string;
  payrollRunUuid: string;
  /** Trip uuids already on this settlement (excluded from the picker). */
  attachedTripUuids: Set<string>;
  /** Fired after a successful attach (e.g. to switch back to the attached view). */
  onAttached?: () => void;
  /** Renders a "Back" button in the toolbar that returns to the attached view. */
  onBack?: () => void;
}

/**
 * The pay period, as on "New payroll run": a clearable date-range pill on the
 * toolbar, seeded with the run's window. Cleared or widened, it lists the
 * driver's completed unpaid trips from other dates too — a late or missed
 * load the manager wants paid on this settlement.
 */
const PERIOD_FIELD = "period";

/**
 * Fixed by the settlement itself — completed trips and this driver in either
 * seat. Offering them in the panel would only let someone filter the list into
 * nothing. The period is scoped too, but by its own pill, not the panel.
 */
const SCOPED_FIELDS = new Set([
  PERIOD_FIELD,
  "trip_status",
  "first_driver.uuid",
  "secondary_driver.uuid",
]);

const panelFields = (config: QueryConfig | undefined): string[] | undefined => {
  if (!config) return undefined;
  const fields = new Set([...(config.order ?? []), ...Object.keys(config.filterable ?? {})]);
  return [...fields].filter((field) => !SCOPED_FIELDS.has(field));
};

/**
 * The trip picker from "New payroll run", scoped to one settlement: completed
 * trips for this driver in the run period, minus those already attached. Same
 * columns as the create screen; opened from the Trips section's "Add trip".
 */
export function AttachTripPanel({
  dplUuid,
  driverUuid,
  payrollRunUuid,
  attachedTripUuids,
  onAttached,
  onBack,
}: AttachTripPanelProps) {
  const { data: run } = usePayrollRunQuery(payrollRunUuid);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-payroll-trips",
    accountingApV2PayrollRunsTripsQueryConfig,
  );
  // Local-only filter state — the picker lives inside a settlement detail view.
  const [rules, setRules] = useState<FilterRule[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const extraFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const fields = useMemo(() => panelFields(queryConfig), [queryConfig]);

  // The Period pill starts on the run's window — the list opens on what
  // generation used — and the request waits for that seed, or the first read
  // would drain the driver's whole history before the run arrived.
  const [periodSeeded, setPeriodSeeded] = useState(false);
  useEffect(() => {
    if (periodSeeded || !run) return;
    setRules((prev) =>
      prev.some((rule) => rule.field === PERIOD_FIELD)
        ? prev
        : [
            { id: "period-from", field: PERIOD_FIELD, op: "$gte", value: run.period_start },
            { id: "period-to", field: PERIOD_FIELD, op: "$lte", value: run.period_end },
            ...prev,
          ],
    );
    setPeriodSeeded(true);
  }, [run, periodSeeded]);

  const tripsQuery = useDriverEligibleTripsQuery(
    { driverUuid, extraFilters },
    { enabled: periodSeeded },
  );

  // What's left for the client: trips already on this settlement.
  const rows = useMemo(
    () => tripsQuery.rows.filter((trip) => !attachedTripUuids.has(trip.uuid)),
    [tripsQuery.rows, attachedTripUuids],
  );

  const { onOpenLoad } = useEntityDetailUrlOpeners();
  const columns = useMemo(() => getCreateRunTripColumns(onOpenLoad), [onOpenLoad]);

  const attachMutation = useAttachTripMutation();

  const attach = async (tripUuids: string[]) => {
    if (!tripUuids.length) return;
    try {
      for (const tripUuid of tripUuids) {
        await attachMutation.mutateAsync({ dplUuid, tripUuid, payrollRunUuid });
      }
      showSuccessToast(`Attached ${tripUuids.length} trip${tripUuids.length === 1 ? "" : "s"}.`);
      onAttached?.();
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Could not attach the selected trip(s)."));
    }
  };

  // Rendered both in normal mode (toolbar-left) and selection mode (alongside
  // the Attach button), so "Back" stays put while rows are selected.
  const backButton = onBack ? (
    <Button size="sm" variant="ghost" className="h-9" onClick={onBack}>
      <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
    </Button>
  ) : null;

  return (
    <div className="flex max-h-[min(720px,70vh)] min-h-[320px] flex-col">
      <DataGridTable
        tableId={`attach-trip-${dplUuid}`}
        columns={columns}
        data={rows}
        // A row is a trip: its uuid is exactly what the attach call takes.
        getRowId={(row) => row.uuid}
        // Skeleton until the Period pill is seeded with the run's window — the
        // query waits for it.
        isLoading={!periodSeeded || tripsQuery.isLoading}
        toolbarVariant="bar"
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            {backButton}
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules.filter((rule) => rule.field !== PERIOD_FIELD))}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
            <QueryQuickFilter
              config={queryConfig}
              field={PERIOD_FIELD}
              rules={rules}
              onChange={setRules}
            />
          </div>
        )}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={tripsQuery.isError}
              error={tripsQuery.error}
              fallback="Failed to load eligible trips"
              onRetry={() => void tripsQuery.refetch()}
              isRetrying={tripsQuery.isFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              fields={fields}
              open={filtersOpen}
            />
          </>
        }
        enableSelection
        renderBulkActions={(selected, _table, { clearSelection }) => (
          <div className="flex items-center gap-2">
            {backButton}
            <BulkActionButton
              tone="success"
              selectedCount={selected.length}
              onClearSelection={clearSelection}
              label={attachMutation.isPending ? "Attaching…" : "Attach"}
              icon={<Plus className="h-4 w-4" />}
              disabled={attachMutation.isPending}
              onClick={() => void attach(selected.map((trip) => trip.uuid))}
            />
          </div>
        )}
        compactLayout
        flushToolbar
        unclippedToolbar
        virtualized={false}
        estimatedRowHeight={44}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
      />
    </div>
  );
}
