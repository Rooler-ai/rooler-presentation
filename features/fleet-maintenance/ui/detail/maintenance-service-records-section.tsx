"use client";

import { GridTable, gridTableBodyCellClass, gridTableHeadCellClass } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconCheckCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useMaintenanceRecordsQuery } from "../../hooks/use-maintenance-detail-query";
import { formatDate, formatMiles } from "../../lib/formatters";

export interface MaintenanceServiceRecordsSectionProps {
  maintenanceUuid: string;
  onMarkServiced: () => void;
  /** `maintenance:update` — the "Mark serviced" button is not rendered without it. */
  canMarkServiced?: boolean;
}

const COLUMN_COUNT = 6;

/**
 * "Service history" card — every time the item was serviced, on the shared
 * child-record grid, plus the "Mark serviced" entry point. Live in both page
 * modes: a service record is its own record, not part of the Edit draft.
 */
export function MaintenanceServiceRecordsSection({
  maintenanceUuid,
  onMarkServiced,
  canMarkServiced = true,
}: MaintenanceServiceRecordsSectionProps) {
  const { data: records, isLoading, isError } = useMaintenanceRecordsQuery(maintenanceUuid);
  const rows = records ?? [];

  return (
    <section className="flex min-h-px flex-1 flex-col gap-3 bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg/6 font-semibold text-label">Service history</h2>
        {canMarkServiced ? (
          <Button type="button" variant="outline" className="h-9 px-3" onClick={onMarkServiced}>
            <IconCheckCircle className="size-4" aria-hidden="true" />
            Mark serviced
          </Button>
        ) : null}
      </div>

      <GridTable minWidth="min-w-[860px]">
        <TableHeader className="bg-surface-secondary">
          <TableRow className="border-line hover:bg-transparent">
            <TableHead className={cn(gridTableHeadCellClass, "w-[130px]")}>Serviced</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[130px]")}>Odometer</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[180px]")}>By</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[130px]")}>Work order</TableHead>
            <TableHead className={gridTableHeadCellClass}>Note</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[130px]")}>Logged</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 2 }, (_, index) => (
              <TableRow key={index} className="border-line hover:bg-transparent">
                <TableCell colSpan={COLUMN_COUNT} className="h-10 px-4 py-0">
                  <Skeleton className="h-3 w-2/3 rounded-sm" />
                </TableCell>
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow className="border-line hover:bg-transparent">
              <TableCell
                colSpan={COLUMN_COUNT}
                className="h-10 px-4 py-0 text-center text-sm/5 text-label-secondary"
              >
                {isError ? "Service records could not be loaded." : "No service records yet."}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((record) => (
              <TableRow key={record.uuid} className="border-line hover:bg-transparent">
                <TableCell className={gridTableBodyCellClass}>
                  {formatDate(record.completed_at)}
                </TableCell>
                <TableCell className={cn(gridTableBodyCellClass, "tabular-nums")}>
                  {formatMiles(record.odometer_at_service)}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="block truncate">{record.completed_by?.full_name ?? "—"}</span>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {record.work_order?.work_order_number != null
                    ? `WO #${record.work_order.work_order_number}`
                    : "—"}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="block truncate" title={record.note ?? undefined}>
                    {record.note ?? "—"}
                  </span>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {formatDate(record.created_at)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </GridTable>
    </section>
  );
}
