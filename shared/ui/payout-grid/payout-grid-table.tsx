"use client";

import { useMemo, useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { formatCents } from "@/shared/lib/money-cents";
import {
  CompanyBadge,
  useShowCompanyColumn,
  type CompanyBadgeCompany,
} from "@/shared/ui/company-badge";
import { SearchField } from "@/shared/ui/search-field";
import { Button } from "@/shared/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/ui/components/empty";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { QueryFilterError } from "@/shared/ui/query-filters";

import {
  nextPayoutGridSort,
  sortPayoutGridLines,
  type PayoutGridModel,
  type PayoutGridSort,
  type PayoutGridSortKey,
} from "./model";

const HEAD =
  "sticky top-0 z-20 border-b border-line bg-surface-secondary px-3 py-2 text-xs font-medium whitespace-nowrap text-label-secondary";
const CELL = "border-b border-line px-3 py-2 whitespace-nowrap";
const FOOT =
  "sticky bottom-0 z-20 border-t border-line bg-surface-secondary px-3 py-2 font-semibold whitespace-nowrap text-label tabular-nums";
/** The name column stays put while the pay dates scroll under it. */
const PINNED = "sticky left-0 border-r border-line";

function SortHeader({
  sortKey,
  sort,
  onSort,
  align = "left",
  className,
  children,
}: {
  sortKey: PayoutGridSortKey;
  sort: PayoutGridSort | null;
  onSort: (key: PayoutGridSortKey) => void;
  align?: "left" | "right";
  className?: string;
  children: ReactNode;
}) {
  const direction = sort?.key === sortKey ? sort.direction : null;
  return (
    <th
      scope="col"
      aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}
      className={cn(HEAD, align === "right" ? "text-right" : "text-left", className)}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-label focus-visible:ring-2 focus-visible:ring-primary/30"
      >
        {children}
        <span aria-hidden className={cn("text-[10px]", direction ? "text-label" : "opacity-0")}>
          {direction === "desc" ? "▼" : "▲"}
        </span>
      </button>
    </th>
  );
}

/** A column between the name and the pay dates: the person's terms, truck, rate… */
export interface PayoutGridColumn<Row> {
  id: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  className?: string;
}

export interface PayoutGridTableProps<Row> {
  /** The grid; `undefined` while it loads or when it failed. */
  model: PayoutGridModel<Row> | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
  /** The range is longer than the grid takes: nothing is requested, and this is said instead. */
  rangeTooLong?: boolean;
  /** The longest range the grid takes, in days — for the "too long" message. */
  maxDays: number;
  /** Who a row is about, as the first column's header: "Driver", "Employee". */
  nameHeader: string;
  /** The same, counted: "1 driver", "3 drivers". */
  noun: { one: string; many: string };
  /** The row's company — shown in its own column only under several companies. */
  companyOf: (row: Row) => CompanyBadgeCompany;
  /** The columns between the name and the pay dates. */
  columns: readonly PayoutGridColumn<Row>[];
  /** The name is a link that opens the person's own figures. */
  onOpenRow: (row: Row) => void;
  /** Show the "Total balance" column (open balances, as of now). */
  showBalance?: boolean;
  /** The accounting note's cell; the column is left out without it. */
  renderNote?: (row: Row) => ReactNode;
  emptyTitle: string;
  emptyDescription: string;
}

/**
 * A payout grid as a table — every person who was paid inside the range or is
 * still owed, one column per pay date, then Total paid, Amount due (and Total
 * balance and the accounting note where the grid has them). Hand-drawn rather
 * than `DataGridTable`: the columns are the response's `dates`, which change
 * with every range, and the grid would keep a stored column layout per date.
 * Not paged — search and sorting are done here; the totals row is the
 * backend's, shown only over the full list.
 */
export function PayoutGridTable<Row>({
  model,
  isLoading,
  isError,
  error,
  onRetry,
  isRetrying,
  rangeTooLong = false,
  maxDays,
  nameHeader,
  noun,
  companyOf,
  columns,
  onOpenRow,
  showBalance = false,
  renderNote,
  emptyTitle,
  emptyDescription,
}: PayoutGridTableProps<Row>) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<PayoutGridSort | null>(null);
  const showCompany = useShowCompanyColumn();

  const all = useMemo(() => model?.lines ?? [], [model]);
  const lines = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const found = needle
      ? all.filter(
          (line) =>
            line.name.toLowerCase().includes(needle) ||
            (companyOf(line.row).name ?? "").toLowerCase().includes(needle),
        )
      : all;
    return sortPayoutGridLines(found, sort);
  }, [all, search, sort, companyOf]);
  const onSort = (key: PayoutGridSortKey) => setSort((current) => nextPayoutGridSort(current, key));
  // The backend's totals cover every row — they are not shown over a narrowed list.
  const narrowed = lines.length !== all.length;
  const dates = model?.dates ?? [];
  const many = noun.many;

  if (rangeTooLong) {
    return (
      <Empty className="min-h-[320px] flex-1 border border-dashed border-line">
        <EmptyHeader>
          <EmptyTitle>The range is too long for the payout grid</EmptyTitle>
          <EmptyDescription>
            The grid covers at most {maxDays} days of pay dates. Pick a shorter range.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={`Search ${noun.one}`}
          aria-label={`Search the payout grid by ${noun.one}`}
          className="w-[240px]"
        />
        {model ? (
          <span className="text-sm text-label-secondary">
            {narrowed ? `${lines.length} of ${all.length}` : all.length}{" "}
            {all.length === 1 ? noun.one : many} · {dates.length}{" "}
            {dates.length === 1 ? "pay date" : "pay dates"}
          </span>
        ) : null}
      </div>

      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load the payout grid"
        onRetry={onRetry}
        isRetrying={isRetrying}
      />

      {isLoading ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading the payout grid">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-10 rounded-xl" />
          ))}
        </div>
      ) : isError || !model ? null : all.length === 0 ? (
        <Empty className="min-h-[320px] flex-1 border border-dashed border-line">
          <EmptyHeader>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            <EmptyDescription>{emptyDescription}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : lines.length === 0 ? (
        <Empty className="min-h-[240px] flex-1 border border-dashed border-line">
          <EmptyHeader>
            <EmptyTitle>
              No {noun.one} matches “{search.trim()}”
            </EmptyTitle>
          </EmptyHeader>
          <Button variant="outline" onClick={() => setSearch("")}>
            Clear search
          </Button>
        </Empty>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-max border-separate border-spacing-0 text-sm text-label">
            <thead>
              <tr>
                <SortHeader
                  sortKey="name"
                  sort={sort}
                  onSort={onSort}
                  className={cn(PINNED, "z-30 min-w-[200px]")}
                >
                  {nameHeader}
                </SortHeader>
                {showCompany ? (
                  <th scope="col" className={cn(HEAD, "text-left")}>
                    Company
                  </th>
                ) : null}
                {columns.map((column) => (
                  <th key={column.id} scope="col" className={cn(HEAD, "text-left")}>
                    {column.header}
                  </th>
                ))}
                {dates.map((date, index) => (
                  <SortHeader key={date} sortKey={index} sort={sort} onSort={onSort} align="right">
                    {formatDate(date)}
                  </SortHeader>
                ))}
                <SortHeader sortKey="totalPaid" sort={sort} onSort={onSort} align="right">
                  Total paid
                </SortHeader>
                <SortHeader
                  sortKey="due"
                  sort={sort}
                  onSort={onSort}
                  align="right"
                  className="border-l text-primary"
                >
                  Amount due
                </SortHeader>
                {showBalance ? (
                  <SortHeader
                    sortKey="balance"
                    sort={sort}
                    onSort={onSort}
                    align="right"
                    className="border-l"
                  >
                    Total balance
                  </SortHeader>
                ) : null}
                {renderNote ? (
                  <th scope="col" className={cn(HEAD, "min-w-[240px] text-left")}>
                    Accounting note
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id} className="group">
                  <th
                    scope="row"
                    className={cn(
                      CELL,
                      PINNED,
                      "z-10 bg-surface text-left font-normal group-hover:bg-surface-secondary",
                    )}
                  >
                    <Button
                      variant="link"
                      className="h-auto max-w-[260px] justify-start p-0 text-sm font-medium"
                      onClick={() => onOpenRow(line.row)}
                    >
                      <span className="truncate">{line.name || "Open"}</span>
                    </Button>
                  </th>
                  {showCompany ? (
                    <td className={CELL}>
                      <CompanyBadge company={companyOf(line.row)} />
                    </td>
                  ) : null}
                  {columns.map((column) => (
                    <td key={column.id} className={cn(CELL, column.className)}>
                      {column.cell(line.row)}
                    </td>
                  ))}
                  {line.cells.map((cents, index) => (
                    <td key={dates[index]} className={cn(CELL, "text-right tabular-nums")}>
                      {cents === null ? null : formatCents(cents)}
                    </td>
                  ))}
                  <td className={cn(CELL, "text-right tabular-nums")}>
                    {formatCents(line.totalPaid)}
                  </td>
                  <td
                    className={cn(
                      CELL,
                      "border-l bg-primary/[0.06] text-right tabular-nums",
                      line.due !== 0 ? "font-semibold text-label" : "text-label-tertiary",
                    )}
                  >
                    {formatCents(line.due)}
                  </td>
                  {showBalance ? (
                    <td className={cn(CELL, "border-l text-right tabular-nums")}>
                      {formatCents(line.balance)}
                    </td>
                  ) : null}
                  {renderNote ? (
                    <td className={cn(CELL, "max-w-[360px] min-w-[240px] whitespace-normal")}>
                      {renderNote(line.row)}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
            {narrowed ? null : (
              <tfoot>
                <tr>
                  <th scope="row" className={cn(FOOT, PINNED, "z-30 text-left")}>
                    Total
                  </th>
                  {columns.length + (showCompany ? 1 : 0) > 0 ? (
                    <td className={FOOT} colSpan={columns.length + (showCompany ? 1 : 0)} />
                  ) : null}
                  {model.totals.byDate.map((cents, index) => (
                    <td key={dates[index]} className={cn(FOOT, "text-right")}>
                      {cents === null ? null : formatCents(cents)}
                    </td>
                  ))}
                  <td className={cn(FOOT, "text-right")}>{formatCents(model.totals.totalPaid)}</td>
                  <td className={cn(FOOT, "border-l text-right text-primary")}>
                    {formatCents(model.totals.totalDue)}
                  </td>
                  {(showBalance ? 1 : 0) + (renderNote ? 1 : 0) > 0 ? (
                    <td
                      className={cn(FOOT, "border-l")}
                      colSpan={(showBalance ? 1 : 0) + (renderNote ? 1 : 0)}
                    />
                  ) : null}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}
