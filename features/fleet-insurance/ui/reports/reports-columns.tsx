"use client";

import type { ReportRead } from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import {
  reportMilesLabel,
  reportPeriodLabel,
  reportPolicyLabel,
  reportStatusOf,
} from "../../lib/reports";
import { INSURANCE_TONE_PILL_CLASS } from "../../model/types";

const Empty = () => <span className="text-label-tertiary">—</span>;

export function ReportStatusPill({ status }: { status: string }) {
  const { label, tone } = reportStatusOf(status);
  return <OutlineStatusBadge label={label} className={INSURANCE_TONE_PILL_CLASS[tone]} />;
}

/**
 * The usage reports list: policy, period, due date, units, unit-days, drivers
 * on the schedule, miles + source, status. Period and Status sort on the server (`REPORT_SORT_FIELDS`).
 */
export function getReportsColumns(): ColumnDef<ReportRead>[] {
  return [
    {
      id: "policy",
      accessorFn: (row) => reportPolicyLabel(row),
      header: "Policy",
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-label">{reportPolicyLabel(row.original)}</span>
          {row.original.coverage?.label ? (
            <span className="truncate text-xs text-label-secondary">
              {row.original.coverage.label}
            </span>
          ) : null}
        </div>
      ),
      size: 240,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "period",
      accessorKey: "period_start",
      header: "Period",
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate">
            {reportPeriodLabel(row.original.period_start, row.original.period_end)}
          </span>
          <span className="truncate text-xs text-label-secondary">
            {formatDate(row.original.period_start)} – {formatDate(row.original.period_end)}
          </span>
        </div>
      ),
      size: 220,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "due_on",
      accessorKey: "due_on",
      header: "Due",
      cell: ({ row }) =>
        row.original.due_on ? (
          <span className="truncate">{formatDate(row.original.due_on)}</span>
        ) : (
          <Empty />
        ),
      size: 120,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "units_in_service",
      accessorKey: "units_in_service",
      header: "Units in service",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.units_in_service.toLocaleString("en-US")}
        </span>
      ),
      size: 140,
      minSize: 110,
    },
    {
      id: "unit_days",
      accessorKey: "unit_days",
      header: "Unit-days",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.unit_days.toLocaleString("en-US")}</span>
      ),
      size: 120,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "drivers_on_schedule",
      accessorKey: "drivers_on_schedule",
      header: "Drivers",
      cell: ({ row }) =>
        row.original.drivers_on_schedule == null ? (
          <Empty />
        ) : (
          <span className="tabular-nums">
            {row.original.drivers_on_schedule.toLocaleString("en-US")}
          </span>
        ),
      size: 100,
      minSize: 80,
      enableSorting: false,
    },
    {
      id: "miles",
      accessorKey: "miles",
      header: "Miles",
      cell: ({ row }) => {
        const { miles, source } = reportMilesLabel(row.original);
        if (miles === "—") return <Empty />;
        return (
          <div className="flex min-w-0 flex-col">
            <span className="truncate tabular-nums">{miles}</span>
            {source ? (
              <span className="truncate text-xs text-label-secondary">{source}</span>
            ) : null}
          </div>
        );
      },
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const report = row.original;
        const sentTo = report.sent_to ?? [];
        return (
          <div className="flex min-w-0 items-center gap-2">
            <ReportStatusPill status={report.status} />
            {report.sent_at ? (
              <span
                className={cn("min-w-0 truncate text-xs text-label-secondary")}
                title={sentTo.join(", ") || undefined}
              >
                {formatDateTime(report.sent_at)}
                {sentTo.length > 0 ? ` · ${sentTo.join(", ")}` : null}
              </span>
            ) : null}
          </div>
        );
      },
      size: 320,
      minSize: 160,
      enableSorting: false,
    },
  ];
}
