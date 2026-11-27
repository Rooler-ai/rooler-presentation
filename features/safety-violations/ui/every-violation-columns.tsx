"use client";

import { CODE_NOT_LISTED_HINT, isCodeNotListed, safetyBasicMeta } from "@/entities/safety";
import type { ViolationRow } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { TruncatedText } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { driverText, shortDay } from "../lib/violation-board";
import { PointsHeader } from "./by-code-view";
import { BasicDot, PointsText, ReportLink, StatusText } from "./violation-bits";

/**
 * "Every violation" on the data grid (Figma 6046:88818): newest first — No ·
 * Date (the day over the report link) · Violation (code and description over
 * the BASIC, OOS marked; struck through once removed) · Driver · Unit · Points
 * · Status (the app's dot + label).
 */
export const getEveryViolationColumns = (today: Date): ColumnDef<ViolationRow>[] => [
  {
    id: "no",
    header: "No",
    // Room for the header's drag handle beside "No".
    size: 84,
    minSize: 76,
    enableSorting: false,
    cell: ({ row }) => (
      <span className="w-full text-center text-xs/4 font-medium tabular-nums">{row.index + 1}</span>
    ),
  },
  {
    id: "date",
    accessorFn: (row) => row.inspection.inspection_date ?? "",
    header: "Date",
    size: 140,
    minSize: 110,
    cell: ({ row }) => (
      <span className="flex min-w-0 flex-col gap-0.5 font-medium">
        <span className="text-sm/5 text-label">
          {shortDay(row.original.inspection.inspection_date, today)}
        </span>
        <ReportLink
          inspectionUuid={row.original.inspection.uuid}
          reportNumber={row.original.inspection.report_number}
          className="truncate text-xs/4"
        />
      </span>
    ),
  },
  {
    id: "violation",
    accessorKey: "description",
    header: "Violation",
    size: 560,
    minSize: 280,
    // Takes the width the other columns leave, as the frame's Violation does.
    meta: { grow: true },
    cell: ({ row }) => {
      const violation = row.original;
      const basic = safetyBasicMeta(violation.basic);
      return (
        <span className="flex min-w-0 flex-col gap-0.5 font-medium">
          <TruncatedText
            className={cn("text-sm/5 text-label", violation.removed && "line-through")}
          >
            {`${violation.code} ${violation.description ?? ""}`.trim()}
          </TruncatedText>
          <span className="flex min-w-0 items-center gap-1.5 text-xs/4 text-label-secondary">
            <BasicDot basic={violation.basic} className="rounded-full" />
            <TruncatedText>
              {[
                violation.basic === "none" ? "Not scored by SMS" : basic.shortName,
                violation.out_of_service ? "Out of service" : null,
                isCodeNotListed(violation) ? CODE_NOT_LISTED_HINT : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </TruncatedText>
          </span>
        </span>
      );
    },
  },
  {
    id: "driver",
    accessorFn: (row) => driverText(row, "none"),
    header: "Driver",
    size: 160,
    minSize: 120,
    cell: ({ row }) => (
      <TruncatedText className="text-sm font-medium">
        {driverText(row.original, "none")}
      </TruncatedText>
    ),
  },
  {
    id: "unit",
    accessorKey: "unit_label",
    header: "Unit",
    size: 160,
    minSize: 110,
    cell: ({ row }) => (
      <TruncatedText className="text-sm font-medium">{row.original.unit_label}</TruncatedText>
    ),
  },
  {
    id: "points",
    accessorFn: (row) => (row.removed ? 0 : row.points_today),
    header: () => <PointsHeader />,
    size: 140,
    minSize: 90,
    cell: ({ row }) => (
      <PointsText
        value={row.original.removed ? 0 : row.original.points_today}
        className="text-sm font-medium"
      />
    ),
  },
  {
    id: "status",
    accessorFn: (row) => row.status.code,
    header: "Status",
    size: 220,
    minSize: 150,
    cell: ({ row }) => (
      <StatusText status={row.original.status} today={today} className="text-sm font-medium" />
    ),
  },
];
