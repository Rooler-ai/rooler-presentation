"use client";

import type { ReactNode } from "react";

import { formatMoney } from "@/shared/lib/format";
import {
  GridRowIconButton,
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
import { IconEdit02, IconTrash01 } from "@/shared/ui/icons";

import { COVERS_UNITS_LABEL, SCHEDULE_TYPE_LABEL } from "../../lib/coverages";
import { coverageLimitText } from "../../lib/policies";

/** What one row shows: the saved coverage and a coverage still in the create form both map to it. */
export interface PolicyCoverageRow {
  id: string;
  label: string;
  limits: Record<string, unknown> | null | undefined;
  deductible: string | null;
  scheduleType: string | null;
  coversUnits: string | null;
  claimsEmail: string | null;
  active: boolean;
  /** Under the name: "Filled in from FMCSA" and its Confirm. */
  note?: ReactNode;
}

const dash = <span className="text-label-tertiary">—</span>;

/** A policy's coverages, on the detail page and the create page. No handlers = read-only. */
export function PolicyCoveragesGrid({
  rows,
  onEdit,
  onRemove,
}: {
  rows: readonly PolicyCoverageRow[];
  onEdit?: (id: string) => void;
  onRemove?: (id: string) => void;
}) {
  const hasActions = Boolean(onEdit || onRemove);
  return (
    <div className="min-w-0">
      <GridTable minWidth="min-w-[860px]">
        <TableHeader>
          <TableRow>
            <TableHead className={gridTableHeadCellClass}>Coverage</TableHead>
            <TableHead className={gridTableHeadCellClass}>Limit</TableHead>
            <TableHead className={gridTableHeadCellClass}>Deductible</TableHead>
            <TableHead className={gridTableHeadCellClass}>Which units</TableHead>
            <TableHead className={gridTableHeadCellClass}>Claims email</TableHead>
            {hasActions ? <TableHead className={gridTableHeadCellClass} /> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const schedule = [
              row.scheduleType ? (SCHEDULE_TYPE_LABEL[row.scheduleType] ?? row.scheduleType) : null,
              row.coversUnits ? (COVERS_UNITS_LABEL[row.coversUnits] ?? row.coversUnits) : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <TableRow key={row.id}>
                <TableCell className={gridTableBodyCellClass}>
                  <div className="flex flex-col">
                    <span className="font-medium text-label">
                      {row.label}
                      {row.active ? null : (
                        <span className="font-normal text-label-tertiary"> (inactive)</span>
                      )}
                    </span>
                    {row.note}
                  </div>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {coverageLimitText(row.limits)}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {row.deductible ? formatMoney(row.deductible) : dash}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>{schedule || dash}</TableCell>
                <TableCell className={gridTableBodyCellClass}>{row.claimsEmail ?? dash}</TableCell>
                {hasActions ? (
                  <TableCell className={gridTableBodyCellClass}>
                    <div className="flex justify-end gap-1">
                      {onEdit ? (
                        <GridRowIconButton
                          label={`Edit ${row.label}`}
                          onClick={() => onEdit(row.id)}
                        >
                          <IconEdit02 className="size-4" aria-hidden="true" />
                        </GridRowIconButton>
                      ) : null}
                      {onRemove ? (
                        <GridRowIconButton
                          label={`Remove ${row.label}`}
                          destructive
                          onClick={() => onRemove(row.id)}
                        >
                          <IconTrash01 className="size-4" aria-hidden="true" />
                        </GridRowIconButton>
                      ) : null}
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            );
          })}
        </TableBody>
      </GridTable>
    </div>
  );
}
