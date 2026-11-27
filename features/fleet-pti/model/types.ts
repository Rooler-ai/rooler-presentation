/**
 * Type seam for Fleet PTI. UI imports from here, never from `generated/` directly
 * (adapter boundary — see architecture ADRs).
 */
import type {
  FleetPtiListPtiOccurrencesParams,
  FleetPtiListPtiSchedulesParams,
  FleetPtiListPtiTemplatesParams,
  PTIAIConcern,
  PTIAIConcernCategory,
  PTIAIConcernSeverity,
  PTIAIReview,
  PTIAIReviewStatus,
  PTIDriverRef,
  PTIMediaRead,
  PTIOccurrenceListRead,
  PTIOccurrenceListResponse,
  PTIOccurrenceRead,
  PTIOccurrenceReview,
  PTIPublicLinkRead,
  PTIScheduleCreate,
  PTIScheduleRead,
  PTIScheduleUpdate,
  PTIStepAppliesTo,
  PTIStepResponseType,
  PTIStepResultRead,
  PTITemplateCreate,
  PTITemplateInstructionImageRead,
  PTITemplateListItem,
  PTITemplateRead,
  PTITemplateStepCreate,
  PTITemplateStepRead,
  PTITemplateStepUpdate,
  PTITemplateUpdate,
  PTIUserRef,
  PTIVehicleRef,
} from "@/shared/api/generated/models";

export type {
  FleetPtiListPtiOccurrencesParams,
  FleetPtiListPtiSchedulesParams,
  FleetPtiListPtiTemplatesParams,
  PTIAIConcern,
  PTIAIConcernCategory,
  PTIAIConcernSeverity,
  PTIAIReview,
  PTIAIReviewStatus,
  PTIDriverRef,
  PTIMediaRead,
  PTIOccurrenceListRead,
  PTIOccurrenceListResponse,
  PTIOccurrenceRead,
  PTIOccurrenceReview,
  PTIPublicLinkRead,
  PTIScheduleCreate,
  PTIScheduleRead,
  PTIScheduleUpdate,
  PTIStepAppliesTo,
  PTIStepResponseType,
  PTIStepResultRead,
  PTITemplateCreate,
  PTITemplateInstructionImageRead,
  PTITemplateListItem,
  PTITemplateRead,
  PTITemplateStepCreate,
  PTITemplateStepRead,
  PTITemplateStepUpdate,
  PTITemplateUpdate,
  PTIUserRef,
  PTIVehicleRef,
};

export { PTIStepAppliesTo as PTIStepAppliesToEnum } from "@/shared/api/generated/models";
export { PTIStepResponseType as PTIStepResponseTypeEnum } from "@/shared/api/generated/models";
export { PTIScheduleType as PTIScheduleTypeEnum } from "@/shared/api/generated/models";
export { PTIOccurrenceStatus as PTIOccurrenceStatusEnum } from "@/shared/api/generated/models";
export { PTIStepOutcome as PTIStepOutcomeEnum } from "@/shared/api/generated/models";
export { PTIStepStatus as PTIStepStatusEnum } from "@/shared/api/generated/models";
export { PTIAIReviewStatus as PTIAIReviewStatusEnum } from "@/shared/api/generated/models";
export { PTIAIConcernSeverity as PTIAIConcernSeverityEnum } from "@/shared/api/generated/models";

export type { PTIScheduleType } from "@/shared/api/generated/models";
export type { PTIOccurrenceStatus } from "@/shared/api/generated/models";
export type { PTIStepOutcome } from "@/shared/api/generated/models";
export type { PTIStepStatus } from "@/shared/api/generated/models";
