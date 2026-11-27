/**
 * HR Feedback — type seam over the generated `hr-feedback` client. Features
 * import from here, not from `shared/api/generated/*` directly.
 */
export type {
  FeedbackRead,
  FeedbackSummaryRead,
  FeedbackCounts,
  DepartmentFeedbackSummary,
  MemberFeedbackSummary,
  PageFeedbackRead,
  HrFeedbackListCompanyFeedbackParams,
} from "@/shared/api/generated/models";

export { FeedbackType } from "@/shared/api/generated/models";
