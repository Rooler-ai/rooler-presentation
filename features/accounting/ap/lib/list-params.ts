/**
 * Domain params → the list endpoints' querykit params, for payroll runs and
 * driver payroll lines. Pure (no React, no client), so the list hooks and the
 * tables' export `query` build from one translation and cannot drift.
 */
import type {
  AccountingApV2DriverPayrollLinesListParams,
  AccountingApV2PayrollRunsListParams,
  ExportQuery,
  PayrollRunStatus,
} from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

/** Domain-shaped params used by call sites — `status` is translated into the
 * generic `filters` envelope before hitting the generated client. `filters`
 * stays available as a pass-through so the QueryFilterPanel can contribute
 * additional rules (panel wins on key conflict). */
export type PayrollRunsQueryParams = Omit<AccountingApV2PayrollRunsListParams, "filters"> & {
  status?: PayrollRunStatus | null;
  filters?: string | null;
};

const buildPayrollRunFilters = (params: PayrollRunsQueryParams): string | undefined => {
  const filters: Record<string, { $eq: string }> = {};
  if (params.status) filters.status = { $eq: params.status };
  return Object.keys(filters).length ? JSON.stringify(filters) : undefined;
};

export const toPayrollRunsListParams = (
  params: PayrollRunsQueryParams,
): AccountingApV2PayrollRunsListParams => {
  const { status: _status, filters: externalFilters, ...rest } = params;
  void _status;
  const internal = buildPayrollRunFilters(params);
  const filters = mergeFiltersJson(internal, externalFilters);
  return filters ? { ...rest, filters } : rest;
};

/**
 * The list request's own filters / search / sort as an export `query`, so the
 * exported file holds exactly the runs the table shows (status included).
 */
export const payrollRunsExportQuery = (params: PayrollRunsQueryParams): ExportQuery => {
  const { filters, search, sort } = toPayrollRunsListParams(params);
  return { filters: filters ?? null, search: search ?? null, sort: sort ?? null };
};

/** Domain-shaped params used by call sites — `payroll_run_uuid`, `driver_uuid`,
 * and `status` are translated into the generic `filters` envelope before
 * hitting the generated client. The backend exposes the FK refs as dotted
 * field names (`payroll_run.uuid`, `driver.uuid`) via its query-config, so the
 * envelope uses those keys. `filters` is also accepted as a pass-through so
 * the QueryFilterPanel can add rules (panel wins on key conflict). */
export type DriverPayrollLinesQueryParams = Omit<
  AccountingApV2DriverPayrollLinesListParams,
  "filters"
> & {
  payroll_run_uuid?: string | null;
  driver_uuid?: string | null;
  status?: string | null;
  filters?: string | null;
};

const buildDriverPayrollLineFilters = (
  params: DriverPayrollLinesQueryParams,
): string | undefined => {
  const filters: Record<string, { $eq: string }> = {};
  if (params.payroll_run_uuid) filters["payroll_run.uuid"] = { $eq: params.payroll_run_uuid };
  if (params.driver_uuid) filters["driver.uuid"] = { $eq: params.driver_uuid };
  if (params.status) filters.status = { $eq: params.status };
  return Object.keys(filters).length ? JSON.stringify(filters) : undefined;
};

export const toDriverPayrollLinesListParams = (
  params: DriverPayrollLinesQueryParams,
): AccountingApV2DriverPayrollLinesListParams => {
  const {
    payroll_run_uuid: _r,
    driver_uuid: _d,
    status: _s,
    filters: externalFilters,
    ...rest
  } = params;
  void _r;
  void _d;
  void _s;
  const internal = buildDriverPayrollLineFilters(params);
  const filters = mergeFiltersJson(internal, externalFilters);
  return filters ? { ...rest, filters } : rest;
};

/**
 * The list request's own filters / search / sort as an export `query`, so the
 * exported file holds exactly the statements the table shows — scoped to the
 * run or driver the same way (`payroll_run.uuid` / `driver.uuid`).
 */
export const driverPayrollLinesExportQuery = (
  params: DriverPayrollLinesQueryParams,
): ExportQuery => {
  const { filters, search, sort } = toDriverPayrollLinesListParams(params);
  return { filters: filters ?? null, search: search ?? null, sort: sort ?? null };
};
