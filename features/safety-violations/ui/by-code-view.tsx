"use client";

import { Fragment, useState } from "react";

import { CodeNotListedMark, safetyBasicMeta } from "@/entities/safety";
import type { ViolationCodeGroup } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { TruncatedText } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import {
  dataGridHeaderBase,
  dataGridHeaderCellBase,
  dataGridHeaderRowShadow,
} from "@/shared/ui/data-grid-table/grid-styles";
import { GridTable } from "@/shared/ui/grid-table";
import { IconChevronRight } from "@/shared/ui/icons";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import { driverText, groupCodeNotListed, shortDay } from "../lib/violation-board";
import { BasicDot, PointsText, ReportLink, StatusText } from "./violation-bits";

/** How the points add up — the old footnote, now the Points header's tooltip (plan Q4). */
export const POINTS_EXPLAINED =
  "Points = severity × time weight; out of service adds 2; a code counts once per inspection.";

const th = cn(dataGridHeaderCellBase, "h-11 py-2 text-sm whitespace-nowrap");
const td = "h-11 px-2 py-2 align-middle text-sm font-medium text-label";
/** The inner table's cells (Figma 6016:86609): 44px, 12px text. */
const innerTd = "h-11 px-3 text-xs/4 font-medium text-label";

/** The Points header with how the points add up on hover. */
export function PointsHeader() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-help underline decoration-dotted underline-offset-4">Points</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-72">{POINTS_EXPLAINED}</TooltipContent>
    </Tooltip>
  );
}

/**
 * "By code" (Figma 6046:88503): one row per code (server order: points, then
 * count) in the data grid's look — Code · Description · BASIC · Count · OOS ·
 * Points · ›. A press on a row opens its violations under it (6016:86504): the
 * row on the card background over a bordered inner table — # · Date · Report
 * (the link) · Driver · Unit · Points · Status.
 */
export function ByCodeView({ groups, today }: { groups: ViolationCodeGroup[]; today: Date }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (code: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  return (
    // The frame scrolls (both ways), so the header stays on top as the grid's does.
    <div className="min-h-0 overflow-auto rounded-xl border border-line">
      <table className="w-full min-w-[900px] table-fixed border-collapse">
        <colgroup>
          <col className="w-[200px]" />
          <col />
          <col className="w-[240px]" />
          <col className="w-[120px]" />
          <col className="w-[120px]" />
          <col className="w-[120px]" />
          <col className="w-11" />
        </colgroup>
        <thead className={cn("sticky top-0 z-10", dataGridHeaderBase, dataGridHeaderRowShadow)}>
          <tr>
            <th className={th}>Code</th>
            <th className={th}>Description</th>
            <th className={th}>BASIC</th>
            <th className={th}>Count</th>
            <th className={th}>OOS</th>
            <th className={th}>
              <PointsHeader />
            </th>
            <th className={th}>
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => {
            const isOpen = open.has(group.code);
            const basic = safetyBasicMeta(group.basic);
            return (
              <Fragment key={group.code}>
                <tr
                  onClick={() => toggle(group.code)}
                  className={cn(
                    "cursor-pointer border-b border-line",
                    isOpen ? "bg-surface-card" : "hover:bg-surface-secondary",
                  )}
                >
                  <td className={td}>
                    {groupCodeNotListed(group.items) ? (
                      <span className="flex min-w-0 items-center gap-1.5">
                        <TruncatedText>{group.code}</TruncatedText>
                        <CodeNotListedMark />
                      </span>
                    ) : (
                      <TruncatedText>{group.code}</TruncatedText>
                    )}
                  </td>
                  <td className={td}>
                    <TruncatedText>{group.description ?? "—"}</TruncatedText>
                  </td>
                  <td className={td}>
                    <span className="flex min-w-0 items-center gap-2">
                      <BasicDot basic={group.basic} className="rounded-full" />
                      <TruncatedText>
                        {group.basic === "none" ? "Not scored by SMS" : basic.shortName}
                      </TruncatedText>
                    </span>
                  </td>
                  <td className={cn(td, "tabular-nums")}>{group.count}</td>
                  <td className={cn(td, "tabular-nums")}>
                    {group.oos_count > 0 ? (
                      group.oos_count
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className={td}>
                    <PointsText value={group.points} />
                  </td>
                  <td className="h-11 pr-3 align-middle">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? "Hide" : "Show"} each ${group.code} violation`}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggle(group.code);
                      }}
                      className="flex size-6 cursor-pointer items-center justify-center rounded-md text-label hover:bg-surface-tertiary"
                    >
                      <IconChevronRight
                        className={cn("size-5 transition-transform", isOpen && "rotate-90")}
                        aria-hidden
                      />
                    </button>
                  </td>
                </tr>
                {isOpen ? (
                  <tr className="border-b border-line">
                    <td colSpan={7} className="bg-surface-card p-3">
                      <CodeViolations group={group} today={today} />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** An open code's violations: the bordered inner table of 6016:86643, newest first as served. */
function CodeViolations({ group, today }: { group: ViolationCodeGroup; today: Date }) {
  return (
    <GridTable className="bg-surface" minWidth="min-w-[760px]">
      <colgroup>
        <col className="w-14" />
        <col className="w-20" />
        <col className="w-[140px]" />
        <col className="w-[170px]" />
        <col className="w-[150px]" />
        <col className="w-[100px]" />
        <col />
      </colgroup>
      {/* The frame draws no header; the columns are named for screen readers. */}
      <TableHeader className="sr-only">
        <TableRow>
          <TableHead>#</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Report</TableHead>
          <TableHead>Driver</TableHead>
          <TableHead>Unit</TableHead>
          <TableHead>Points</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {group.items.map((row, index) => (
          <TableRow key={row.uuid} className="hover:bg-transparent">
            <TableCell className={cn(innerTd, "text-center tabular-nums")}>{index + 1}</TableCell>
            <TableCell className={innerTd}>
              {shortDay(row.inspection.inspection_date, today)}
            </TableCell>
            <TableCell className={innerTd}>
              <ReportLink
                inspectionUuid={row.inspection.uuid}
                reportNumber={row.inspection.report_number}
              />
            </TableCell>
            <TableCell className={innerTd}>
              <TruncatedText>{driverText(row, "code")}</TruncatedText>
            </TableCell>
            <TableCell className={innerTd}>
              <TruncatedText>{row.unit_label}</TruncatedText>
            </TableCell>
            <TableCell className={innerTd}>
              <PointsText value={row.removed ? 0 : row.points_today} />
            </TableCell>
            <TableCell className={innerTd}>
              <StatusText status={row.status} today={today} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </GridTable>
  );
}
