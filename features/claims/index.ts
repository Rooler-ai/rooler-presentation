/**
 * Claims feature — public API.
 * Import from `@/features/claims` only; avoid deep imports.
 */
export { ClaimsBoard, ClaimsTable, type ClaimsTableProps } from "./ui";
export { toCreatePayload } from "./lib/create-claim-form-mapper";
export { claimsApi, claimsKeys } from "./api";
export {
  useDriverClaimsQuery,
  useVehicleClaimsQuery,
  useTruckClaimsQuery,
  useVehicleClaimsBalanceQuery,
  useTrailerClaimsQuery,
  type ClaimVehicle,
  usePatchClaimMutation,
  useCreateClaimMutation,
  useCreateClaimAutoMutation,
  claimStartStageOptions,
  useClaimWorkflowTemplatesQuery,
  useNextClaimNumberQuery,
} from "./hooks";
export {
  mapApiClaimToRow,
  CLAIM_STATUS_OPTIONS,
  CLAIM_STAGE_OPTIONS,
  getClaimStatusColor,
  getClaimStatusLabel,
  getClaimStageColor,
  getClaimStageLabel,
  type ClaimRow,
  type ClaimStateOption,
  CLAIM_DIRECTION_OPTIONS,
  CLAIM_TYPE_OPTIONS,
  CLAIM_INJURY_COVERAGE_OPTIONS,
  CLAIM_INJURY_EMPLOYMENT_OPTIONS,
  CLAIM_FILE_REF,
  claimCreateFormSchema,
  isCargoClaimType,
  isDriverInjuryClaimType,
  type ClaimCreateFormValues,
} from "./model";
export { CLAIM_EXPORT_COLUMNS } from "./lib/export-columns";
export {
  buildClaimBalanceKpis,
  buildClaimKpis,
  casesCaption,
  formatCompactAmount,
  type ClaimKpiCards,
} from "./lib/claim-kpis";
