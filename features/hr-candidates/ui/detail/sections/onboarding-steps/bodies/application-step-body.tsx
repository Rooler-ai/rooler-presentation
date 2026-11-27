"use client";

import { ApplicationStepBody } from "../application-step-body";
import type { StepBodyEntry, StepBodyProps } from "./step-body-entry";

/**
 * The `application` step's body: the application's CDL fields and the link
 * actions, on `GET …/application` and `POST …/application/send` / `…/link`
 * (docs/guides/hr/04-application.md).
 */
const Body = ({ candidateUuid, readOnly }: StepBodyProps) => (
  <ApplicationStepBody candidateUuid={candidateUuid} readOnly={readOnly} />
);

export const applicationStepBody: StepBodyEntry = {
  ready: true,
  Body,
};
