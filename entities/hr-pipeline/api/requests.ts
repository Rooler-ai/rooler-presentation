/**
 * Thin wrappers over the generated `hr-pipeline` client — one adapter file to
 * fix if the backend relocates the tag on a regen.
 */
import {
  hrPipelineCreatePipelineSource,
  hrPipelineDeletePipelineSource,
  hrPipelineListPipelineSources,
  hrPipelineUpdatePipelineSource,
} from "@/shared/api/generated/hr-pipeline/hr-pipeline";
import {
  hrHiringSourcesGetSourceWebhook,
  hrHiringSourcesRotateSourceWebhookSecret,
  hrHiringSourcesSendTestLead,
} from "@/shared/api/generated/hr-hiring-sources/hr-hiring-sources";
import { companyRequestOptions } from "@/shared/tenancy";

import type { RecruitmentSourceCreate, RecruitmentSourceUpdate } from "../model/types";

export const hrPipelineApi = {
  listSources: () => hrPipelineListPipelineSources(),
  createSource: (data: RecruitmentSourceCreate) => hrPipelineCreatePipelineSource(data),
  updateSource: (uuid: string, data: RecruitmentSourceUpdate) =>
    hrPipelineUpdatePipelineSource(uuid, data),
  deleteSource: (uuid: string) => hrPipelineDeletePipelineSource(uuid),
  // A source's lead webhook is kept per company (`requires_company`): each call
  // is pinned to one company, so several selected companies never get the 422.
  getSourceWebhook: (sourceUuid: string, companyUuid: string) =>
    hrHiringSourcesGetSourceWebhook(sourceUuid, companyRequestOptions(companyUuid)),
  rotateSourceWebhookSecret: (sourceUuid: string, companyUuid: string) =>
    hrHiringSourcesRotateSourceWebhookSecret(sourceUuid, companyRequestOptions(companyUuid)),
  sendTestLead: (sourceUuid: string, companyUuid: string) =>
    hrHiringSourcesSendTestLead(sourceUuid, companyRequestOptions(companyUuid)),
};
