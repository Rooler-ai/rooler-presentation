"use client";

import { SafetyScorePill } from "@/entities/driver-safety-score";
import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";
import { DetailPageHeader, ReportingBoundary } from "@/shared/ui";
import { IconSend01 } from "@/shared/ui/icons";

import { useCandidateHiringCaseQuery } from "../../hooks/use-candidate-hiring-case-query";
import { useCandidateScore } from "../../hooks/use-candidate-score";
import { CandidateActions } from "./candidate-actions";
import { CandidateAiCallButton } from "./candidate-ai-call-button";
import { CandidateStatusPill } from "./candidate-status-pill";
import { PendingBackendButton } from "./pending-backend-button";

export interface CandidateDetailHeaderProps {
  candidate: CandidateRead;
  /** Where the back arrow goes — the `?from=` origin or the candidates board. */
  backHref: string;
}

/**
 * Candidate detail page header (Figma 5377:96139): back arrow + name and the
 * status pill (5673:80983) on the left; the score pill (5562:81896, its
 * breakdown on hover — the hiring score before hire, the driver safety score
 * after), Send to Telegram, AI call (an open case, `hiring_case:update`) and the ⋮ action menu on the
 * right. No rule under it — the tab strip sits flush below on the same
 * surface.
 *
 * Send to Telegram stays disabled until the backend says what it sends and
 * exposes the endpoint (docs/tasks/candidate-detail-redesign.md, B5).
 */
export const CandidateDetailHeader = ({ candidate, backHref }: CandidateDetailHeaderProps) => {
  const score = useCandidateScore(candidate);
  // The same read as the Pipeline tab: the case's phase drives the pill and the ⋮ menu.
  const { data: hiringCase } = useCandidateHiringCaseQuery(candidate.uuid);

  return (
    <DetailPageHeader
      title={candidate.full_name || "Unnamed Candidate"}
      backHref={backHref}
      // The frame keeps the pill 8px off the name; the header's slot sits 12px off.
      statusSlot={
        <CandidateStatusPill candidate={candidate} hiringCase={hiringCase} className="-ml-1" />
      }
      className="border-b-0"
    >
      <SafetyScorePill view={score} />
      <PendingBackendButton variant="outline" className="rounded-[10px]">
        <IconSend01 className="size-4" aria-hidden="true" />
        Send to Telegram
      </PendingBackendButton>
      <ReportingBoundary name="candidate-ai-call" variant="compact" fallbackClassName="h-9 w-24">
        <CandidateAiCallButton hiringCase={hiringCase} />
      </ReportingBoundary>
      {/* The menu's dialogs live here, outside the tab columns' boundaries — a
        throw in one of them must not take the page down. */}
      <ReportingBoundary name="candidate-actions" variant="compact" fallbackClassName="h-9 w-10">
        <CandidateActions candidate={candidate} hiringCase={hiringCase} />
      </ReportingBoundary>
    </DetailPageHeader>
  );
};
