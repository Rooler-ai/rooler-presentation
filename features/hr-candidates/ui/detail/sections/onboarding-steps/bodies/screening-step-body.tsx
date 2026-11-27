"use client";

import { ScreeningBoard } from "../screening/screening-board";
import type { StepBodyEntry, StepBodyProps } from "./step-body-entry";

/**
 * The `screening` step's body: the case's screening board — MVR, PSP,
 * Clearinghouse, background — each check as the card for where it stands,
 * with the actions the server offers (docs/guides/hr/06-screening-checks.md).
 */
const Body = ({ candidateUuid, readOnly }: StepBodyProps) => (
  <ScreeningBoard candidateUuid={candidateUuid} readOnly={readOnly} />
);

export const screeningStepBody: StepBodyEntry = {
  ready: true,
  flush: true,
  Body,
};
