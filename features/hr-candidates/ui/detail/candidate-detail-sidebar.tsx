"use client";

import type { ReactNode } from "react";

import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";
import { ReportingBoundary } from "@/shared/ui";

import {
  CandidateAiCallCard,
  CandidateMainInfoCard,
  type CandidateMainInfoVariant,
} from "./sections";

export interface CandidateDetailSidebarProps {
  candidate: CandidateRead;
  /** Which tab the rail belongs to — decides the Main info rows. */
  variant?: CandidateMainInfoVariant;
  /**
   * The card under Main info, filling the rest of the rail — the "Documents"
   * checklist (`CandidateRailDocumentsCard`, the case's qualification-file
   * slots) on most tabs, "How this works" and the driver's rights on PEV.
   */
  belowMainInfo?: ReactNode;
}

/**
 * Right rail of the candidate tabs (Pipeline 2778:42279, Application
 * 5391:97931, PEV 5546:80418): the Main info card, the case's "AI call" card
 * (only when it had one), then the tab's second card filling the rest of the
 * rail — cards 4px apart on the secondary background.
 */
export function CandidateDetailSidebar({
  candidate,
  variant = "pipeline",
  belowMainInfo,
}: CandidateDetailSidebarProps) {
  return (
    <div className="flex min-h-full flex-col gap-1">
      <CandidateMainInfoCard candidate={candidate} variant={variant} />
      <ReportingBoundary name="candidate-rail-ai-call" variant="compact" fallbackClassName="h-24">
        <CandidateAiCallCard candidateUuid={candidate.uuid} />
      </ReportingBoundary>
      {belowMainInfo}
    </div>
  );
}
