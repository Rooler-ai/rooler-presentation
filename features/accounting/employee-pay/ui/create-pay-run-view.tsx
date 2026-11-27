"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";

import { logger } from "@/shared/lib";
import { accountingEmployeePayEmployeePayQueryConfig } from "@/shared/api/generated/accounting-employee-pay/accounting-employee-pay";
import { useDebouncedValue, useUrlParam } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  useSelectedCompanyUuids,
  useSingleCompanyId,
  useTargetCompanyUuid,
} from "@/shared/tenancy";
import {
  SearchField,
  showApiErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { EntitySelect } from "@/shared/ui/entity-select";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import {
  useAddEmployeesToPayRunMutation,
  useCreateEmployeePayRunMutation,
  useInfiniteEmployeePayRunCandidatesQuery,
} from "../hooks/use-employee-pay-runs";
import { currentPayMonth, isPayMonth, payMonthLabel } from "../lib/month";
import { NEW_PAY_RUN_PARAMS } from "../lib/routes";
import { PayMonthStepper } from "./pay-month-stepper";
import { payRunCandidateColumns } from "./pay-run-candidate-columns";

/** A new run, or more people for a pending one (its month and company are fixed). */
export type EmployeePayRunTarget =
  | { kind: "create" }
  | {
      kind: "add-to-run";
      runUuid: string;
      runNumber: string | null;
      companyUuid: string;
      /** `YYYY-MM`. */
      month: string;
    };

/** Pages the "everyone" path reads at most (100 people each) — far past any office staff. */
const EVERYONE_MAX_PAGES = 30;

export interface CreateEmployeePayRunViewProps {
  target?: EmployeePayRunTarget;
  /** After the run is created (its uuid) or the people are added (the run's uuid). */
  onCreated: (runUuid: string) => void;
  onCancel: () => void;
}

/**
 * "New pay run" — and "Add employees" of a pending run: the people payable in
 * the month who are on no run of it yet, ticked and sent as one run. The
 * employees' counterpart of the drivers' "New payroll run" page: the same
 * full-bleed frame, the picker table, and the CTA with its count on the right.
 * A run is one company's: under several companies it is picked first.
 */
export function CreateEmployeePayRunView({
  target = { kind: "create" },
  onCreated,
  onCancel,
}: CreateEmployeePayRunViewProps) {
  const isAddToRun = target.kind === "add-to-run";
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);

  // The month: the run's own, else `?month=` (default the current one).
  const [monthParam, setMonthParam] = useUrlParam("month", { method: "replace", native: true });
  const thisMonth = currentPayMonth();
  const urlMonth = isPayMonth(monthParam) ? monthParam : thisMonth;
  const month = target.kind === "add-to-run" ? target.month : urlMonth;

  // The run's company: the one the page is scoped to, else the one picked here.
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const [pickedCompany, setPickedCompany] = useState<string | null>(null);
  // Opened from a person's month line, the link names the person (and the
  // line's company as `?target_company=`, which `useTargetCompanyUuid` reads):
  // they are ticked from the start. Read once — after that the page is the user's.
  const searchParams = useSearchParams();
  const [linkedEmployeeUuid] = useState(() => searchParams.get(NEW_PAY_RUN_PARAMS.employee));
  const initiallyTicked = useMemo(
    () => (target.kind === "create" && linkedEmployeeUuid ? [linkedEmployeeUuid] : []),
    [target.kind, linkedEmployeeUuid],
  );
  const pickedTarget = useTargetCompanyUuid(singleCompanyId ? null : pickedCompany);
  const runCompanyUuid = target.kind === "add-to-run" ? target.companyUuid : pickedTarget;
  const needsCompanyPick = target.kind === "create" && runCompanyUuid === null;

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  // The picker takes the filters of the month lines (`/accounting/employee-pay`).
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "employee-pay",
    accountingEmployeePayEmployeePayQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules("run_picker_filters");
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const candidates = useInfiniteEmployeePayRunCandidatesQuery(
    { month, filters, search: search || undefined },
    { companyUuid: runCompanyUuid, enabled: !needsCompanyPick },
  );

  const createMutation = useCreateEmployeePayRunMutation();
  const addMutation = useAddEmployeesToPayRunMutation();
  const [isReadingEveryone, setIsReadingEveryone] = useState(false);
  const isSubmitting = createMutation.isPending || addMutation.isPending || isReadingEveryone;

  const submit = (userUuids: string[]) => {
    if (userUuids.length === 0 || !runCompanyUuid) return;
    if (target.kind === "add-to-run") {
      addMutation.mutate(
        { runUuid: target.runUuid, userUuids },
        {
          onSuccess: () => {
            showSuccessToast(
              `Added ${userUuids.length} ${userUuids.length === 1 ? "person" : "people"} to the run.`,
            );
            onCreated(target.runUuid);
          },
          onError: (error) => showApiErrorToast(error, "Could not add to the run."),
        },
      );
      return;
    }
    createMutation.mutate(
      { month, company_uuid: runCompanyUuid, user_uuids: userUuids },
      {
        onSuccess: (run) => {
          showSuccessToast(
            `Payroll run ${run.settlement_number ?? ""} created.`.replace("  ", " "),
          );
          onCreated(run.uuid);
        },
        // 409 `nothing_to_pay` / `already_on_run`, 404 `no_contract` — in the backend's words.
        onError: (error) => showApiErrorToast(error, "Could not create the run."),
      },
    );
  };

  /**
   * "Select all" with people still unloaded means everyone the list would
   * show, not the pages on screen: the rest are read first and all of them are
   * sent by uuid — the same explicit list a hand-ticked run sends, so the
   * filters and the search narrow "everyone" as they narrow the table.
   */
  const submitEveryone = async () => {
    setIsReadingEveryone(true);
    try {
      let pages = candidates.data?.pages ?? [];
      let more = Boolean(candidates.hasNextPage);
      for (let read = 0; more && read < EVERYONE_MAX_PAGES; read++) {
        const result = await candidates.fetchNextPage();
        if (result.isError) throw result.error;
        pages = result.data?.pages ?? pages;
        more = Boolean(result.hasNextPage);
      }
      submit(pages.flatMap((page) => (page.items ?? []).map((line) => line.employee.uuid)));
    } catch (error) {
      // An HTTP failure is already reported by the client (a no-op here then);
      // this is the only report for anything else.
      logger.captureException(error, { source: "employee-pay/new-run-read-everyone" });
      showApiErrorToast(error, "Could not read everyone to pay.");
    } finally {
      setIsReadingEveryone(false);
    }
  };

  return (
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
        <DataGridTable
          // Ticks made for one company or month must not carry over to the next.
          key={`${runCompanyUuid ?? "no-company"}|${month}`}
          tableId="employee-pay-run-picker"
          columns={payRunCandidateColumns}
          data={candidates.rows}
          // A person has one line per company per month, and the run is one
          // company's month: the person's uuid is the row — and what the run takes.
          getRowId={(row) => row.employee.uuid}
          isLoading={candidates.isLoading && !needsCompanyPick}
          fetchNextPage={() => void candidates.fetchNextPage()}
          hasNextPage={Boolean(candidates.hasNextPage)}
          isFetchingNextPage={candidates.isFetchingNextPage}
          enableSelection={!needsCompanyPick && canUpdate}
          initialSelectedRowIds={initiallyTicked}
          disableBulkActionsBar
          virtualized={false}
          autoHeight
          compactLayout
          toolbarVariant="bar"
          enableUserColumnPinLeft={false}
          enableUserColumnPinRight={false}
          emptyState={
            <p className="py-8 text-center text-sm text-label-tertiary">
              {needsCompanyPick
                ? "Pick the run's company first."
                : rules.length > 0 || search
                  ? "Nobody matches."
                  : `Everyone payable in ${payMonthLabel(month)} is already on a payroll run, or nobody has a pay contract for it.`}
            </p>
          }
          renderToolbarLeft={() => (
            <div className="flex items-center gap-2.5">
              {target.kind === "create" ? (
                <PayMonthStepper
                  month={month}
                  onChange={(next) => setMonthParam(next === thisMonth ? null : next)}
                />
              ) : (
                <span className="text-base font-medium text-label">{payMonthLabel(month)}</span>
              )}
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
            </div>
          )}
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search employees"
              placeholder="Name"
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
          renderToolbarAfterSettings={(table) => {
            const ids = table
              .getFilteredSelectedRowModel()
              .rows.map((row) => row.original.employee.uuid);
            // The header's "select all" with more people than are loaded.
            const everyone =
              table.options.meta?.selectionIncludesFutureFetches === true &&
              Boolean(candidates.hasNextPage);
            const count = everyone ? candidates.total : ids.length;
            return canUpdate ? (
              <Button
                className="h-9 rounded-[10px] px-4 shadow-none"
                onClick={() => (everyone ? void submitEveryone() : submit(ids))}
                disabled={isSubmitting || needsCompanyPick || ids.length === 0}
                title={
                  needsCompanyPick
                    ? "Pick the run's company first"
                    : ids.length === 0
                      ? "Tick the people to pay"
                      : undefined
                }
              >
                <Plus className="mr-1.5 size-4" />
                {isSubmitting
                  ? isAddToRun
                    ? "Adding…"
                    : "Generating…"
                  : isAddToRun
                    ? "Add employees to run"
                    : "Generate run"}
                {count > 0 && !isSubmitting ? (
                  <span className="rounded-full bg-primary-foreground/20 px-1.5 text-xs tabular-nums">
                    {count}
                  </span>
                ) : null}
              </Button>
            ) : null;
          }}
          renderBeforeBody={
            <>
              <QueryFilterError
                isError={candidates.isError}
                error={candidates.error}
                fallback="Failed to load the people to pay"
                onRetry={() => void candidates.refetch()}
                isRetrying={candidates.isFetching}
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
    </div>
  );
}
