/**
 * Driver safety score entity (docs/guides/hr/14-driver-safety-score.md) —
 * `GET /drivers/{uuid}/safety-score` behind both its read permissions, its
 * mapping onto the score pill's view model, the pill itself with its hover
 * breakdown (drawn by the shared `@/shared/ui/score-breakdown`; the pill takes
 * a second score — the driver page's behavioral score — as `secondary` +
 * `children`), and the realtime refetch. Shared by the driver page header (`features/drivers`) and the
 * candidate header (`features/hr-candidates`, which also feeds the pill its
 * pre-hire hiring score). Import only from `@/entities/driver-safety-score`.
 */
export * from "./model";
export * from "./lib";
export * from "./hooks";
export * from "./ui";
export { driverSafetyScoreKeys } from "./api";
export { driverSafetyScoreRefetch, useDriverSafetyScoreRealtime } from "./realtime";
