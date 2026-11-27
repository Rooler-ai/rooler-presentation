"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import {
  CompanyBadge,
  DisclosureSection,
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
} from "@/shared/ui";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import type { ByCompany } from "../model/types";

/** One figure column of a per-company table. */
export interface ByCompanyColumn<T> {
  id: string;
  header: string;
  cell: (figures: T) => ReactNode;
}

interface ByCompanyTableProps<T> {
  /** The aggregate's `byCompany` — the table renders nothing while it is `null`. */
  rows: ByCompany<T> | undefined;
  columns: readonly ByCompanyColumn<T>[];
  /** Tailwind min-width of the table — it scrolls sideways below it. */
  minWidth?: string;
  className?: string;
}

/**
 * "By company" — a collapsed disclosure under an aggregate widget with each
 * selected company's own figures (the widget itself shows the selection-wide
 * sum). Renders only when the backend sent a breakdown, i.e. the request
 * spanned two or more companies — the selection hooks are never consulted, so
 * the table and the numbers above it always come from the same response. A
 * company's badge narrows `?company=` to it.
 */
export function ByCompanyTable<T>({ rows, columns, minWidth, className }: ByCompanyTableProps<T>) {
  if (!rows?.length) return null;

  return (
    <DisclosureSection
      title={`By company (${rows.length})`}
      className={cn("bg-surface-card", className)}
    >
      <GridTable minWidth={minWidth}>
        <TableHeader className="bg-surface-secondary">
          <TableRow className="border-line hover:bg-transparent">
            <TableHead className={cn(gridTableHeadCellClass, "w-[180px]")}>Company</TableHead>
            {columns.map((column) => (
              <TableHead key={column.id} className={cn(gridTableHeadCellClass, "text-right")}>
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ company, figures }) => (
            <TableRow key={company.uuid} className="border-line hover:bg-transparent">
              <TableCell className={cn(gridTableBodyCellClass, "px-3")}>
                <CompanyBadge company={company} narrowOnClick />
              </TableCell>
              {columns.map((column) => (
                <TableCell
                  key={column.id}
                  className={cn(gridTableBodyCellClass, "px-3 text-right tabular-nums")}
                >
                  {column.cell(figures)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </GridTable>
    </DisclosureSection>
  );
}
