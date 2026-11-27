"use client";

import type { CdlMatchRead, CdlUploadValue } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { GridTable, gridTableHeadCellClass } from "@/shared/ui";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconCheckCircle, IconXCircle } from "@/shared/ui/icons";

import {
  cdlFieldLabel,
  cdlUploadColumnCount,
  formatCdlValue,
} from "../../../../../lib/cdl-verification";

/** 44px body cells, as the frame draws them (the shared grid's default is 40px). */
const CELL_CLASS = "h-11 px-4 text-sm/5 font-medium text-label";

/** The frame fits Field · Application · two photos; each further photo widens the scroller. */
const minWidthFor = (uploadColumns: number) =>
  uploadColumns <= 2 ? "min-w-120" : uploadColumns === 3 ? "min-w-150" : "min-w-180";

const MATCH_HINT = {
  true: " (matches the application)",
  false: " (does not match the application)",
  null: " (not compared)",
} as const;

/**
 * What one photo read against the application: a check when it matches, a red
 * x when not, no mark when it couldn't be compared (the back has no name on it).
 */
const MatchCell = ({ field, cell }: { field: string; cell: CdlUploadValue | undefined }) => {
  const match = cell?.match ?? null;
  return (
    <span
      className={cn(
        "flex items-center gap-2.5",
        match === false && "text-accent-red",
        match === null && "text-label-tertiary",
      )}
    >
      {match === true ? (
        <IconCheckCircle className="size-5 shrink-0 text-label" aria-hidden="true" />
      ) : match === false ? (
        <IconXCircle className="size-5 shrink-0" aria-hidden="true" />
      ) : null}
      {formatCdlValue(field, cell?.value)}
      <span className="sr-only">{MATCH_HINT[`${match}`]}</span>
    </span>
  );
};

/**
 * The identity comparison (Figma 5402:98566): the application's fields beside
 * what each CDL photo read — "Upload 1", "Upload 2"… in the order of the
 * upload tiles — mismatches in red. The nine rows come from the server in a
 * fixed order; values arrive masked.
 */
export const CdlComparisonTable = ({ match }: { match: CdlMatchRead }) => {
  const uploadColumns = cdlUploadColumnCount(match);
  const columns = Array.from({ length: uploadColumns }, (_, i) => i);

  return (
    <GridTable minWidth={minWidthFor(uploadColumns)} className="rounded-[14px] bg-surface">
      <TableHeader className="bg-surface-secondary">
        <TableRow>
          <TableHead className={gridTableHeadCellClass}>Field</TableHead>
          <TableHead className={gridTableHeadCellClass}>Application</TableHead>
          {columns.map((i) => (
            <TableHead key={i} className={gridTableHeadCellClass}>
              Upload {i + 1}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {match.rows.map((row) => (
          <TableRow key={row.field}>
            <TableCell className={CELL_CLASS}>{cdlFieldLabel(row.field)}</TableCell>
            <TableCell className={CELL_CLASS}>
              {formatCdlValue(row.field, row.application)}
            </TableCell>
            {columns.map((i) => (
              <TableCell key={i} className={CELL_CLASS}>
                <MatchCell field={row.field} cell={row.uploads[i]} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </GridTable>
  );
};
