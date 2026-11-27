"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { showApiErrorToast, showSuccessToast, toolbarIconButtonClass } from "@/shared/ui";
import { EntitySelect } from "@/shared/ui/entity-select";
import {
  useSelectedCompanyUuids,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import {
  QueryFilterButton,
  QueryFilterPanel,
  QueryQuickFilter,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
  LAST_WEEK_PRESET,
  type FilterRule,
  type QueryConfig,
} from "@/shared/ui/query-filters";
import { toIsoDate } from "@/shared/lib/format";
import {
  accountingApV2PayrollRunsDriversQueryConfig,
  accountingApV2PayrollRunsTripsQueryConfig,
} from "@/shared/api/generated/accounting-—-ap-v2-payroll-runs/accounting-—-ap-v2-payroll-runs";
import { WaypointType, type PayrollRunGenerateRequest } from "@/shared/api/generated/models";

import { useEligibleDriversQuery } from "../hooks/use-eligible-drivers-query";
import { useEligibleTripsQuery } from "../hooks/use-eligible-trips-query";
import {
  useAddDriversToPayrollRunMutation,
  useCreatePayrollRunMutation,
} from "../hooks/use-payroll-run-mutations";
import { getCreateRunDriverColumns, getCreateRunTripColumns } from "./create-run-columns";
import type { PayrollRunCreateMode } from "./payroll-runs-table";

/**
 * The filters the toolbar shows: the pay period (a clearable date range) and,
 * on the trips tab, which end of the trip the period frames. Everything else
 * the endpoints can filter by lives behind the Filters button.
 */
const PERIOD_FIELD = "period";
const WAYPOINT_TYPE_FIELD = "waypoint_type";

/** Which end of the trip the period frames when nobody has chosen. */
const DEFAULT_WAYPOINT_TYPE = WaypointType.pickup;

const TOOLBAR_FILTER_FIELDS = [PERIOD_FIELD, WAYPOINT_TYPE_FIELD];

/** The run's company pin — owned by the screen, so the panel doesn't offer it while pinned. */
const COMPANY_FIELD = "company.uuid";

/**
 * Every filterable field in the endpoint's own order, minus the ones the
 * toolbar owns (and the company field while the run's company pins the list).
 */
const panelFieldsWithoutQuickFilters = (
  config: QueryConfig | undefined,
  companyPinned: boolean,
): string[] | undefined => {
  if (!config) return undefined;
  const fields = new Set([...(config.order ?? []), ...Object.keys(config.filterable ?? {})]);
  for (const field of TOOLBAR_FILTER_FIELDS) fields.delete(field);
  if (companyPinned) fields.delete(COMPANY_FIELD);
  return [...fields];
};

/** `filters` pinning a picker to the run's company. */
const companyPinFilter = (companyUuid: string | null): string | undefined =>
  companyUuid ? JSON.stringify({ [COMPANY_FIELD]: { $eq: companyUuid } }) : undefined;

/**
 * The run's period, read off the Period filter. `POST /payroll-runs` still needs
 * both dates, so only a closed range can stamp a run — a cleared calendar (or a
 * one-sided "before / after") lists freely but can't generate.
 */
const periodRange = (rules: FilterRule[]): { start: string; end: string } | null => {
  const bound = (op: string) => {
    const value = rules.find((rule) => rule.field === PERIOD_FIELD && rule.op === op)?.value;
    return typeof value === "string" && value ? value : null;
  };
  const start = bound("$gte");
  const end = bound("$lte");
  return start && end ? { start, end } : null;
};

/** What "Generate run" would pay: the ticked rows, or every trip the list matches. */
interface RunSelection {
  ids: string[];
  allMatching: boolean;
}

/**
 * What the picked trips / drivers go into: a new run (the default, the
 * `/runs/new` page) or an existing draft run (the run page's "Add drivers" —
 * `POST /payroll-runs/{run}/drivers`, which takes the same `driver_uuids` /
 * `trip_uuids` as the create endpoint). Same screen either way.
 */
export type PayrollRunPickerTarget =
  | { kind: "create" }
  | {
      kind: "add-to-run";
      runUuid: string;
      /** Title-bar label — the run's `PR-…` number. */
      runNumber: string | null;
      /** The run's window: what the Period pill opens on (it stays clearable). */
      periodStart: string;
      periodEnd: string;
      /**
       * The run's company: drivers / trips of another company 404 the whole
       * add, so the pickers are pinned to it regardless of `?company=`.
       * `null` only on a row without one (legacy) — then nothing is pinned.
       */
      companyUuid: string | null;
    };

const CREATE_TARGET: PayrollRunPickerTarget = { kind: "create" };

export interface CreatePayrollRunViewProps {
  mode: PayrollRunCreateMode;
  onModeChange: (mode: PayrollRunCreateMode) => void;
  /**
   * Called with the run's uuid once the pick has landed — the new run's for
   * `create` (the page navigates to it), the existing run's for `add-to-run`.
   */
  onCreated: (runUuid: string) => void;
  onCancel: () => void;
  /** Defaults to a new run. */
  target?: PayrollRunPickerTarget;
}

export function CreatePayrollRunView({
  mode,
  onModeChange,
  onCreated,
  onCancel,
  target = CREATE_TARGET,
}: CreatePayrollRunViewProps) {
  const canCreateRun = useCan(PERMISSIONS.AP_PAYROLL_CREATE);
  const canUpdateRun = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const isAddToRun = target.kind === "add-to-run";
  const canSubmit = isAddToRun ? canUpdateRun : canCreateRun;
  const isTripMode = mode === "trip";

  // ── The run's company ───────────────────────────────────────────────────
  // A run is one company's. A new run takes the one company the page is
  // scoped to, else the company picked here (never written to `?company=`);
  // adding to a run takes that run's company. Both pickers are pinned to it
  // whenever the header does not already scope them to exactly that company.
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const [pickedCompany, setPickedCompany] = useState<string | null>(null);
  // Under one company a stale pick must not outlive a header narrowing.
  const pickedTarget = useTargetCompanyUuid(singleCompanyId ? null : pickedCompany);
  const runCompanyUuid = target.kind === "add-to-run" ? target.companyUuid : pickedTarget;
  const needsCompanyPick = target.kind === "create" && runCompanyUuid === null;
  const pinnedCompany =
    runCompanyUuid && runCompanyUuid.toLowerCase() !== singleCompanyId?.toLowerCase()
      ? runCompanyUuid
      : null;
  const companyPin = companyPinFilter(pinnedCompany);

  // ── By trip ─────────────────────────────────────────────────────────────
  const { data: tripConfig, isLoading: isTripConfigLoading } = useQueryConfig(
    "ap-payroll-trips",
    accountingApV2PayrollRunsTripsQueryConfig,
  );
  const { rules: tripRules, setRules: setTripRules } = useUrlFilterRules("trip_filters");
  const [tripFiltersOpen, setTripFiltersOpen] = useState(false);
  // One filter string for the list and for "select all" on create: the server
  // resolves select-all by re-running this exact query, so the two must match.
  // The company pin goes last so it wins over a panel rule.
  const tripListFilters = useMemo(
    () => mergeFiltersJson(rulesToFiltersParam(tripRules, tripConfig), companyPin),
    [tripRules, tripConfig, companyPin],
  );
  const tripsQuery = useEligibleTripsQuery(
    { filters: tripListFilters, available_only: true },
    { enabled: isTripMode && !needsCompanyPick },
  );

  // ── By driver ───────────────────────────────────────────────────────────
  const { data: driverConfig, isLoading: isDriverConfigLoading } = useQueryConfig(
    "ap-payroll-drivers",
    accountingApV2PayrollRunsDriversQueryConfig,
  );
  const { rules: driverRules, setRules: setDriverRules } = useUrlFilterRules("driver_filters");
  const [driverFiltersOpen, setDriverFiltersOpen] = useState(false);
  const driverListFilters = useMemo(
    () => mergeFiltersJson(rulesToFiltersParam(driverRules, driverConfig), companyPin),
    [driverRules, driverConfig, companyPin],
  );
  // Generating a run skips drivers with nothing due, so the new-run picker
  // lists only those with trips. Adding to an existing run is the opposite:
  // naming someone explicitly now opens their settlement even when nothing is
  // due — which is the only way to start one that just needs a manual line.
  const driversQuery = useEligibleDriversQuery(
    { filters: driverListFilters, with_trips_only: !isAddToRun },
    { enabled: !isTripMode && !needsCompanyPick },
  );

  // The toolbar drives whichever mode is showing.
  const config = isTripMode ? tripConfig : driverConfig;
  const isConfigLoading = isTripMode ? isTripConfigLoading : isDriverConfigLoading;
  const rules = isTripMode ? tripRules : driverRules;
  const setRules = isTripMode ? setTripRules : setDriverRules;
  const filtersOpen = isTripMode ? tripFiltersOpen : driverFiltersOpen;
  const setFiltersOpen = isTripMode ? setTripFiltersOpen : setDriverFiltersOpen;
  const panelFields = useMemo(
    () => panelFieldsWithoutQuickFilters(config, pinnedCompany !== null),
    [config, pinnedCompany],
  );
  const period = periodRange(rules);

  // The Period pill is one choice across both tabs, though each tab keeps its
  // own URL rules: on a tab switch the tab being opened takes the other tab's
  // period; with none there, an empty tab opens on the run's window when
  // adding to a run, and on last week (the usual pay period) for a new run.
  // One write per switch — the URL setters snapshot the address, so two
  // writes in one tick would overwrite each other. Only on a switch, never on
  // a rule change: a cleared pill must stay cleared.
  // Waypoint type rides along in the same write: the URL setters snapshot the
  // address, so a second writer in this tick would drop the period.
  const seededModeRef = useRef<PayrollRunCreateMode | null>(null);
  useEffect(() => {
    // Held until the endpoint's filter vocabulary is known — the defaults are
    // only written for fields it actually accepts.
    if (!(isTripMode ? tripConfig : driverConfig)) return;
    if (seededModeRef.current === mode) return;
    seededModeRef.current = mode;
    const active = isTripMode ? tripRules : driverRules;
    const own = periodRange(active);
    const defaultWindow = () => {
      if (target.kind === "add-to-run") {
        return { start: target.periodStart, end: target.periodEnd };
      }
      const { from, to } = LAST_WEEK_PRESET.range();
      return { start: toIsoDate(from), end: toIsoDate(to) };
    };
    const next =
      periodRange(isTripMode ? driverRules : tripRules) ?? (own ? null : defaultWindow());
    const keepsPeriod = !next || (own && own.start === next.start && own.end === next.end);
    // Pickup unless this tab already carries a choice — cleared stays cleared,
    // since this only runs when the tab is entered.
    const seedsWaypoint =
      isTripMode &&
      Boolean(tripConfig?.filterable?.[WAYPOINT_TYPE_FIELD]) &&
      !active.some((rule) => rule.field === WAYPOINT_TYPE_FIELD);
    if (keepsPeriod && !seedsWaypoint) return;
    const periodRules: FilterRule[] =
      !keepsPeriod && next
        ? [
            { id: "period-from", field: PERIOD_FIELD, op: "$gte", value: next.start },
            { id: "period-to", field: PERIOD_FIELD, op: "$lte", value: next.end },
          ]
        : active.filter((rule) => rule.field === PERIOD_FIELD);
    const waypointRules: FilterRule[] = seedsWaypoint
      ? [
          {
            id: "waypoint-type",
            field: WAYPOINT_TYPE_FIELD,
            op: "$eq",
            value: DEFAULT_WAYPOINT_TYPE,
          },
        ]
      : active.filter((rule) => rule.field === WAYPOINT_TYPE_FIELD);
    (isTripMode ? setTripRules : setDriverRules)([
      ...periodRules,
      ...waypointRules,
      ...active.filter((rule) => !TOOLBAR_FILTER_FIELDS.includes(rule.field)),
    ]);
    // Rules are read, not watched — see above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, tripConfig, driverConfig]);

  const { onOpenLoad } = useEntityDetailUrlOpeners();

  const tripColumns = useMemo(() => getCreateRunTripColumns(onOpenLoad), [onOpenLoad]);
  const driverColumns = useMemo(() => getCreateRunDriverColumns(), []);

  const createMutation = useCreatePayrollRunMutation();
  const addMutation = useAddDriversToPayrollRunMutation();
  const isSubmitting = createMutation.isPending || addMutation.isPending;

  const handleAddToRun = ({ ids }: RunSelection) => {
    if (target.kind !== "add-to-run" || ids.length === 0) return;
    const { runUuid } = target;
    addMutation.mutate(isTripMode ? { runUuid, tripUuids: ids } : { runUuid, driverUuids: ids }, {
      onSuccess: () => {
        showSuccessToast(
          isTripMode
            ? `Added ${ids.length} trip${ids.length === 1 ? "" : "s"} to the run.`
            : `Added ${ids.length} driver${ids.length === 1 ? "" : "s"} to the run.`,
        );
        onCreated(runUuid);
      },
      // 404 "<n> of the supplied drivers do not belong to this payroll run's
      // company" (nothing added) reads as the backend wrote it.
      onError: (error) => showApiErrorToast(error, "Could not add to the payroll run."),
    });
  };

  const handleGenerate = ({ ids, allMatching }: RunSelection) => {
    if (isAddToRun) {
      handleAddToRun({ ids, allMatching });
      return;
    }
    if (!period || needsCompanyPick || (!allMatching && ids.length === 0)) return;
    // Select-all hands the server the list's own query instead of uuids, so trips
    // on pages never loaded are paid too. `filters` / `available_only` must be
    // exactly what the list sent, and are a 422 without `select_all` — so they
    // ride only on that branch.
    const scope: Partial<PayrollRunGenerateRequest> = !isTripMode
      ? { driver_uuids: ids }
      : allMatching
        ? { select_all: true, filters: tripListFilters ?? null, available_only: true }
        : { trip_uuids: ids };
    // Select-all is accepted only when the header selection IS the run's
    // company, so that one call's header is pinned to it (the list it re-runs
    // is pinned by `company.uuid` already, so both resolve the same trips).
    const selectAll = Boolean(scope.select_all);
    createMutation.mutate(
      {
        data: withCompanyUuid(
          { period_start: period.start, period_end: period.end, ...scope },
          runCompanyUuid,
          singleCompanyId,
        ),
        scopeCompanyUuid: selectAll && pinnedCompany ? pinnedCompany : undefined,
      },
      {
        onSuccess: (run) => {
          showSuccessToast(`Payroll run created for ${period.start} – ${period.end}.`);
          onCreated(run.uuid);
        },
        // The one-company 404 / 422s read as the backend wrote them.
        onError: (error) =>
          showApiErrorToast(error, "Could not generate the payroll run. Try again."),
      },
    );
  };

  // Right-aligned CTA (Figma 736:15876): always visible, disabled until a period
  // is set and rows are picked; the chip says how many it would pay.
  const renderGenerateButton = (selection: RunSelection) => {
    if (!canSubmit) return null;
    // The add endpoint has no select-all: the header checkbox on a paged grid
    // adds exactly the trips loaded and ticked.
    const count = selection.allMatching && !isAddToRun ? tripsQuery.total : selection.ids.length;
    // A new run needs its period stamped; an existing run already has one.
    const needsPeriod = !isAddToRun && !period;
    const blockedTitle = needsCompanyPick
      ? "Pick the run's company to generate a run"
      : needsPeriod
        ? "Pick a period to generate a run"
        : undefined;
    return (
      <Button
        className="h-9 rounded-[10px] px-4 shadow-none"
        onClick={() => handleGenerate(selection)}
        disabled={isSubmitting || needsCompanyPick || needsPeriod || count === 0}
        title={blockedTitle}
      >
        <Plus className="mr-1.5 size-4" />
        {isSubmitting
          ? isAddToRun
            ? "Adding…"
            : "Generating…"
          : isAddToRun
            ? `Add ${isTripMode ? "trips" : "drivers"} to run`
            : `Generate run ${isTripMode ? "trip" : "driver"}`}
        {count > 0 && !isSubmitting ? (
          <span className="rounded-full bg-primary-foreground/20 px-1.5 text-xs tabular-nums">
            {count}
          </span>
        ) : null}
      </Button>
    );
  };

  // Mode tabs + the period calendar on the left. The selection CTA lives on the
  // right (`renderToolbarAfterSettings`), so the toolbar never swaps to a
  // bulk-actions bar (`disableBulkActionsBar`) and these hold still.
  const toolbarLeft = (
    <div className="flex items-center gap-2.5">
      <div className="inline-flex h-9 items-center rounded-[10px] border border-line bg-surface-secondary p-1">
        <ModeTab active={isTripMode} label="By trip" onClick={() => onModeChange("trip")} />
        <span className="mx-1 h-4 w-px shrink-0 bg-line" aria-hidden />
        <ModeTab active={!isTripMode} label="By driver" onClick={() => onModeChange("driver")} />
      </div>
      {target.kind === "create" && singleCompanyId === null ? (
        <EntitySelect
          entityType="company"
          value={runCompanyUuid}
          onChange={setPickedCompany}
          params={{ only: selectedCompanyUuids ?? undefined }}
          placeholder="Pick the run's company"
          className="w-[220px]"
        />
      ) : null}
      <QueryQuickFilter config={config} field={PERIOD_FIELD} rules={rules} onChange={setRules} />
      {/* Trips only — it renders nothing on the drivers tab, whose endpoint has
          no such field. */}
      <QueryQuickFilter
        config={config}
        field={WAYPOINT_TYPE_FIELD}
        rules={rules}
        onChange={setRules}
      />
    </div>
  );

  // Each grid is remounted per run company: ticks (and the header's select-all)
  // made for one company must not carry over to the next one's trips / drivers.
  const selectionKey = runCompanyUuid ?? "no-company";

  // Shared table config for both modes (row types differ, so two typed calls).
  const commonTableProps = {
    enableSelection: !needsCompanyPick,
    emptyState: needsCompanyPick ? "Pick the run's company first." : undefined,
    disableBulkActionsBar: true,
    virtualized: false,
    // Size the grid to its rows instead of filling the page — with few eligible
    // trips/drivers the table stops at the last row and doesn't stretch to the
    // bottom (it still caps + scrolls once rows exceed the available height).
    autoHeight: true,
    compactLayout: true,
    toolbarVariant: "bar" as const,
    enableUserColumnPinLeft: false,
    enableUserColumnPinRight: false,
    renderToolbarLeft: () => toolbarLeft,
    renderToolbarEnd: (
      <QueryFilterButton
        config={config}
        isLoading={isConfigLoading}
        activeCount={activeFieldCount(
          rules.filter((rule) => !TOOLBAR_FILTER_FIELDS.includes(rule.field)),
        )}
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        className={toolbarIconButtonClass}
      />
    ),
    renderBeforeBody: (
      <QueryFilterPanel
        config={config}
        rules={rules}
        onChange={setRules}
        fields={panelFields}
        open={filtersOpen}
      />
    ),
  };

  return (
    // Full-bleed shell matching the AP tabs page: cancel the tenant padding, then
    // re-inset by 16px; the 54px title bar carries a back arrow (returns to Batches).
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      <button
        type="button"
        onClick={onCancel}
        className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line px-4 text-left transition-colors hover:bg-surface-secondary"
      >
        <ArrowLeft className="size-6 shrink-0 text-label" aria-hidden />
        <span className="text-xl/8 font-medium text-label">
          {isAddToRun ? `Add to ${target.runNumber ?? "payroll run"}` : "New payroll run"}
        </span>
      </button>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        {isTripMode ? (
          <DataGridTable
            key={selectionKey}
            {...commonTableProps}
            tableId="ap-create-run-trip"
            columns={tripColumns}
            data={tripsQuery.rows}
            // A row is a trip: its uuid is exactly what `trip_uuids` takes.
            getRowId={(row) => row.uuid}
            isLoading={tripsQuery.isLoading}
            fetchNextPage={() => void tripsQuery.fetchNextPage()}
            hasNextPage={Boolean(tripsQuery.hasNextPage)}
            isFetchingNextPage={tripsQuery.isFetchingNextPage}
            renderToolbarAfterSettings={(table) =>
              renderGenerateButton({
                ids: table.getFilteredSelectedRowModel().rows.map((row) => row.original.uuid),
                // The header checkbox on a paged grid means "every trip, pages not
                // loaded yet included". The grid drops the flag the moment a row is
                // unticked, and the run falls back to exactly the ticked trips.
                allMatching: Boolean(table.options.meta?.selectionIncludesFutureFetches),
              })
            }
          />
        ) : (
          <DataGridTable
            key={selectionKey}
            {...commonTableProps}
            tableId="ap-create-run-driver"
            columns={driverColumns}
            data={driversQuery.rows}
            getRowId={(row) => row.uuid}
            isLoading={driversQuery.isLoading}
            fetchNextPage={() => void driversQuery.fetchNextPage()}
            hasNextPage={Boolean(driversQuery.hasNextPage)}
            isFetchingNextPage={driversQuery.isFetchingNextPage}
            renderToolbarAfterSettings={(table) =>
              renderGenerateButton({
                ids: table.getFilteredSelectedRowModel().rows.map((row) => row.original.uuid),
                allMatching: false,
              })
            }
          />
        )}
      </div>
    </div>
  );
}

function ModeTab({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex h-7 items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors",
        active ? "bg-surface text-label shadow-sm" : "text-label-secondary hover:text-label",
      )}
    >
      {label}
    </button>
  );
}
