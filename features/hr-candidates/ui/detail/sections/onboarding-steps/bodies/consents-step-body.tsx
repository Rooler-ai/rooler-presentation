"use client";

import { ConsentsStepBody } from "../consents-step-body";
import type { StepBodyEntry } from "./step-body-entry";

/**
 * The `consents` step's body: the case's consent packets
 * (`GET /hr/hiring-cases/{uuid}/consents`) and the send / resend action —
 * docs/guides/hr/03-consents.md.
 */
const Body: StepBodyEntry["Body"] = ({ candidateUuid, readOnly }) => (
  <ConsentsStepBody candidateUuid={candidateUuid} readOnly={readOnly} />
);

export const consentsStepBody: StepBodyEntry = {
  ready: true,
  Body,
};
