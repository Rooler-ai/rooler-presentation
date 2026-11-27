"use client";

import { useMemo } from "react";

import { sopCategoryLabel, sopVersionLabel, type SopDetail, type SopSection } from "@/entities/sop";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { DetailSideCard, DetailSideCardRow, ReportingBoundary, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useActiveSection, useSopRosterQuery } from "../../hooks";
import {
  SOP_ATTACHMENTS_ANCHOR,
  SOP_RELATED_ANCHOR,
  isSopReviewDue,
  sopAckProgress,
  sopShowsAttachments,
  sopShowsRelated,
} from "../../lib";
import { readSopAudience, sopAudienceLine } from "../../model";

const DASH = <span className="text-label-tertiary">—</span>;

/** The rail cards' spacing (Figma 7681:119843): 8px from the title down, rows 6px apart. */
const CARD_CLASS = "gap-2";

/**
 * "Details": category, the version readers see (or the first one, before it
 * takes effect) and the day it took effect, the next review (red once due),
 * the owning department, and — when the read names it — who it applies to.
 */
function SopDetailsCard({ sop }: { sop: SopDetail }) {
  const today = useMemo(() => new Date(), []);
  const version = sop.current_version ?? sop.upcoming_version ?? null;
  const nextReview = sop.status === "retired" ? null : sop.next_review_on;
  return (
    <DetailSideCard title="Details" className={CARD_CLASS} contentClassName="gap-1.5">
      <DetailSideCardRow label="Category">{sopCategoryLabel(sop.category)}</DetailSideCardRow>
      <DetailSideCardRow label="Version">
        {version ? sopVersionLabel(version) : DASH}
      </DetailSideCardRow>
      <DetailSideCardRow label="Effective">
        {version ? formatDate(version.effective_from) : DASH}
      </DetailSideCardRow>
      <DetailSideCardRow label="Next review">
        {nextReview ? (
          <span className={cn(isSopReviewDue(nextReview, today) && "text-accent-red")}>
            {formatDate(nextReview)}
          </span>
        ) : (
          DASH
        )}
      </DetailSideCardRow>
      <DetailSideCardRow label="Owner">{sop.department.name}</DetailSideCardRow>
      {sop.audience ? (
        <DetailSideCardRow label="Audience" className="items-start">
          {sopAudienceLine(readSopAudience(sop.audience))}
        </DetailSideCardRow>
      ) : null}
    </DetailSideCard>
  );
}

/** "On this page": the text's sections, then Attachments and Related; the one being read in blue. */
function SopOnThisPageCard({ entries }: { entries: readonly SopSection[] }) {
  const ids = useMemo(() => entries.map((entry) => entry.id), [entries]);
  const { activeId, jumpTo } = useActiveSection(ids);
  return (
    <DetailSideCard title="On this page" divider={false} className={CARD_CLASS}>
      <nav aria-label="On this page">
        <ul className="flex flex-col gap-1">
          {entries.map((entry) => {
            const active = entry.id === activeId;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => jumpTo(entry.id)}
                  aria-current={active ? "location" : undefined}
                  className={cn(
                    "flex h-7 w-full items-center gap-2.5 rounded-[9px] text-left text-sm",
                    active ? "font-medium text-primary" : "text-label-secondary hover:text-label",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "h-4 w-0.5 shrink-0 rounded-[1px]",
                      active ? "bg-primary" : "bg-transparent",
                    )}
                  />
                  <TruncatedText className="min-w-0">{entry.title}</TruncatedText>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </DetailSideCard>
  );
}

/**
 * "Acknowledgments", for the SOP's editors (the roster answers 403 to anyone
 * else): how many of the people asked have signed the version they must
 * acknowledge now, a bar, and how many are left (the overdue in red).
 * Nothing while no version asks for it, or when the roster can't be read —
 * the Acknowledgments tab says why.
 */
function SopAckProgressCard({ sop }: { sop: SopDetail }) {
  const roster = useSopRosterQuery(sop.uuid);
  if (roster.isPending) {
    return (
      <DetailSideCard title="Acknowledgments" divider={false} className={CARD_CLASS}>
        <Skeleton className="h-5 w-48 rounded-md" />
        <Skeleton className="h-1.5 w-full rounded-[3px]" />
      </DetailSideCard>
    );
  }
  const progress = roster.data ? sopAckProgress(roster.data) : null;
  if (!progress) return null;
  const overdue = sop.ack_counts?.overdue ?? 0;
  return (
    <DetailSideCard title="Acknowledgments" divider={false} className={CARD_CLASS}>
      <DetailSideCardRow label="Signed">
        <span className="tabular-nums">{progress.summary}</span>
      </DetailSideCardRow>
      <div
        role="progressbar"
        aria-label="Signed"
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.signed}
        className="h-1.5 overflow-hidden rounded-[3px] bg-surface-tertiary"
      >
        <div
          className="h-full rounded-[3px] bg-primary"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <p className="text-xs text-label-tertiary">
        {progress.remaining}
        {overdue > 0 ? <span className="text-accent-red"> · {overdue} overdue</span> : null}
      </p>
    </DetailSideCard>
  );
}

/**
 * The Read tab's rail (Figma 7681:119843): Details, "On this page" and, for
 * editors, Acknowledgments — white cards 4px apart, the last one running to
 * the bottom. Each card is its own boundary.
 */
export function SopReadRail({
  sop,
  sections,
}: {
  sop: SopDetail;
  /** The text's section headings (`useSopDocument`). */
  sections: readonly SopSection[];
}) {
  const showsAttachments = sopShowsAttachments(sop);
  const showsRelated = sopShowsRelated(sop);
  const entries = useMemo<SopSection[]>(
    () => [
      ...sections,
      ...(showsAttachments ? [{ id: SOP_ATTACHMENTS_ANCHOR, title: "Attachments" }] : []),
      ...(showsRelated ? [{ id: SOP_RELATED_ANCHOR, title: "Related" }] : []),
    ],
    [sections, showsAttachments, showsRelated],
  );

  return (
    <div className="flex flex-col gap-1 xl:min-h-full [&>*:last-child]:flex-1">
      <ReportingBoundary name="sop-read-details" variant="compact" fallbackClassName="h-40">
        <SopDetailsCard sop={sop} />
      </ReportingBoundary>
      {entries.length > 0 ? (
        <ReportingBoundary name="sop-read-outline" variant="compact" fallbackClassName="h-40">
          <SopOnThisPageCard entries={entries} />
        </ReportingBoundary>
      ) : null}
      {sop.can_edit ? (
        <ReportingBoundary
          name="sop-read-acknowledgments"
          variant="compact"
          fallbackClassName="h-24"
        >
          <SopAckProgressCard sop={sop} />
        </ReportingBoundary>
      ) : null}
    </div>
  );
}
