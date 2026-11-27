import type { StepKey } from "@/shared/api/generated/models";

import { applicationStepBody } from "./application-step-body";
import { cdlVerificationStepBody } from "./cdl-verification-step-body";
import { consentsStepBody } from "./consents-step-body";
import { contractFormsStepBody } from "./contract-forms-step-body";
import { drugTestStepBody } from "./drug-test-step-body";
import { insuranceNoticeStepBody } from "./insurance-notice-step-body";
import { orientationStepBody } from "./orientation-step-body";
import { roadTestStepBody } from "./road-test-step-body";
import { screeningStepBody } from "./screening-step-body";
import type { StepBodyEntry } from "./step-body-entry";

export type { StepBodyEntry, StepBodyProps } from "./step-body-entry";

/**
 * The body each top-level step opens onto, by step key. A key with no entry
 * (or `ready: false`) is a plain row. Child steps (`cdl_review`, `mvr`, `psp`,
 * `clearinghouse`, `background`, `pev`) are drawn inside their parent's body.
 */
export const STEP_BODIES: Partial<Record<StepKey, StepBodyEntry>> = {
  consents: consentsStepBody,
  application: applicationStepBody,
  cdl_verification: cdlVerificationStepBody,
  screening: screeningStepBody,
  insurance_notice: insuranceNoticeStepBody,
  contract_forms: contractFormsStepBody,
  drug_test: drugTestStepBody,
  orientation: orientationStepBody,
  road_test: roadTestStepBody,
};
