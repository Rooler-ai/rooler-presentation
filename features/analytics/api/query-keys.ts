import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";
import type { MarketVolumeSide } from "../model/types";

const base = createQueryKeys("analytics");

// rangeStart + rangeEnd fully identify a period now — every period is a range.
const periodKey =
  (dataset: string) => (scopeKey: QueryScope, rangeStart: string, rangeEnd: string) =>
    base.sub(scopeKey, dataset, rangeStart, rangeEnd);

export const analyticsKeys = {
  ...base,
  dispatchTotals: periodKey("dispatch-totals"),
  // ONE cache entry per range for the loads funnel — the KPI row and the
  // "Loads by status" chart both read it, so the endpoint is fetched once.
  operations: periodKey("operations"),
  revenueSeries: periodKey("revenue-series"),
  topDrivers: periodKey("top-drivers"),
  // `side` is part of the key — Pickup and Delivery are separate requests,
  // each cached (and re-fetched) on its own.
  stateVolumes: (
    scopeKey: QueryScope,
    rangeStart: string,
    rangeEnd: string,
    side: MarketVolumeSide,
  ) => base.sub(scopeKey, "state-volumes", rangeStart, rangeEnd, side),
  dispatcherPerformance: periodKey("dispatcher-performance"),
  utilizationGaps: periodKey("utilization-gaps"),
  topCustomers: periodKey("top-customers"),
  // Recruiter-call rollups (RingCentral pipeline) — same range-keyed shape.
  recruiterCallFrequency: periodKey("recruiter-call-frequency"),
  recruiterCallScores: periodKey("recruiter-call-scores"),
  candidateCallCorrelation: periodKey("candidate-call-correlation"),
  driverTerminations: periodKey("driver-terminations"),
  // The driver/rate filters change which rows come back, so they belong in the
  // key; the selection-wide averages in the same response are unaffected by them.
  driverPayComparison: (
    scopeKey: QueryScope,
    rangeStart: string,
    rangeEnd: string,
    filters: { driverUuids?: string[]; rateType?: string },
  ) => base.sub(scopeKey, "driver-pay-comparison", rangeStart, rangeEnd, filters),
};
