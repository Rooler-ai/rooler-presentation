"use client";

import { useMemo, useState } from "react";

import { useDebouncedValue, useUrlParam } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  ButtonsGroup,
  SearchField,
  toolbarDropdownTriggerClass,
  toolbarIconButtonClass,
  companyColumn,
  toolbarQuickFilterItemClass,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import type { CitationRead } from "@/shared/api/generated/models";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { IconChevronDown } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { useCitationsListQuery, useCitationsQueryConfig } from "../hooks/use-citation-queries";
import { ticketHref } from "../lib/citation-display";
import { TICKETS_SORT_FIELDS, getTicketsColumns } from "./tickets-columns";

/**
 * `?view=`: Open (the default, the server's `is_open`), the tickets an MVR
 * entry marked as possible duplicates (`needs_duplicate_check`), or every
 * ticket.
 */
export const TICKETS_VIEW_PARAM = "view";
const VIEWS = [
  { value: "open", label: "Open" },
  { value: "duplicates", label: "Needs duplicate check" },
  { value: "all", label: "All" },
] as const;
type TicketsView = (typeof VIEWS)[number]["value"];

/** Each view's server filter — the backend decides what is open or a possible duplicate. */
const VIEW_FILTER: Record<TicketsView, string | undefined> = {
  open: JSON.stringify({ is_open: { $eq: true } }),
  duplicates: JSON.stringify({ needs_duplicate_check: { $eq: true } }),
  all: undefined,
};

const EMPTY_TEXT: Record<TicketsView, string> = {
  open: "No open tickets. Tickets the drivers report and the ones you enter show up here.",
  duplicates:
    "No tickets to check. An MVR entry marks a ticket here when it may already be on file.",
  all: "No tickets yet. Enter one with “New ticket”.",
};

const toView = (value: string | null): TicketsView =>
  value === "all" || value === "duplicates" ? value : "open";

/**
 * Safety › Tickets' grid on the standard data grid, paged as it scrolls. The
 * toolbar leads with the view dropdown (Open / Needs duplicate check / All,
 * `?view=`), then search (number, charge, court, location, case number,
 * driver, truck, VIN), the `query-config` quick filters and the filter
 * panel. Headers sort on the server; a row opens the ticket's page.
 */
export function TicketsTable() {
  const router = useScopedRouter();
  const [viewParam, setViewParam] = useUrlParam(TICKETS_VIEW_PARAM, { method: "replace" });
  const view = toView(viewParam);
  const { data: queryConfig, isLoading: isConfigLoading } = useCitationsQueryConfig();
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(TICKETS_SORT_FIELDS);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const filters = useMemo(
    () => mergeFiltersJson(VIEW_FILTER[view], rulesToFiltersParam(rules, queryConfig)),
    [view, rules, queryConfig],
  );
  const list = useCitationsListQuery({ sort: sortParam, search, filters });
  const narrowed = Boolean(search) || rules.length > 0;

  // Several companies selected → each row says whose ticket it is (CLAUDE.md "Rows that carry company").
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => {
    const base = getTicketsColumns();
    const withCompany = showCompany
      ? [
          ...base.slice(0, 1),
          companyColumn<CitationRead>((citation) => citation.company, { enableSorting: false }),
          ...base.slice(1),
        ]
      : base;
    return withServerSortability(withCompany, TICKETS_SORT_FIELDS, queryConfig?.sortable);
  }, [showCompany, queryConfig?.sortable]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col p-3">
        <DataGridTable
          tableId="safety-tickets"
          autoHeight
          estimatedRowHeight={55}
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          columns={columns}
          data={list.rows}
          getRowId={(citation) => citation.uuid}
          serverSorting={{ sorting, onSortingChange }}
          enableUserColumnPinLeft
          isLoading={list.isLoading}
          fetchNextPage={() => void list.fetchNextPage()}
          hasNextPage={Boolean(list.hasNextPage)}
          isFetchingNextPage={list.isFetchingNextPage}
          onRowClick={(citation) => router.push(ticketHref(citation.uuid))}
          emptyState={
            list.isError ? (
              false
            ) : (
              <p className="py-8 text-center text-sm text-label-secondary">
                {narrowed ? "No tickets match these filters." : EMPTY_TEXT[view]}
              </p>
            )
          }
          settingsButton="custom"
          renderToolbarLeft={() => (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {/* The view, as the Claims board's Status dropdown: the default is Open. */}
              <Select
                value={view}
                onValueChange={(next) => setViewParam(next === "open" ? null : next)}
              >
                <SelectTrigger
                  aria-label="Show"
                  icon={IconChevronDown}
                  // As wide as its label: "Open" and "All" are short, the 130px minimum left it mostly empty.
                  className={cn(toolbarDropdownTriggerClass, "min-w-0 whitespace-nowrap")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VIEWS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <SearchField
                value={searchInput}
                onChange={setSearchInput}
                aria-label="Search tickets"
                placeholder="Number, charge, driver or truck"
                className="w-64"
              />
              <QueryQuickFilters
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                className="flex-wrap"
                itemClassName={toolbarQuickFilterItemClass}
              />
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
            </div>
          )}
          renderToolbarRight={(_table, { settingsMenu }) => (
            <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
          )}
          renderBeforeBody={
            <>
              <QueryFilterError
                isError={list.isError}
                error={list.error}
                fallback="Couldn't load the tickets"
                onRetry={() => void list.refetch()}
                isRetrying={list.isFetching}
              />
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                open={filtersOpen}
                onClose={() => setFiltersOpen(false)}
              />
            </>
          }
        />
      </div>
    </div>
  );
}
