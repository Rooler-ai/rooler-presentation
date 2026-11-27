import type { ElementType } from "react";

import {
  IconClipboardCheck,
  IconEye,
  IconFile06,
  IconSignal01,
  IconUser02,
} from "@/shared/ui/icons";

/** Query param that deep-links the active tab. Absent / unknown → Pipeline. */
export const CANDIDATE_DETAIL_TAB_PARAM = "tab";

/**
 * Section tabs of the candidate detail page, in the order the latest frames
 * draw them (Figma 5546:81007: Pipeline · Application · PEV · Activity ·
 * Documents · Review). PEV — previous employment verification — is task 12
 * (the frames first drew it "FEV", a typo).
 */
export const CANDIDATE_DETAIL_TABS = [
  { value: "pipeline", label: "Pipeline", icon: IconClipboardCheck },
  { value: "application", label: "Application", icon: IconUser02 },
  { value: "pev", label: "PEV", icon: IconFile06 },
  { value: "activity", label: "Activity", icon: IconSignal01 },
  { value: "documents", label: "Documents", icon: IconFile06 },
  { value: "review", label: "Review", icon: IconEye },
] as const satisfies readonly { value: string; label: string; icon: ElementType }[];

export type CandidateDetailTabValue = (typeof CANDIDATE_DETAIL_TABS)[number]["value"];

/**
 * Tabs kept in the code but off the strip. Review is hidden at the user's call
 * (2026-10-20) until its frame arrives; a `?tab=review` link lands on Pipeline.
 */
const HIDDEN_TABS: ReadonlySet<CandidateDetailTabValue> = new Set(["review"]);

/** The tabs the strip shows. */
export const CANDIDATE_DETAIL_VISIBLE_TABS = CANDIDATE_DETAIL_TABS.filter(
  (tab) => !HIDDEN_TABS.has(tab.value),
);

/** A `?tab=` value the strip shows — anything else (a hidden tab included) falls back to Pipeline. */
export const isCandidateDetailTabValue = (value: string | null): value is CandidateDetailTabValue =>
  CANDIDATE_DETAIL_VISIBLE_TABS.some((tab) => tab.value === value);
