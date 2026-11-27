"use client";

import { useState, type ReactNode } from "react";

import {
  CLOSE_OUT_TONE_PILL_CLASS,
  closeOutStateLabel,
  closeOutStateTone,
  useTruckInspectionSummaryQuery,
} from "@/features/inspection";
import type { OpenCloseOutRead, OpenOutOfServiceRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { IconChevronDown } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui";

import {
  closeOutDeadlineLine,
  closeOutDefectsLine,
  outOfServiceMeta,
  outOfServiceTitle,
} from "../model/close-out-rows";

const inspectionHref = (inspectionUuid: string) => `/safety/inspection/${inspectionUuid}`;

function CloseOutRow({ row }: { row: OpenCloseOutRead }) {
  const overdue = Boolean(row.overdue);
  const label = closeOutStateLabel(row.state);
  const tone = closeOutStateTone(row.state, overdue);
  const deadline = closeOutDeadlineLine(row);
  const defects = closeOutDefectsLine(row);

  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm/5 font-semibold text-label">
            {row.report_number || "Roadside inspection"}
          </p>
          <span className="text-sm/5 font-medium text-label-tertiary">
            {formatDate(row.inspection_date)}
          </span>
          {label ? (
            <span
              className={cn(
                "rounded-xl border border-line bg-surface px-2 py-0.5 text-xs/4.5 font-semibold",
                CLOSE_OUT_TONE_PILL_CLASS[tone],
              )}
            >
              {label}
            </span>
          ) : null}
        </div>
        {deadline ? (
          <p
            className={cn(
              "text-sm/5 font-medium",
              overdue ? "text-accent-red" : "text-label-secondary",
            )}
          >
            {deadline}
          </p>
        ) : null}
        {defects ? <p className="text-sm/5 font-medium text-label-tertiary">{defects}</p> : null}
      </div>
      <Button asChild variant="outline" className="h-8 shrink-0 self-start px-3 sm:self-auto">
        <ScopedLink href={`${inspectionHref(row.inspection_uuid)}#close-out`}>Open</ScopedLink>
      </Button>
    </li>
  );
}

function OutOfServiceRow({ row }: { row: OpenOutOfServiceRead }) {
  return (
    <li className="flex flex-col gap-0.5 px-4 py-3">
      <p className="text-sm/5 font-semibold text-accent-red">{outOfServiceTitle(row)}</p>
      <p className="text-sm/5 font-medium text-label-tertiary">
        <ScopedLink
          href={inspectionHref(row.inspection_uuid)}
          className="font-semibold text-label-secondary underline-offset-2 hover:underline"
        >
          {row.report_number || "Roadside inspection"}
        </ScopedLink>
        {" · "}
        {outOfServiceMeta(row)}
      </p>
    </li>
  );
}

/**
 * One folding card per list — the carrier-safety card fold (`HistoricalSection`,
 * `UnitCard`): a full-width header row with the count, the arrow at its right
 * end, and the rows under a hairline once opened. Starts folded.
 */
function Block({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <section
        className="overflow-hidden rounded-2xl border border-line bg-surface"
        aria-label={title}
      >
        <h3>
          <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
            <span className="min-w-0 flex-1 text-sm/5 font-semibold text-label">
              {title} <span className="text-label-tertiary">{count}</span>
            </span>
            <IconChevronDown
              className={cn(
                "size-4 shrink-0 text-label-tertiary transition-transform",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </CollapsibleTrigger>
        </h3>
        <CollapsibleContent asChild>
          <ul className="divide-y divide-line border-t border-line">{children}</ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}

/**
 * §36 above the truck's inspections table, from `GET /trucks/{uuid}/inspection-summary`:
 * "Needs action" — one row per open close-out (state, the 15-day signing
 * deadline — or, once signed, what is left for the state — defects still open, Open → the inspection's close-out) — and
 * "Out of service now" — vehicle OOS defects not repaired yet. Each block is
 * left out when empty, and the whole band while loading or on error (the
 * axios interceptor reports the failure; the table below still works). Each
 * block is a folding card; opening one pushes the table down the page — the
 * band never scrolls on its own.
 */
export function TruckInspectionNeedsAction({ truckUuid }: { truckUuid: string }) {
  const { data: summary } = useTruckInspectionSummaryQuery(truckUuid);

  const closeOuts = summary?.open_close_outs ?? [];
  const outOfService = summary?.open_out_of_service ?? [];
  if (closeOuts.length === 0 && outOfService.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 bg-surface p-3">
      {closeOuts.length > 0 ? (
        <Block title="Needs action" count={closeOuts.length}>
          {closeOuts.map((row) => (
            <CloseOutRow key={row.inspection_uuid} row={row} />
          ))}
        </Block>
      ) : null}
      {outOfService.length > 0 ? (
        <Block title="Out of service now" count={outOfService.length}>
          {outOfService.map((row, index) => (
            <OutOfServiceRow key={`${row.inspection_uuid}-${index}`} row={row} />
          ))}
        </Block>
      ) : null}
    </div>
  );
}
