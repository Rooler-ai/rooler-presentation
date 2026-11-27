"use client";

import React, { type ReactNode } from "react";
import { format } from "date-fns";

import type { InterviewRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconCalendar, IconMarkerPin01, IconShare04, IconUser02 } from "@/shared/ui/icons";

import { INTERVIEW_STATUS_CONFIG, INTERVIEW_TYPE_CONFIG } from "../../../model/interview-config";

export interface CandidateInterviewsSectionProps {
  interviews: InterviewRead[];
  isLoading: boolean;
  /**
   * Right-aligned header slot — the "+ New meeting" button. Composed in the
   * app layer (the create dialog lives in `features/hr-meetings`; the FSD
   * feature→feature ban keeps it out of this section).
   */
  action?: ReactNode;
  className?: string;
}

/** Small bordered meta chip on an interview row (Figma 2796:44619). */
const MetaChip = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <span className="inline-flex min-w-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface-card px-2 py-1 text-xs/5 font-medium text-label-secondary">
    <span className="shrink-0 [&_svg]:size-4" aria-hidden>
      {icon}
    </span>
    <span className="truncate">{children}</span>
  </span>
);

/**
 * One interview as a bordered-table row (Figma 2796:44090): type glyph cell,
 * title + meta chips, a flexible spacer, and the status pill cell. The column
 * template lives on the `<ul>`; rows inherit it via subgrid, so the info
 * column sizes to the widest row's content while every divider still lands on
 * the same vertical (fit-content caps it so a huge title can't crowd out the
 * status cell).
 */
const InterviewRow = ({ interview }: { interview: InterviewRead }) => {
  const typeInfo = INTERVIEW_TYPE_CONFIG[interview.interview_type];
  const statusInfo = INTERVIEW_STATUS_CONFIG[interview.status];
  const TypeIcon = typeInfo.icon;
  const interviewerNames = (interview.interviewers ?? []).map((i) => i.full_name).filter(Boolean);

  return (
    <li className="col-span-4 grid grid-cols-subgrid items-stretch">
      <div className="flex items-center justify-center border-r border-line p-2.5">
        <TypeIcon className="size-6 text-primary" aria-hidden />
      </div>

      <div className="flex min-w-0 flex-col gap-2 border-r border-line p-3">
        <p className="truncate text-sm/5.5 font-medium text-label">{interview.title}</p>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <MetaChip icon={<IconCalendar />}>
            {typeInfo.label} · {format(new Date(interview.scheduled_at), "MMM d, yyyy · h:mm a")} ·{" "}
            {interview.duration_minutes} min
          </MetaChip>
          {interviewerNames.length > 0 ? (
            <MetaChip icon={<IconUser02 />}>{interviewerNames.join(", ")}</MetaChip>
          ) : null}
          {interview.meeting_link ? (
            <a
              href={interview.meeting_link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface-card px-2 py-1 text-xs/5 font-medium text-primary hover:underline"
            >
              <IconShare04 className="size-4 shrink-0" aria-hidden />
              Join meeting
            </a>
          ) : interview.location ? (
            <MetaChip icon={<IconMarkerPin01 />}>{interview.location}</MetaChip>
          ) : null}
        </div>
      </div>

      {/* Reserved flexible cell, as in the mock — keeps the info column at half width. */}
      <div className="min-w-0" />

      <div className="flex items-center justify-center border-l border-line p-2.5">
        <span
          className={cn(
            "rounded-[10px] border border-line bg-surface px-2 py-1 text-xs/4 font-medium",
            statusInfo.textClassName,
          )}
        >
          {statusInfo.label}
        </span>
      </div>
    </li>
  );
};

export const CandidateInterviewsSection = React.memo(function CandidateInterviewsSection({
  interviews,
  isLoading,
  action,
  className,
}: CandidateInterviewsSectionProps) {
  return (
    <section className={cn("flex flex-col gap-2 bg-surface p-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl/8 font-medium text-label">
          Interviews
          {!isLoading && interviews.length > 0 ? (
            <span className="ml-1.5 font-normal text-label-tertiary">({interviews.length})</span>
          ) : null}
        </h2>
        {action}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-[78px] w-full rounded-2xl" />
          <Skeleton className="h-[78px] w-full rounded-2xl" />
        </div>
      ) : interviews.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-label-tertiary">
          No interviews scheduled yet.
        </p>
      ) : (
        <ul className="grid grid-cols-[72px_fit-content(70%)_minmax(0,1fr)_132px] divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {interviews.map((interview) => (
            <InterviewRow key={interview.uuid} interview={interview} />
          ))}
        </ul>
      )}
    </section>
  );
});
