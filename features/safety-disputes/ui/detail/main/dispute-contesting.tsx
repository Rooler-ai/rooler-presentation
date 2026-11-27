"use client";

import { useMemo } from "react";

import {
  SAFETY_TONE_CLASSES,
  SafetyFactStrip,
  SafetyFactStripSkeleton,
  SafetyToneChip,
} from "@/entities/safety";
import type { DisputeDetail } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { ScopedLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useDisputeRecordQuery } from "../../../hooks/use-disputes-queries";
import {
  contestedLineDetail,
  contestedPointsText,
  contestedPointsTone,
  dataqsRequestType,
  disputeFactStrip,
  disputeRecordHref,
  disputeRecordLine,
} from "../../../lib/dispute-display";

/**
 * What we're contesting (Figma 6258:102754): a 16px-radius box, its title row
 * on the card background with the request type's chip; the dispute's title,
 * a row per contested line — the line over the unit · out of service · BASIC
 * and severity (from the inspection), its points on the right, red while they
 * count — and a 12px tertiary line: the record's link, the date, place, level
 * and driver, then the lines' note ("Keeps counting until the decision.").
 */
function ContestingBox({ dispute }: { dispute: DisputeDetail }) {
  const record = useDisputeRecordQuery(dispute.record);
  const requestType = dataqsRequestType(dispute.dataqs);
  const won = dispute.status === "won" || dispute.status === "partly_won";
  const pointsClass = SAFETY_TONE_CLASSES[contestedPointsTone(dispute.status)].text;
  const line = disputeRecordLine(dispute.record, record);
  const notes = useMemo(
    () => [...new Set(dispute.contested.map((l) => l.note?.trim()).filter(Boolean))],
    [dispute.contested],
  );

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-surface-card p-3">
        <h2 className="text-base/6 font-semibold text-label">What we’re contesting</h2>
        {requestType ? <SafetyToneChip label={requestType} tone="muted" /> : null}
      </div>
      <div className="flex flex-col gap-1.5 px-3 py-2 font-medium">
        <p className="text-sm/5 font-semibold break-words text-label">{dispute.title}</p>
        {dispute.contested.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {dispute.contested.map((contested, i) => {
              const detail = contestedLineDetail(contested, record.inspection);
              return (
                <li
                  key={`${contested.violation_uuid ?? "line"}-${contested.scope}-${i}`}
                  className="flex items-center gap-1.5"
                >
                  <div className="flex min-w-0 flex-1 flex-col text-label-secondary">
                    <p className="text-sm/5 font-semibold break-words">{contested.text}</p>
                    {detail ? (
                      <p className="text-xs/[18px]">{detail}</p>
                    ) : contested.violation_uuid && record.isPending ? (
                      <span aria-hidden className="flex h-[18px] items-center">
                        <Skeleton className="h-3 w-64 max-w-full rounded-md" />
                      </span>
                    ) : null}
                  </div>
                  <p className={cn("shrink-0 text-sm/[22px] font-semibold", pointsClass)}>
                    {contestedPointsText(contested.points, won)}
                  </p>
                </li>
              );
            })}
          </ul>
        ) : null}
        <p className="text-xs/5 text-label-tertiary">
          <ScopedLink
            href={disputeRecordHref(dispute.record)}
            className="text-primary underline [text-underline-position:from-font] hover:text-primary/80"
          >
            {line.link}
          </ScopedLink>
          {line.facts ? ` · ${line.facts}.` : "."}
          {notes.length > 0 ? ` ${notes.join(" ")}` : null}
        </p>
      </div>
    </div>
  );
}

/**
 * Main's top panel (Figma 6258:102740): What we're contesting over the fact
 * strip — Points · Decided by · Target date (Closed once decided).
 */
export function DisputeContesting({ dispute }: { dispute: DisputeDetail }) {
  const facts = useMemo(() => disputeFactStrip(dispute), [dispute]);
  return (
    <>
      <ContestingBox dispute={dispute} />
      <SafetyFactStrip label="At a glance" items={facts} />
    </>
  );
}

/** The top panel while the dispute loads: the box's frame and a strip of three. */
export function DisputeContestingSkeleton() {
  return (
    <>
      <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
        <div className="flex items-center justify-between bg-surface-card p-3">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-6 w-48 rounded-lg" />
        </div>
        <div className="flex flex-col gap-2 px-3 py-3">
          <Skeleton className="h-3.5 w-56" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
          <Skeleton className="h-3 w-64 max-w-full" />
          <Skeleton className="h-3 w-96 max-w-full" />
        </div>
      </div>
      <SafetyFactStripSkeleton count={3} />
    </>
  );
}
