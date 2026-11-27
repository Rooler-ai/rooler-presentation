"use client";

import { useMemo, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { ButtonsGroup, PillTabs, SearchField, toolbarDropdownTriggerClass } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconChevronDown, IconXClose } from "@/shared/ui/icons";

import {
  useViolationCodeGroupsQuery,
  useViolationInspectionGridQuery,
  useViolationRowsQuery,
} from "../hooks/use-violations-queries";
import {
  VIOLATION_VIEW_LABELS,
  type ViolationBasicFilter,
  type ViolationTableFilters,
  type ViolationUnitKind,
  type ViolationView,
} from "../model/types";
import { basicFilterName } from "./basic-filter-cards";
import { ByCodeView } from "./by-code-view";
import { ByInspectionView } from "./by-inspection-view";
import { getEveryViolationColumns } from "./every-violation-columns";

const VIEW_OPTIONS = (Object.keys(VIOLATION_VIEW_LABELS) as ViolationView[]).map((value) => ({
  value,
  label: VIOLATION_VIEW_LABELS[value],
}));

const ALL_UNITS = "all";
const UNIT_OPTIONS: { value: ViolationUnitKind | typeof ALL_UNITS; label: string }[] = [
  { value: ALL_UNITS, label: "Driver, truck and trailer" },
  { value: "driver", label: "Driver violations" },
  { value: "truck", label: "Truck violations" },
  { value: "trailer", label: "Trailer violations" },
];

export interface ViolationsTableCardProps {
  view: ViolationView;
  onViewChange: (view: ViolationView) => void;
  /** The filters the queries use (search already debounced). */
  filters: ViolationTableFilters;
  /** The search box's live text. */
  searchText: string;
  onSearchTextChange: (value: string) => void;
  onUnitKindChange: (unitKind: ViolationUnitKind | null) => void;
  onClearBasic: () => void;
  withHazmat: boolean;
  today: Date;
}

/**
 * The views on the standard data grid. The toolbar (Figma 6046:88348, the
 * Claims board's): the view tabs and a card's BASIC chip on the left; search,
 * the unit select and the settings cell on the right (CSV is in the page
 * header). "Every violation" is grid rows
 * (paged as it scrolls), "By code" and "By inspection" render through
 * `bodyOverride` with their own aggregation layouts.
 */
export function ViolationsTableCard({
  view,
  onViewChange,
  filters,
  searchText,
  onSearchTextChange,
  onUnitKindChange,
  onClearBasic,
  withHazmat,
  today,
}: ViolationsTableCardProps) {
  const codes = useViolationCodeGroupsQuery(filters, view === "code");
  const grid = useViolationInspectionGridQuery(filters, view === "inspection");
  const rows = useViolationRowsQuery(filters, view === "none");

  const columns = useMemo(() => getEveryViolationColumns(today), [today]);

  // The aggregated views carry their own loading / error / empty states.
  const override =
    view === "code" ? (
      <ViewBody
        query={codes}
        isEmpty={codes.data?.items.length === 0}
        rowClassName="h-11"
        render={() => <ByCodeView groups={codes.data!.items} today={today} />}
      />
    ) : view === "inspection" ? (
      <ViewBody
        query={grid}
        isEmpty={grid.data?.items.length === 0}
        rowClassName="h-14"
        render={() => <ByInspectionView grid={grid.data!} withHazmat={withHazmat} today={today} />}
      />
    ) : undefined;

  return (
    // Fills the board's table panel; the grid caps at it and scrolls inside.
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      {view === "none" && rows.isError ? (
        <CompactErrorFallback
          message="Couldn't load the violations."
          onRetry={() => void rows.refetch()}
          className="mb-2"
        />
      ) : null}
      <DataGridTable
        tableId="safety-violations"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows.rows}
        getRowId={(row) => row.uuid}
        isLoading={view === "none" && rows.isLoading}
        fetchNextPage={() => void rows.fetchNextPage()}
        hasNextPage={view === "none" && Boolean(rows.hasNext)}
        isFetchingNextPage={rows.isFetchingNextPage}
        bodyOverride={override}
        emptyState={
          <p className="py-8 text-center text-sm text-label-secondary">
            No violations match in this period.
          </p>
        }
        // The settings gear is a cell of the right-hand group, as on Claims.
        settingsButton="custom"
        renderToolbarLeft={() => (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <PillTabs ariaLabel="View" items={VIEW_OPTIONS} value={view} onChange={onViewChange} />
            {filters.basic ? (
              <BasicFilterChip basic={filters.basic} onClear={onClearBasic} />
            ) : null}
          </div>
        )}
        renderToolbarRight={(_table, { settingsMenu }) => (
          <>
            <SearchField
              value={searchText}
              onChange={onSearchTextChange}
              aria-label="Search violations"
              className="w-60"
            />
            <Select
              value={filters.unitKind ?? ALL_UNITS}
              onValueChange={(value) =>
                onUnitKindChange(value === ALL_UNITS ? null : (value as ViolationUnitKind))
              }
            >
              <SelectTrigger
                aria-label="Unit"
                icon={IconChevronDown}
                className={cn(toolbarDropdownTriggerClass, "min-w-[200px] whitespace-nowrap")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {UNIT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* The Claims board's 36px cell, not the group's default 44px. */}
            <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
          </>
        )}
      />
    </div>
  );
}

/** An aggregated view's body: skeletons → retry → empty → the view, dimmed while it refreshes. */
function ViewBody({
  query,
  isEmpty,
  rowClassName,
  render,
}: {
  query: {
    isPending: boolean;
    isError: boolean;
    data: unknown;
    isPlaceholderData: boolean;
    refetch: () => unknown;
  };
  isEmpty: boolean;
  /** The view's row height, so the skeleton's rows are the loaded ones'. */
  rowClassName: string;
  render: () => ReactNode;
}) {
  if (query.isPending) {
    // The view's own frame: the header strip over its rows, each with bars.
    return (
      <div aria-hidden className="overflow-hidden rounded-xl border border-line">
        <div className="h-11 border-b border-line bg-surface-secondary" />
        {Array.from({ length: 5 }, (_, i) => (
          <div
            key={i}
            className={cn(
              "flex items-center gap-6 border-b border-line px-3 last:border-b-0",
              rowClassName,
            )}
          >
            <Skeleton className="h-4 w-28 shrink-0" />
            <Skeleton className="h-4 max-w-[420px] flex-1" />
            <Skeleton className="h-4 w-16 shrink-0" />
            <Skeleton className="h-4 w-12 shrink-0" />
          </div>
        ))}
      </div>
    );
  }
  if (query.isError && !query.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load the violations."
        onRetry={() => void query.refetch()}
        className="m-3"
      />
    );
  }
  if (isEmpty) {
    return (
      <p className="py-8 text-center text-sm text-label-secondary">
        No violations match in this period.
      </p>
    );
  }
  // Holds the view in the grid's place; the view's own frame scrolls, as the grid's does.
  return (
    <div
      className={cn(
        "flex min-h-0 flex-col",
        query.isPlaceholderData && "opacity-60 transition-opacity",
      )}
    >
      {render()}
    </div>
  );
}

function BasicFilterChip({ basic, onClear }: { basic: ViolationBasicFilter; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary/40 bg-primary/10 px-3 text-[13px] text-primary"
    >
      {basicFilterName(basic)}
      <IconXClose className="size-3.5" aria-hidden />
      <span className="sr-only">Remove filter</span>
    </button>
  );
}
