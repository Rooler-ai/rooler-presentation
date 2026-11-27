"use client";

import { EventStepBody } from "../events/event-step-body";
import type { StepBodyEntry, StepBodyProps } from "./step-body-entry";

/**
 * The `road_test` step's body: the scheduled road test, its commands and
 * "Accept CDL instead" (docs/guides/hr/02b). No Figma frame yet — kept minimal.
 */
const Body = ({ candidateUuid, step, readOnly }: StepBodyProps) => (
  <EventStepBody
    candidateUuid={candidateUuid}
    stepKey="road_test"
    stepStatus={step.status}
    readOnly={readOnly}
  />
);

export const roadTestStepBody: StepBodyEntry = {
  ready: true,
  Body,
};
