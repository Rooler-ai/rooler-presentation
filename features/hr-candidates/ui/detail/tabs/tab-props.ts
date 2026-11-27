import type { ReactNode } from "react";

import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";

/** What every tab body gets from the page: the candidate (its uuid is the hiring case uuid) and the rail. */
export interface CandidateTabProps {
  candidate: CandidateRead;
  /** The right rail, composed by the view for this tab. */
  rail: ReactNode;
}
