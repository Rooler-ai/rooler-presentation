"use client";

import type {
  AppHrSchemasCandidateCandidateRead as CandidateRead,
  CaseDetailRead,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { candidateStatus, caseStatus, type CandidateStatusTone } from "../../lib/candidate-status";

/** The frame draws Active (green outline and text); the other states follow the app's status colours. */
const TONE_CLASS: Record<CandidateStatusTone, string> = {
  active: "border-accent-green text-accent-green",
  hired: "border-primary text-primary",
  rejected: "border-accent-red text-accent-red",
  withdrawn: "text-label-secondary",
};

/**
 * The candidate's status beside the name in the header (Figma 5673:80983):
 * the wide outline pill, its border in the status colour. When the status
 * has a when / why (a hire, an archive and its reason) the pill takes focus
 * and says it in a tooltip. The hiring case is read first; the candidate
 * row carries the same stage and archive flag and stands in until it loads
 * (or without `hiring_case:read`).
 */
export function CandidateStatusPill({
  candidate,
  hiringCase,
  className,
}: {
  candidate: CandidateRead;
  hiringCase?: CaseDetailRead;
  className?: string;
}) {
  const status = hiringCase ? caseStatus(hiringCase) : candidateStatus(candidate);
  const pill = (
    <OutlineStatusBadge
      wide
      label={status.label}
      className={cn("leading-4.5", TONE_CLASS[status.tone], className)}
    />
  );
  if (!status.detail) return pill;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={`${status.label}: ${status.detail}`}
          className={cn(
            "inline-flex rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-primary",
            className,
          )}
        >
          <OutlineStatusBadge
            wide
            label={status.label}
            className={cn("leading-4.5", TONE_CLASS[status.tone])}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>{status.detail}</TooltipContent>
    </Tooltip>
  );
}
