"use client";

import { EventStepBody } from "../events/event-step-body";
import type { StepBodyEntry, StepBodyProps } from "./step-body-entry";

/**
 * The `orientation` step's body: the scheduled orientation and its commands
 * (docs/guides/hr/02b, 08). No Figma frame yet — kept minimal.
 */
const Body = ({ candidateUuid, step, readOnly }: StepBodyProps) => (
  <EventStepBody
    candidateUuid={candidateUuid}
    stepKey="orientation"
    stepStatus={step.status}
    readOnly={readOnly}
  />
);

export const orientationStepBody: StepBodyEntry = {
  ready: true,
  Body,
};
