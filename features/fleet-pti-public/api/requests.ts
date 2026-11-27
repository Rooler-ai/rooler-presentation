/**
 * Thin wrappers over the generated fleet-pti-public client — one adapter file
 * to fix if the backend relocates the tag on a regen.
 */
import {
  fleetPtiPublicAnswerPtiStep,
  fleetPtiPublicClearPtiStepMedia,
  fleetPtiPublicDeletePtiStepMedia,
  fleetPtiPublicGetPti,
  fleetPtiPublicSubmitPti,
  fleetPtiPublicUploadPtiStepMedia,
} from "@/shared/api/generated/fleet-pti-public/fleet-pti-public";

import type { PTIStepAnswer } from "../model/types";

export const fleetPtiPublicApi = {
  get: (token: string) => fleetPtiPublicGetPti(token),
  answerStep: (token: string, stepUuid: string, data: PTIStepAnswer) =>
    fleetPtiPublicAnswerPtiStep(token, stepUuid, data),
  uploadStepMedia: (token: string, stepUuid: string, files: File[]) =>
    fleetPtiPublicUploadPtiStepMedia(token, stepUuid, { files }),
  deleteStepMedia: (token: string, stepUuid: string, fileUuid: string) =>
    fleetPtiPublicDeletePtiStepMedia(token, stepUuid, fileUuid),
  clearStepMedia: (token: string, stepUuid: string) =>
    fleetPtiPublicClearPtiStepMedia(token, stepUuid),
  submit: (token: string) => fleetPtiPublicSubmitPti(token),
};
