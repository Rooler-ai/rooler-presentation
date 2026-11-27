/**
 * Thin wrappers over the generated `hr-feedback` client — one adapter file to
 * fix if the backend relocates the tag on a regen.
 */
import {
  hrFeedbackAcknowledgeCompanyFeedback,
  hrFeedbackCompanyFeedbackSummary,
  hrFeedbackDeleteCompanyFeedback,
  hrFeedbackFeedbackQueryConfig,
  hrFeedbackGetCompanyFeedback,
  hrFeedbackListCompanyFeedback,
} from "@/shared/api/generated/hr-feedback/hr-feedback";

import type { HrFeedbackListCompanyFeedbackParams } from "../model/types";

export const hrFeedbackApi = {
  list: (params: HrFeedbackListCompanyFeedbackParams) => hrFeedbackListCompanyFeedback(params),
  get: (uuid: string) => hrFeedbackGetCompanyFeedback(uuid),
  remove: (uuid: string) => hrFeedbackDeleteCompanyFeedback(uuid),
  acknowledge: (uuid: string) => hrFeedbackAcknowledgeCompanyFeedback(uuid),
  summary: () => hrFeedbackCompanyFeedbackSummary(),
  queryConfig: () => hrFeedbackFeedbackQueryConfig(),
};
