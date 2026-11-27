"use client";

import { InsuranceNoticeStepBody } from "../insurance/insurance-notice-step-body";
import type { StepBodyEntry } from "./step-body-entry";

/**
 * The `insurance_notice` step's body: the case's insurance card
 * (`GET /hr/hiring-cases/{uuid}/insurance-notice`) and Send / Resend / Remind /
 * Cancel — docs/guides/hr/11-settings-pipeline.md, "The insurance step card on a case".
 */
const Body: StepBodyEntry["Body"] = ({ candidateUuid, readOnly }) => (
  <InsuranceNoticeStepBody candidateUuid={candidateUuid} readOnly={readOnly} />
);

export const insuranceNoticeStepBody: StepBodyEntry = {
  ready: true,
  Body,
};
