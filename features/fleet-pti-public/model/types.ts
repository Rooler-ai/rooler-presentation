/**
 * Type seam for the public PTI link. UI imports from here, never from
 * `generated/` directly (adapter boundary — see architecture ADRs).
 */
import type {
  PTIAIConcern,
  PTIAIReview,
  PTIMediaRead,
  PTIOccurrenceRead,
  PTIStepAnswer,
  PTIStepResponseType,
  PTIStepResultRead,
} from "@/shared/api/generated/models";

export type {
  PTIAIConcern,
  PTIAIReview,
  PTIMediaRead,
  PTIOccurrenceRead,
  PTIStepAnswer,
  PTIStepResponseType,
  PTIStepResultRead,
};

export { PTIStepResponseType as PTIStepResponseTypeEnum } from "@/shared/api/generated/models";
export { PTIOccurrenceStatus as PTIOccurrenceStatusEnum } from "@/shared/api/generated/models";
export { PTIStepStatus as PTIStepStatusEnum } from "@/shared/api/generated/models";
export { PTIAIConcernSeverity as PTIAIConcernSeverityEnum } from "@/shared/api/generated/models";
