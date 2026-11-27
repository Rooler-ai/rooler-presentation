"use client";

import type { ViolationInspectionGrid } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { TruncatedText } from "@/shared/ui";
import {
  dataGridHeaderBase,
  dataGridHeaderCellBase,
  dataGridHeaderRowShadow,
} from "@/shared/ui/data-grid-table/grid-styles";

import { GRID_BASIC_ORDER, gridRowSub, shortDay, type ScoredBasic } from "../lib/violation-board";
import { ReportLink } from "./violation-bits";

/** The column heads (Figma 6046:88676). */
const GRID_HEADS: Record<ScoredBasic, string> = {
  UD: "Unsafe Driving",
  HOS: "HOS",
  VM: "Vehicle Maint.",
  DF: "Driver Fitness",
  CS: "Subst. & alcohol",
  HM: "Hazmat",
};

const th = cn(dataGridHeaderCellBase, "h-11 py-2 text-sm whitespace-nowrap");
const td = "h-14 px-3 align-middle text-sm font-medium text-label tabular-nums";

/** A count or points figure; none reads as the app's muted dash. */
const figure = (value: number) =>
  value > 0 ? value : <span className="text-muted-foreground">—</span>;

/**
 * "By inspection" (Figma 6046:88662): points per BASIC per inspection (server
 * order: total, then newest) in the data grid's look with a line between the
 * columns — the inspection (its date and the report link over the level,
 * state, driver and OOS line), one column per BASIC (HM only for a hazmat
 * carrier), the not-scored count and the total. The BASIC cards above carry
 * the period's totals.
 */
export function ByInspectionView({
  grid,
  withHazmat,
  today,
}: {
  grid: ViolationInspectionGrid;
  withHazmat: boolean;
  today: Date;
}) {
  const basics = GRID_BASIC_ORDER.filter((b) => b !== "HM" || withHazmat);
  return (
    // The frame scrolls (both ways), so the header stays on top as the grid's does.
    <div className="min-h-0 overflow-auto rounded-xl border border-line">
      <table className="w-full min-w-[1040px] table-fixed border-collapse">
        <colgroup>
          <col />
          {basics.map((basic) => (
            <col key={basic} className="w-[130px]" />
          ))}
          <col className="w-[130px]" />
          <col className="w-[130px]" />
        </colgroup>
        <thead className={cn("sticky top-0 z-10", dataGridHeaderBase, dataGridHeaderRowShadow)}>
          <tr className="divide-x divide-line">
            <th className={th}>Inspection</th>
            {basics.map((basic) => (
              <th key={basic} className={th}>
                {GRID_HEADS[basic]}
              </th>
            ))}
            <th className={th} title="Size and weight and other violations SMS doesn’t score">
              Not scored
            </th>
            <th className={th}>Total</th>
          </tr>
        </thead>
        <tbody>
          {grid.items.map((row) => (
            <tr
              key={row.inspection.uuid}
              className="divide-x divide-line border-b border-line last:border-b-0 hover:bg-surface-secondary"
            >
              <td className="h-14 px-3 align-middle">
                <span className="flex min-w-0 flex-col gap-0.5 font-medium">
                  <span className="flex min-w-0 items-baseline gap-1">
                    <span className="shrink-0 text-sm/5 text-label">
                      {shortDay(row.inspection.inspection_date, today)}
                    </span>
                    <ReportLink
                      inspectionUuid={row.inspection.uuid}
                      reportNumber={row.inspection.report_number}
                      className="truncate text-xs/4"
                    />
                  </span>
                  <TruncatedText className="text-xs/4 text-label-tertiary">
                    {gridRowSub(row.inspection, row.oos_count)}
                  </TruncatedText>
                </span>
              </td>
              {basics.map((basic) => (
                <td key={basic} className={td}>
                  {figure(row.points_by_basic[basic] ?? 0)}
                </td>
              ))}
              <td className={td}>{figure(row.not_scored_count)}</td>
              <td className={td}>{figure(row.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
