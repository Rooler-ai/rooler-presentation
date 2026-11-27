"use client";

import { cn } from "@/shared/lib/cn";
import {
  GridRowIconButton,
  GridTable,
  OutlineStatusBadge,
  gridTableHeadCellClass,
} from "@/shared/ui";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconEdit02 } from "@/shared/ui/icons";

import {
  REPORT_RETURN_ANSWER_LABEL,
  type ReportReturnAnswer,
  type ReportReturnRow,
} from "./report-returns-lib";

const bodyCell = "px-4 py-2.5 align-middle text-sm/5 font-medium text-label whitespace-normal";

const ANSWER_TONE: Record<ReportReturnAnswer, string> = {
  asks: "text-accent-green",
  does_not_ask: "text-label-secondary",
  unanswered: "text-accent-orange",
};

const Muted = () => <span className="text-label-tertiary">—</span>;

/**
 * Every state's answer: State, "Asks for the signed report back" pill, Agency,
 * Email, and (with `inspection:update`) an Edit button per row.
 */
export function ReportReturnsTable({
  rows,
  canEdit,
  onEdit,
}: {
  rows: readonly ReportReturnRow[];
  canEdit: boolean;
  onEdit: (row: ReportReturnRow) => void;
}) {
  const headCell = gridTableHeadCellClass;
  const columnCount = canEdit ? 5 : 4;

  return (
    <GridTable minWidth="min-w-[760px]">
      <TableHeader className="bg-surface-secondary">
        <TableRow className="border-line hover:bg-transparent">
          <TableHead className={cn(headCell, "w-[220px] px-4")}>State</TableHead>
          <TableHead className={cn(headCell, "w-[220px]")}>
            Asks for the signed report back
          </TableHead>
          <TableHead className={headCell}>Agency</TableHead>
          <TableHead className={headCell}>Email</TableHead>
          {canEdit ? <TableHead className={cn(headCell, "w-[80px]")}>Actions</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow className="border-line hover:bg-transparent">
            <TableCell
              colSpan={columnCount}
              className="h-14 px-4 text-center text-sm/5 font-medium text-label-secondary"
            >
              No states match. Try another search or filter.
            </TableCell>
          </TableRow>
        ) : (
          rows.map((row) => (
            <TableRow key={row.stateCode} className="border-line hover:bg-transparent">
              <TableCell className={bodyCell}>
                <span className="font-semibold">{row.stateName}</span>{" "}
                <span className="text-label-tertiary">{row.stateCode}</span>
              </TableCell>
              <TableCell className={bodyCell}>
                <OutlineStatusBadge
                  label={REPORT_RETURN_ANSWER_LABEL[row.answer]}
                  className={ANSWER_TONE[row.answer]}
                />
              </TableCell>
              <TableCell className={bodyCell}>
                {row.answer === "asks" && row.agencyName ? row.agencyName : <Muted />}
              </TableCell>
              <TableCell className={cn(bodyCell, "break-all")}>
                {row.answer === "asks" && row.agencyEmail ? row.agencyEmail : <Muted />}
              </TableCell>
              {canEdit ? (
                <TableCell className={bodyCell}>
                  <GridRowIconButton label={`Edit ${row.stateName}`} onClick={() => onEdit(row)}>
                    <IconEdit02 aria-hidden />
                  </GridRowIconButton>
                </TableCell>
              ) : null}
            </TableRow>
          ))
        )}
      </TableBody>
    </GridTable>
  );
}
