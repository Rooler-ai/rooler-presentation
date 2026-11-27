"use client";

import type { SmsOutlook } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { GridTable, gridTableBodyCellClass, gridTableHeadCellClass } from "@/shared/ui/grid-table";

import { matrixRow, type MeasureTrend } from "../lib/outlook-cards";
import { columnLabel, dayLabel } from "../lib/outlook-dates";
import { BasicSquare } from "./outlook-bits";

const CELL_CLASSES: Record<MeasureTrend, string> = {
  better: "bg-accent-green/10 text-accent-green",
  worse: "bg-accent-red/10 text-accent-red",
  same: "text-label",
  zero: "text-label-tertiary",
};

/** "Monthly snapshots": every shown BASIC × Now + each future snapshot. */
export function SnapshotsTable({ outlook }: { outlook: SmsOutlook }) {
  const basics = outlook.basics.filter((b) => b.shown);
  const lastSnapshot = dayLabel(outlook.last_snapshot_date, outlook.today);

  return (
    <section aria-labelledby="sms-monthly-snapshots" className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="sms-monthly-snapshots" className="text-[15px]/6 font-semibold text-label">
          Monthly snapshots
        </h2>
        <p className="text-[13px]/5 text-label-secondary">
          FMCSA updates SMS once a month; columns follow the last snapshot
          {lastSnapshot ? ` (${lastSnapshot})` : ""}. Lower is better.
        </p>
      </div>
      <GridTable minWidth="min-w-[1100px]" className="[&_table]:border-collapse">
        <TableHeader className="bg-surface-secondary">
          <TableRow>
            <TableHead
              scope="col"
              className={cn(gridTableHeadCellClass, "w-[170px] text-left text-xs")}
            >
              BASIC
            </TableHead>
            {outlook.snapshots.map((s, i) => (
              <TableHead
                key={s.date}
                scope="col"
                className={cn(gridTableHeadCellClass, "text-right text-xs")}
              >
                {columnLabel(s.date, i)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {basics.map((basic) => (
            <TableRow key={basic.key}>
              <TableCell className={cn(gridTableBodyCellClass, "text-sm font-medium")}>
                <span className="flex items-center gap-2">
                  <BasicSquare basic={basic.key} />
                  {basic.name}
                </span>
              </TableCell>
              {matrixRow(outlook, basic.key).map((cell, i) => (
                <TableCell
                  key={outlook.snapshots[i]?.date ?? i}
                  className={cn(gridTableBodyCellClass, "px-1 text-right")}
                >
                  <span
                    title={cell.title}
                    className={cn(
                      "inline-block rounded-md px-1 py-[3px] font-mono text-[13px] tabular-nums",
                      CELL_CLASSES[cell.trend],
                    )}
                  >
                    {cell.value}
                  </span>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </GridTable>
      <p className="text-xs text-label-secondary">
        Green: lower than the month before. Red: higher. A measure can rise with no new violation
        when older clean inspections lose weight faster than the violations.
      </p>
    </section>
  );
}
