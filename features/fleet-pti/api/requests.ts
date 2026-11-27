/**
 * Thin wrappers over the generated fleet-pti client — one adapter file to fix if
 * the backend relocates the tag on a regen.
 */
import {
  fleetPtiAddPtiTemplateStep,
  fleetPtiCreatePtiPublicLink,
  fleetPtiCreatePtiSchedule,
  fleetPtiCreatePtiTemplate,
  fleetPtiDeletePtiPublicLink,
  fleetPtiDeletePtiSchedule,
  fleetPtiDeletePtiTemplate,
  fleetPtiDeletePtiTemplateStep,
  fleetPtiDownloadPtiReport,
  fleetPtiGetPtiOccurrence,
  fleetPtiGetPtiSchedule,
  fleetPtiGetPtiTemplate,
  fleetPtiListPtiOccurrences,
  fleetPtiListPtiSchedules,
  fleetPtiListPtiTemplates,
  fleetPtiRerunPtiAiReview,
  fleetPtiReviewPtiOccurrence,
  fleetPtiUpdatePtiSchedule,
  fleetPtiUpdatePtiTemplate,
  fleetPtiUpdatePtiTemplateStep,
  fleetPtiUploadPtiTemplateInstructionImage,
} from "@/shared/api/generated/fleet-pti/fleet-pti";

import type {
  FleetPtiListPtiOccurrencesParams,
  FleetPtiListPtiSchedulesParams,
  FleetPtiListPtiTemplatesParams,
  PTIOccurrenceReview,
  PTIScheduleCreate,
  PTIScheduleUpdate,
  PTITemplateCreate,
  PTITemplateStepCreate,
  PTITemplateStepUpdate,
  PTITemplateUpdate,
} from "../model/types";

export const fleetPtiApi = {
  list: (params?: FleetPtiListPtiTemplatesParams) => fleetPtiListPtiTemplates(params),
  get: (uuid: string) => fleetPtiGetPtiTemplate(uuid),
  create: (data: PTITemplateCreate) => fleetPtiCreatePtiTemplate(data),
  update: (uuid: string, data: PTITemplateUpdate) => fleetPtiUpdatePtiTemplate(uuid, data),
  remove: (uuid: string) => fleetPtiDeletePtiTemplate(uuid),

  addStep: (uuid: string, data: PTITemplateStepCreate) => fleetPtiAddPtiTemplateStep(uuid, data),
  updateStep: (uuid: string, stepUuid: string, data: PTITemplateStepUpdate) =>
    fleetPtiUpdatePtiTemplateStep(uuid, stepUuid, data),
  removeStep: (uuid: string, stepUuid: string) => fleetPtiDeletePtiTemplateStep(uuid, stepUuid),
  /** Uploads a step's instruction image, scoped to the template (no step uuid needed). */
  uploadInstructionImage: (uuid: string, image: File) =>
    fleetPtiUploadPtiTemplateInstructionImage(uuid, { image }),
};

export const fleetPtiScheduleApi = {
  list: (params?: FleetPtiListPtiSchedulesParams) => fleetPtiListPtiSchedules(params),
  get: (uuid: string) => fleetPtiGetPtiSchedule(uuid),
  create: (data: PTIScheduleCreate) => fleetPtiCreatePtiSchedule(data),
  update: (uuid: string, data: PTIScheduleUpdate) => fleetPtiUpdatePtiSchedule(uuid, data),
  remove: (uuid: string) => fleetPtiDeletePtiSchedule(uuid),
};

export const fleetPtiOccurrenceApi = {
  list: (params?: FleetPtiListPtiOccurrencesParams) => fleetPtiListPtiOccurrences(params),
  get: (uuid: string) => fleetPtiGetPtiOccurrence(uuid),
  review: (uuid: string, data: PTIOccurrenceReview) => fleetPtiReviewPtiOccurrence(uuid, data),
  /** The inspection's PDF report (a Blob; the request layer drops the attachment name). */
  reportPdf: (uuid: string) => fleetPtiDownloadPtiReport(uuid),
  /** Mints a no-login link for this occurrence — replaces any link already live on it. */
  createPublicLink: (uuid: string) => fleetPtiCreatePtiPublicLink(uuid),
  /** Revokes the occurrence's live link, if any. */
  deletePublicLink: (uuid: string) => fleetPtiDeletePtiPublicLink(uuid),
  /** Queues the AI review again, even if it already finished or errored. */
  rerunAiReview: (uuid: string) => fleetPtiRerunPtiAiReview(uuid),
};
