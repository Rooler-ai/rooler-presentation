"use client";

import { Fragment, useState } from "react";

import type { SmsOutlook } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  CompactErrorFallback,
  DriverPageLink,
  GridTable,
  gridTableHeadCellClass,
  ScopedLink,
} from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import { useSmsCategoryQuery } from "../hooks/use-sms-record";
import {
  categoryStatusChip,
  disputeChip,
  disputeHref,
  pointsTableRows,
  type PointsTableRow,
} from "../lib/record-display";
import { upcomingFor, type MergedBasic } from "../lib/overview-model";
import { CategoryOutlook } from "./category-outlook";
import { ChallengeForm } from "./challenge-form";
import { RecordChipLink, RecordChipPill, RecordPill, TextButton } from "./record-bits";
import { useScopeKey } from "@/shared/tenancy";
import { BasicDot } from "@/entities/safety";

const cellClass = "px-3 py-2.5 align-top text-sm/5 text-label";

/**
 * The pressed BASIC: the server's summary and "Points = …" line, the top
 * violations by points (the server's order), each with its DataQs cell —
 * "Challenge" (inline form → a dispute), the dispute chip once it is in one,
 * or the server's reason it can't be — and, beside the table, the drivers
 * involved and what the outlook says comes up next for this category.
 */
export function CategoryDetail({
  card: merged,
  outlook,
  inspections,
  monthlyHref,
}: {
  /** The opened BASIC — its record card (required here) and its outlook. */
  card: MergedBasic & { record: NonNullable<MergedBasic["record"]> };
  outlook: SmsOutlook | undefined;
  /** `overview.inspections.inspections` — the "of N" of the figures. */
  inspections: number | null;
  /** `?tab=monthly` — "Month by month". */
  monthlyHref: string;
}) {
  const card = merged.record;
  const basicKey = merged.key;
  const scopeKey = useScopeKey();
  const canChallenge = useCan(PERMISSIONS.DATAQS_WRITE);
  const query = useSmsCategoryQuery(card.key);
  const [openRow, setOpenRow] = useState<string | null>(null);

  const detail = query.data?.category.key === card.key ? query.data : undefined;
  const rows = detail ? pointsTableRows(detail.top_violations) : [];
  const reasons = detail?.challenge_reasons ?? [];
  const drivers = detail?.drivers_involved ?? [];
  const upcoming = outlook ? upcomingFor(outlook.events, basicKey, outlook.today) : [];

  return (
    <section
      aria-labelledby="sms-record-detail"
      className="flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-300"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="sms-record-detail"
              className="flex items-center gap-2.5 text-xl/7 font-semibold text-label"
            >
              <BasicDot basic={basicKey} className="size-2.5" />
              {card.name}
            </h2>
            <RecordChipPill chip={categoryStatusChip(card.status)} />
          </div>
          {detail?.summary ? (
            <p className="text-sm/5 text-label-secondary">{detail.summary}</p>
          ) : null}
          {detail?.method ? <p className="text-xs/4 text-label-tertiary">{detail.method}</p> : null}
        </div>
        <span className="flex flex-col items-end gap-1">
          {rows.length > 0 ? (
            <span className="text-xs text-label-secondary">
              Top {rows.length} {rows.length === 1 ? "violation" : "violations"} by points
            </span>
          ) : null}
          <ScopedLink
            href={monthlyHref}
            className="text-sm/5 font-medium text-primary hover:underline"
          >
            Month by month
          </ScopedLink>
        </span>
      </div>

      <CategoryOutlook card={merged} outlook={outlook} inspections={inspections} />
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {!detail && query.isPending ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : !detail ? (
            <CompactErrorFallback
              message="Couldn't load this category."
              onRetry={() => void query.refetch()}
            />
          ) : rows.length === 0 ? (
            <p className="text-sm/5 text-label-secondary">
              {detail.empty_state ?? "No violations in this category in the last 24 months."}
            </p>
          ) : (
            <div
              aria-busy={query.isFetching}
              className={cn(
                "flex flex-col gap-2 transition-opacity",
                query.isFetching && "opacity-70",
              )}
            >
              <GridTable minWidth="min-w-[900px]">
                <TableHeader className="bg-surface-secondary">
                  <TableRow>
                    <TableHead className={cn(gridTableHeadCellClass, "w-[110px]")}>Date</TableHead>
                    <TableHead className={cn(gridTableHeadCellClass, "w-[170px]")}>
                      Driver
                    </TableHead>
                    <TableHead className={gridTableHeadCellClass}>Violation</TableHead>
                    <TableHead className={cn(gridTableHeadCellClass, "w-[88px] text-right")}>
                      <HeadHint hint="FMCSA’s severity weight, 1–10; out of service adds 2.">
                        Severity
                      </HeadHint>
                    </TableHead>
                    <TableHead className={cn(gridTableHeadCellClass, "w-[72px] text-right")}>
                      <HeadHint hint="Time weight: ×3 in the last 6 months, ×2 up to a year, ×1 up to 2 years.">
                        Time
                      </HeadHint>
                    </TableHead>
                    <TableHead className={cn(gridTableHeadCellClass, "w-[72px] text-right")}>
                      <HeadHint hint="Severity × time weight; FMCSA caps a BASIC at 30 per inspection.">
                        Points
                      </HeadHint>
                    </TableHead>
                    <TableHead className={cn(gridTableHeadCellClass, "w-[150px]")}>
                      DataQs
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <Fragment key={row.id}>
                      <TableRow>
                        <TableCell className={cn(cellClass, "whitespace-nowrap")}>
                          {row.date}
                        </TableCell>
                        <TableCell className={cellClass}>
                          <span className="flex min-w-0 flex-col">
                            {row.driverUuid ? (
                              <DriverPageLink driverUuid={row.driverUuid} name={row.driverName} />
                            ) : (
                              <span className="truncate text-label-secondary">
                                {row.driverName}
                              </span>
                            )}
                            {row.where ? (
                              <span className="truncate text-xs text-label-tertiary">
                                {row.where}
                              </span>
                            ) : null}
                          </span>
                        </TableCell>
                        <TableCell className={cn(cellClass, "whitespace-normal")}>
                          <span className="flex flex-col gap-0.5">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[13px]">{row.code}</span>
                              {row.outOfService ? (
                                <RecordPill tone="danger">Out of service</RecordPill>
                              ) : null}
                            </span>
                            {row.description ? (
                              <span className="text-[13px]/5 text-label-secondary">
                                {row.description}
                              </span>
                            ) : null}
                          </span>
                        </TableCell>
                        <TableCell className={cn(cellClass, "text-right font-mono tabular-nums")}>
                          {row.severity}
                        </TableCell>
                        <TableCell className={cn(cellClass, "text-right font-mono tabular-nums")}>
                          {row.timeWeight}
                        </TableCell>
                        <TableCell
                          className={cn(
                            cellClass,
                            "text-right font-mono font-semibold tabular-nums",
                          )}
                          title={
                            row.capped
                              ? "FMCSA caps a category at 30 per inspection; this inspection hit it."
                              : undefined
                          }
                        >
                          {row.points}
                          {row.capped ? "*" : ""}
                        </TableCell>
                        <TableCell className={cn(cellClass, "whitespace-normal")}>
                          <DataQsCell
                            row={row}
                            scopeKey={scopeKey}
                            canChallenge={canChallenge && reasons.length > 0}
                            open={openRow === row.id}
                            onToggle={() => setOpenRow((id) => (id === row.id ? null : row.id))}
                          />
                        </TableCell>
                      </TableRow>
                      {openRow === row.id ? (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={7} className="px-3 py-3 whitespace-normal">
                            <ChallengeForm
                              row={row}
                              reasons={reasons}
                              onDone={() => setOpenRow(null)}
                            />
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </Fragment>
                  ))}
                </TableBody>
              </GridTable>
              {detail.truncated ? (
                <p className="text-xs/4 text-label-tertiary">
                  Only the newest inspections were read; totals are a floor.
                </p>
              ) : null}
            </div>
          )}
        </div>
        {drivers.length > 0 || upcoming.length > 0 ? (
          <aside className="flex min-w-0 flex-col gap-4 xl:w-[300px] xl:shrink-0">
            {upcoming.length > 0 ? (
              <div className="flex flex-col gap-2 rounded-xl border border-line px-4 py-3">
                <span className="text-sm/5 font-medium text-label">
                  Coming up for this category
                </span>
                <ol className="flex flex-col gap-1.5">
                  {upcoming.map((line, i) => (
                    <li key={i} className="grid grid-cols-[64px_1fr] gap-2 text-[13px]/5">
                      <span className="text-label-tertiary tabular-nums">{line.when}</span>
                      <span
                        className={line.tone === "success" ? "text-accent-green" : "text-label"}
                      >
                        {line.text}
                      </span>
                    </li>
                  ))}
                </ol>
                <ScopedLink
                  href={monthlyHref}
                  className="text-[13px]/5 font-medium text-primary hover:underline"
                >
                  Every month
                </ScopedLink>
              </div>
            ) : null}
            {drivers.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className="text-sm/5 font-medium text-label">Drivers involved</span>
                <ul className="flex flex-col gap-2">
                  {drivers.map((d, index) => (
                    <li
                      key={d.driver?.uuid ?? `unmatched-${index}`}
                      className="flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2"
                    >
                      {d.driver?.uuid ? (
                        <DriverPageLink
                          driverUuid={d.driver.uuid}
                          name={d.driver.full_name ?? "Driver"}
                        />
                      ) : (
                        <span className="text-sm font-medium text-label-secondary">
                          Not matched to a driver
                        </span>
                      )}
                      <span className="text-xs text-label-tertiary">
                        {d.violations} {d.violations === 1 ? "violation" : "violations"} ·{" "}
                        {d.points} pts
                        {d.out_of_service > 0 ? ` · ${d.out_of_service} out of service` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        ) : null}
      </div>
    </section>
  );
}

/** A column head with its definition in a tooltip (dotted underline). */
function HeadHint({ hint, children }: { hint: string; children: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-default underline decoration-dotted decoration-label-quaternary underline-offset-4">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-[260px]">{hint}</TooltipContent>
    </Tooltip>
  );
}

function DataQsCell({
  row,
  scopeKey,
  canChallenge,
  open,
  onToggle,
}: {
  row: PointsTableRow;
  scopeKey: string;
  canChallenge: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  if (row.dispute) {
    return (
      <RecordChipLink
        chip={disputeChip(row.dispute)}
        href={disputeHref(scopeKey, row.dispute.uuid)}
      />
    );
  }
  if (row.canChallenge && canChallenge) {
    return (
      <TextButton onClick={onToggle} aria-expanded={open}>
        {open ? "Close" : "Challenge"}
      </TextButton>
    );
  }
  return row.challengeNote ? (
    <span className="text-xs/4 text-label-tertiary">{row.challengeNote}</span>
  ) : (
    <span className="text-label-tertiary">—</span>
  );
}
