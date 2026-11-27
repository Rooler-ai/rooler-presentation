/**
 * General Issues feature — public API.
 * Import from `@/features/general-issues` only; avoid deep imports.
 */
export { GeneralIssuesTable, GeneralIssueDetailView, type GeneralIssueDetailViewProps } from "./ui";
export { generalIssuesKeys } from "./api/query-keys";
export {
  useInfiniteGeneralIssuesQuery,
  useGeneralIssueDetailQuery,
  useCreateGeneralIssueMutation,
  useUpdateGeneralIssueMutation,
  useDeleteGeneralIssueMutation,
  type GeneralIssuesInfiniteQueryParams,
} from "./hooks";
export {
  mapGeneralIssueToRow,
  GENERAL_ISSUE_STATUS_OPTIONS,
  GENERAL_ISSUE_PRIORITY_OPTIONS,
  getGeneralIssueStatusLabel,
  getGeneralIssueStatusColor,
  getGeneralIssuePriorityLabel,
  getGeneralIssuePriorityColor,
  type GeneralIssueRow,
  type SelectOption,
} from "./model";
export {
  GeneralIssueFormDrawer,
  type GeneralIssueFormMode,
  type GeneralIssueFormDrawerProps,
} from "./ui/create-general-issue-form";
