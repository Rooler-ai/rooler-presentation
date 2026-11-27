export { useTrucksQuery, useInfiniteTrucksQuery, type TrucksQueryParams } from "./use-trucks-query";
export { useTruckDetailQuery } from "./use-truck-detail-query";
export { useTruckFinanceQuery } from "./use-truck-finance-query";
export { useTruckInsuranceCoveragesQuery } from "./use-truck-insurance-coverages";
export {
  useCreateTruckMutation,
  useUpdateTruckMutation,
  useUploadTruckImageMutation,
  useDeleteTruckImageMutation,
} from "./use-truck-mutations";
export { useTruckFuelCardQuery, useTruckTollDeviceQuery } from "./use-truck-related-records";
export { useTruckSummaryCardsQuery } from "./use-truck-analytics";
export {
  useTruckVehicleHistoryQuery,
  type TruckVehicleHistoryParams,
} from "./use-truck-vehicle-history-query";
export { useTruckAiSummaryQuery } from "./use-truck-ai-summary-query";
export {
  useTruckAssignmentsQuery,
  type TruckAssignmentsParams,
} from "./use-truck-assignments-query";
export { useTruckAssignmentMutations } from "./use-truck-assignment-mutations";
export { useTruckOverviewQuery } from "./use-truck-overview-query";
export { useTruckIftaDecalsQuery, useTruckIftaDecalMutations } from "./use-truck-ifta-decals";
export {
  useBindersQuery,
  useBinderQuery,
  useBinderScansQuery,
  useBinderVisibilityMutation,
  binderVisibilityMutationKey,
  useReplaceBinderCodeMutation,
  useRefreshBinderAfterPrint,
} from "./use-binders";
