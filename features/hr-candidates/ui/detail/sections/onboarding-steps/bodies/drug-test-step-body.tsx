"use client";

import { DrugTestStepBody } from "../drug-test/drug-test-step-body";
import type { StepBodyEntry } from "./step-body-entry";

/**
 * The `drug_test` step's body: the case's drug test
 * (`GET /hr/hiring-cases/{uuid}/drug-test`) and the DER's Record result /
 * Clear result — docs/guides/hr/06-screening-checks.md, "Drug test".
 */
const Body: StepBodyEntry["Body"] = ({ candidateUuid, readOnly }) => (
  <DrugTestStepBody candidateUuid={candidateUuid} readOnly={readOnly} />
);

export const drugTestStepBody: StepBodyEntry = {
  ready: true,
  Body,
};
