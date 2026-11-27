/**
 * Compensations entity — public API for driver/vendor charges and payments
 * raised from a source record (work order, inspection, …) and collected by
 * payroll or a vendor bill. Import only from `@/entities/compensations`
 * (keeps features free of `generated/`).
 */
export * from "./model";
export * from "./lib";
export * from "./ui";
export { compensationsApi, compensationKeys } from "./api";
export {
  useCompensationsQuery,
  useCreateCompensationMutation,
  useUpdateCompensationMutation,
  useDeleteCompensationMutation,
  useDecisionLockedCompensationsByDriver,
  useDecisionLockedCompensationsBySource,
  useDecisionLockedCompensationsByUuid,
  useCompensationPermissions,
} from "./hooks";
