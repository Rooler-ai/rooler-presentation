"use client";

import { useMemo, useState } from "react";

import type { PayDecisionRead } from "@/shared/api/generated/models";
import { safetyPayDecisionsPayDecisionsQueryConfig } from "@/shared/api/generated/safety-pay-decisions/safety-pay-decisions";
import { useDebouncedValue, useEntityDetailUrlOpeners, useUrlParam } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import {
  ButtonsGroup,
  PillTabs,
  ScopedLink,
  SearchField,
  StatusBadge,
  toolbarIconButtonClass,
  toolbarQuickFilterItemClass,
} from "@/shared/ui";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { usePayDecisionDialog } from "../hooks/use-pay-decision-dialog";
import { usePayDecisions } from "../hooks/use-pay-decisions";
import {
  PAY_DECISION_TABS,
  PAY_DECISION_TAB_PARAM,
  approvedDiffers,
  decidedLine,
  formatDecisionMoney,
  payDecisionStatusColor,
  payDecisionTabFromParam,
  withTabFilter,
} from "../lib/pay-decision-format";
import { PayDecisionDialog } from "./pay-decision-dialog";

const TABLE_ID = "safety-pay-decisions-queue";

/** Column id → `sort=` field; only those the endpoint's query-config lists become sortable. */
const PAY_DECISION_SORT_FIELDS: SortFieldMap = {
  due: "due_on",
  driver: "driver.user.first_name",
  what: "kind",
  occurred: "occurred_on",
  amount: "computed_amount",
  status: "status",
  decided: "decided_at",
};

const linkClass = "text-primary underline [text-underline-position:from-font] hover:opacity-80";
const empty = <span className="text-label-tertiary">—</span>;

function getPayDecisionColumns(driverHref: (uuid: string) => string): ColumnDef<PayDecisionRead>[] {
  return [
    {
      id: "due",
      accessorFn: (row) => row.due_on ?? "",
      header: "Due",
      size: 130,
      cell: ({ row }) => (
        <span
          className={cn(
            "tabular-nums",
            row.original.overdue ? "font-medium text-accent-red" : "text-label",
          )}
          title={row.original.overdue ? "Overdue" : undefined}
        >
          {formatDate(row.original.due_on)}
        </span>
      ),
    },
    {
      id: "driver",
      accessorFn: (row) => row.driver?.full_name ?? "",
      header: "Driver",
      size: 180,
      cell: ({ row }) => {
        const driver = row.original.driver;
        if (!driver) return empty;
        return (
          // A row click opens the decision; the link opens the driver instead.
          <ScopedLink
            href={driverHref(driver.uuid)}
            className={cn("min-w-0 truncate", linkClass)}
            onClick={(event) => event.stopPropagation()}
          >
            {driver.full_name ?? "Driver"}
          </ScopedLink>
        );
      },
    },
    {
      id: "what",
      accessorFn: (row) => row.title,
      header: "What",
      size: 320,
      meta: { grow: true },
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-label">{row.original.title}</span>
          <span className="truncate text-[12px] text-label-secondary">
            {row.original.kind_label}
          </span>
        </div>
      ),
    },
    {
      id: "occurred",
      accessorFn: (row) => row.occurred_on ?? "",
      header: "Occurred",
      size: 130,
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatDate(row.original.occurred_on)}
        </span>
      ),
    },
    {
      id: "amount",
      accessorFn: (row) => Number(row.computed_amount),
      header: "Amount",
      size: 170,
      cell: ({ row }) => {
        const decision = row.original;
        const differs = approvedDiffers(decision);
        return (
          <div className="flex min-w-0 flex-col tabular-nums">
            <span className={differs ? "text-label-tertiary line-through" : "text-label"}>
              {formatDecisionMoney(decision.computed_amount, decision.direction)}
            </span>
            {differs ? (
              <span className="text-label">
                {formatDecisionMoney(decision.approved_amount, decision.direction)}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "status",
      accessorFn: (row) => row.status,
      header: "Status",
      size: 140,
      cell: ({ row }) => (
        <StatusBadge
          label={row.original.status_label}
          color={payDecisionStatusColor(row.original.status)}
        />
      ),
    },
    {
      id: "decided",
      accessorFn: (row) => row.decided_at ?? "",
      header: "Decided",
      size: 220,
      cell: ({ row }) => {
        const line = decidedLine(row.original, formatDateTime);
        return line ? <span className="truncate text-label-secondary">{line}</span> : empty;
      },
    },
  ];
}

/**
 * Safety › Pay decisions (handoff 11, S1.5) — the money Rooler proposes to
 * charge or pay a driver (today: the discipline ladder's charge steps), on the
 * standard data grid with the endpoint's `query-config` filters, server sort
 * (soonest due first by default) and search (title, driver). The tabs
 * (`?tab=`) are "To decide" (proposed, needs review, on hold) and "All". A row
 * opens the decision in a dialog (`?decision=`). Pay decisions carry no
 * company yet, so there is no Company column under several companies.
 */
export function PayDecisionsQueue() {
  const { driverPageHref } = useEntityDetailUrlOpeners();
  const { openDecision } = usePayDecisionDialog();
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(PAY_DECISION_SORT_FIELDS);
  const [tabParam, setTabParam] = useUrlParam(PAY_DECISION_TAB_PARAM, { method: "replace" });
  const tab = payDecisionTabFromParam(tabParam);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "safety-pay-decisions",
    safetyPayDecisionsPayDecisionsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(
    () => withTabFilter(rulesToFiltersParam(rules, queryConfig), tab),
    [rules, queryConfig, tab],
  );
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);

  const queue = usePayDecisions({
    ...(filters ? { filters } : {}),
    ...(sortParam ? { sort: sortParam } : {}),
    ...(search ? { search } : {}),
  });

  const columns = useMemo(
    () =>
      withServerSortability(
        getPayDecisionColumns(driverPageHref),
        PAY_DECISION_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [driverPageHref, queryConfig?.sortable],
  );

  const filtered = rules.length > 0 || Boolean(search);

  return (
    // Inside the page's white panel: the line of copy, then the grid (its toolbar's own 12px inset).
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <p className="text-sm text-label-secondary">
        Charges Rooler proposes from the discipline ladders. Nothing reaches a settlement until
        someone approves it here — as computed, with another amount, or in installments — or waives
        it.
      </p>

      <DataGridTable
        tableId={TABLE_ID}
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={queue.rows}
        getRowId={(row) => row.uuid}
        serverSorting={{ sorting, onSortingChange }}
        isLoading={queue.isLoading}
        fetchNextPage={() => void queue.fetchNextPage()}
        hasNextPage={Boolean(queue.hasNext)}
        isFetchingNextPage={queue.isFetchingNextPage}
        onRowClick={(row) => openDecision(row.uuid)}
        emptyState={
          <p className="py-4 text-sm text-label-secondary">
            {filtered
              ? "No decisions match."
              : tab === "to_decide"
                ? "Nothing to decide."
                : "No pay decisions yet."}
          </p>
        }
        settingsButton="custom"
        renderToolbarLeft={() => (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <PillTabs
              ariaLabel="Pay decisions view"
              items={PAY_DECISION_TABS}
              value={tab}
              onChange={(next) => setTabParam(next === "to_decide" ? null : next)}
            />
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              className="flex-wrap"
              itemClassName={toolbarQuickFilterItemClass}
            />
            {queue.data && queue.total !== undefined ? (
              <span className="text-[13px] text-label-secondary">
                {queue.total} {queue.total === 1 ? "decision" : "decisions"}
              </span>
            ) : null}
          </div>
        )}
        renderToolbarRight={(_table, { settingsMenu }) => (
          <>
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search pay decisions"
              className="w-60"
            />
            <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
          </>
        )}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={queue.isError}
              error={queue.error}
              fallback="Couldn't load the pay decisions"
              onRetry={() => void queue.refetch()}
              isRetrying={queue.isFetching}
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

      <PayDecisionDialog />
    </div>
  );
}
