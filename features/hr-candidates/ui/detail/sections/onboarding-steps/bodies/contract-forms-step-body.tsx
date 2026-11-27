"use client";

import { ContractFormsBody } from "../signatures/contract-forms-body";
import type { StepBodyEntry, StepBodyProps } from "./step-body-entry";

/**
 * The `contract_forms` step's body: the case's newest e-signature package and
 * its actions (docs/guides/hr/07-signatures.md).
 */
const Body = ({ candidateUuid, readOnly }: StepBodyProps) => (
  <ContractFormsBody candidateUuid={candidateUuid} readOnly={readOnly} />
);

export const contractFormsStepBody: StepBodyEntry = {
  ready: true,
  Body,
};
