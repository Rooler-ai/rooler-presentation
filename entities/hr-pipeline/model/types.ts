/**
 * HR pipeline entity — type seam over the generated `hr-pipeline` client.
 * Features import from here, not from `shared/api/generated/*` directly.
 */
export type {
  RecruitmentSourceRead,
  RecruitmentSourceCreate,
  RecruitmentSourceUpdate,
  SourceWebhookRead,
  SourceWebhookTestRead,
} from "@/shared/api/generated/models";
