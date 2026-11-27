/**
 * Domain DTOs for the dispatch analytics dashboard. Transport-agnostic on
 * purpose: widgets and hooks consume these shapes only, the mapping from the
 * (future) backend contract lives entirely in `api/analytics-adapter.ts`.
 */

/**
 * What the dashboard renders for: an arbitrary date range picked in the
 * period picker (a quick preset or a custom two-click selection — the picker
 * makes no distinction once applied).
 */
export interface AnalyticsPeriod {
  start: Date;
  end: Date;
}

/**
 * The data-source contract of the dashboard. Lives here (not in
 * `api/analytics-adapter.ts`) so implementations — the mock today, the real
 * client later — can type themselves against it without importing the adapter
 * module that in turn imports them (madge flags that cycle in CI).
 */
export interface AnalyticsAdapter {
  /** Summary aggregates of one range — combined with the funnel into KPIs by the hooks. */
  getDispatchTotals(params: AnalyticsRangeParams): Promise<DispatchTotals>;
  /**
   * The loads funnel of one range. One fetch feeds BOTH the KPI row's loads
   * count and the "Loads by status" chart — the hooks share it through a
   * single per-range query key instead of each pulling the endpoint again.
   */
  getOperationsSnapshot(params: AnalyticsRangeParams): Promise<OperationsSnapshot>;
  getRevenueSeries(params: AnalyticsRangeParams): Promise<RevenuePoint[]>;
  getTopDrivers(params: AnalyticsRangeParams): Promise<DriverStat[]>;
  /** One side per call — `USMap`'s Pickup/Delivery tab drives a fresh request, not a client-side re-slice of both. */
  getStateVolumes(params: AnalyticsRangeParams, side: MarketVolumeSide): Promise<StateVolume[]>;
  getDispatcherPerformance(params: AnalyticsRangeParams): Promise<DispatcherPerformance[]>;
  getUtilizationGapReasons(params: AnalyticsRangeParams): Promise<UtilizationGapReason[]>;
  getTopCustomers(params: AnalyticsRangeParams): Promise<CustomerRevenueStat[]>;
}

export interface AnalyticsRangeParams {
  /** ISO `yyyy-mm-dd`, first day of the selected period. */
  rangeStart: string;
  /** ISO `yyyy-mm-dd`, last day of the selected period. */
  rangeEnd: string;
}

/** The company of a per-company breakdown row (`CompanySummary` on the wire). */
export interface BreakdownCompany {
  uuid: string;
  name: string;
}

/**
 * One selected company's own figures of an aggregate (`by_company[]` on the
 * wire), mapped by the same rules as the aggregate itself.
 */
export interface CompanyFigures<T> {
  company: BreakdownCompany;
  figures: T;
}

/**
 * The per-company split of an aggregate: `null` unless the request spanned two
 * or more companies — the BACKEND decides, a widget renders it whenever it is
 * non-null and never re-derives it from the selection.
 */
export type ByCompany<T> = CompanyFigures<T>[] | null;

/** The figures of `dispatch-analytics-summary` the KPIs derive from. */
export interface DispatchFigures {
  revenue: number;
  /** Revenue per mile, dollars; `null` when the period has no loads. */
  rpm: number | null;
}

/** `dispatch-analytics-summary` distilled: the selection's figures + each company's. */
export interface DispatchTotals extends DispatchFigures {
  byCompany: ByCompany<DispatchFigures>;
}

/** The figures of `dispatch-operations-loads`: the funnel total + its per-status cells. */
export interface OperationsFigures {
  loads: number;
  statuses: StatusCount[];
}

/** `dispatch-operations-loads` distilled: the selection's funnel + each company's. */
export interface OperationsSnapshot extends OperationsFigures {
  byCompany: ByCompany<OperationsFigures>;
}

export interface KpiSnapshot {
  revenue: number;
  /** `null` when the period has no RPM to fold miles back out of. */
  miles: number | null;
  /** Revenue per mile, dollars; `null` when the period has no loads. */
  rpm: number | null;
  loads: number;
}

export interface PeriodKpis extends KpiSnapshot {
  /** Same metrics for the preceding period — feeds the "vs last …" trend. */
  prev: KpiSnapshot;
  /** The current period per selected company; `null` under one company. */
  byCompany: ByCompany<KpiSnapshot>;
}

export interface RevenuePoint {
  /** ISO `yyyy-mm-dd`; for yearly granularity — the first day of the month. */
  date: string;
  revenue: number;
}

export interface StatusCount {
  status: string;
  label: string;
  count: number;
}

export interface DriverStat {
  driverId: string;
  /** The driver's page (BAC-514); `null` for a row no single driver stands behind. */
  driverUuid: string | null;
  name: string;
  revenue: number;
  loads: number;
  miles: number;
}

/** One dispatcher's period totals for the comparison table. */
export interface DispatcherPerformance {
  /** Stable row key — the member's uuid when the row has one, else the name. */
  dispatcherId: string;
  /** The dispatcher's page (the user's uuid, BAC-429); `null` when none. */
  dispatcherUuid: string | null;
  name: string;
  /** Plain backend string (e.g. "active"); null when not reported. */
  employmentStatus: string | null;
  loads: number;
  drivers: number;
  grossTotal: number;
  driverPay: number;
  miles: number;
  /** Dollars per mile; null = not reported (BAC-331: null ≠ 0). */
  rpm: number | null;
  net: number;
  /** Percent, 0–100; null = not reported (BAC-331: null ≠ 0). */
  netPct: number | null;
  /** Percent, 0–100; null = utilization not measured for this dispatcher (BAC-331: null ≠ 0). */
  utilizationPct: number | null;
  avgGrossPerDriverWeek: number;
}

/** Why driver-days went uncovered in the period. */
export interface UtilizationGapReason {
  reason: string;
  /** Uncovered driver-days attributed to this reason. */
  days: number;
  /** Share of all uncovered days, percent 0–100; null = not reported (BAC-331: null ≠ 0). */
  sharePct: number | null;
}

/** Load lifecycle phases of the customer revenue breakdown, in order. */
export const CUSTOMER_LOAD_PHASES = [
  "upcoming",
  "dispatched",
  "inTransit",
  "delivered",
  "canceled",
] as const;

export type CustomerLoadPhase = (typeof CUSTOMER_LOAD_PHASES)[number];

export interface CustomerRevenueStat {
  /** Stable row key — the backend keys customers by name only. */
  customerId: string;
  /** The broker's page (BAC-514); `null` for a customer no broker stands behind. */
  brokerUuid: string | null;
  name: string;
  loads: number;
  revenue: number;
  /** Booked loads split by lifecycle phase. */
  phases: Record<CustomerLoadPhase, number>;
}

/** Backend market classification of a state (`market_tier` on the row). */
export type MarketTier = "low" | "mid" | "high";

/** Which leg of the trip `USMap` is showing — its own request per side. */
export type MarketVolumeSide = "pickup" | "delivery";

export interface StateVolumeSide {
  revenue: number;
  trips: number;
  miles: number;
  /** Null when the backend sent no (or an unrecognized) tier. */
  tier: MarketTier | null;
}

export interface StateVolume {
  /** Two-letter state code, e.g. `"TX"`. */
  state: string;
  stateName: string;
  /**
   * Only the fetched side is populated — `getStateVolumes` takes one
   * `MarketVolumeSide` per call, so the other side is always the zero value,
   * not real "no volume" data. Never read the side that wasn't requested.
   */
  pickup: StateVolumeSide;
  delivery: StateVolumeSide;
}
