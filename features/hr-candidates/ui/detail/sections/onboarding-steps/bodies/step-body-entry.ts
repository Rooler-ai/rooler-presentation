import type { ComponentType } from "react";

import type { StepRead } from "@/shared/api/generated/models";

/** What every step body gets from its row. */
export interface StepBodyProps {
  /** The candidate's uuid — also its hiring case uuid (the candidate row is the case). */
  candidateUuid: string;
  /** The step as the hiring case returned it (status, owner, children, override reason…). */
  step: StepRead;
  /** The case is hired or archived: step commands answer 409, so offer none. */
  readOnly: boolean;
}

/**
 * One step's expanded body. Each lives in its own file under `bodies/` and is
 * registered once in `bodies/index.ts`, so the bodies are built independently.
 */
export interface StepBodyEntry {
  /** `false` — the row doesn't open yet (no body for this step). */
  ready: boolean;
  /** The body sits 10px under the header with no dashed rule (Figma 5483:92809, 5494:95031). */
  flush?: boolean;
  Body: ComponentType<StepBodyProps>;
}
