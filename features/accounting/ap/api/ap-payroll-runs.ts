/**
 * Thin wrappers around the orval-generated AP V2 payroll-run endpoints.
 *
 * No UI, no toasts, no state — hooks call these and own cache/feedback. Names
 * are re-shaped to a short, feature-local vocabulary (`listPayrollRuns`) so the
 * rest of the slice never imports the long generated symbols directly.
 */
import {
  accountingApV2PayrollRunsList,
  accountingApV2PayrollRunsGet,
  accountingApV2PayrollRunsCreate,
  accountingApV2PayrollRunsPatch,
  accountingApV2PayrollRunsDelete,
  accountingApV2PayrollRunsTotals,
  accountingApV2PayrollRunsTransition,
  accountingApV2PayrollRunsAddDrivers,
  accountingApV2PayrollRunsListTrips,
} from "@/shared/api/generated/accounting-—-ap-v2-payroll-runs/accounting-—-ap-v2-payroll-runs";
import { companySelection, scopeHeader } from "@/shared/tenancy";
import type {
  AccountingApV2PayrollRunsListParams,
  AccountingApV2PayrollRunsListTripsParams,
  PayrollRunAddDriversRequest,
  PayrollRunGenerateRequest,
  PayrollRunStatusChange,
  PayrollRunUpdate,
} from "@/shared/api/generated/models";

export const apPayrollRunsApi = {
  list: (params: AccountingApV2PayrollRunsListParams = {}) => accountingApV2PayrollRunsList(params),
  get: (runUuid: string) => accountingApV2PayrollRunsGet(runUuid),
  totals: (runUuid: string) => accountingApV2PayrollRunsTotals(runUuid),
  listEligibleTrips: (params: AccountingApV2PayrollRunsListTripsParams) =>
    accountingApV2PayrollRunsListTrips(params),
  /**
   * `scopeCompanyUuid` pins this one call's `X-Company-IDs` to the run's
   * company: `select_all` is accepted only when the header selection IS the
   * run's company (422 under `all` / several even with `company_uuid`). The
   * interceptor keeps an explicit header.
   */
  create: (data: PayrollRunGenerateRequest, scopeCompanyUuid?: string) =>
    accountingApV2PayrollRunsCreate(
      data,
      scopeCompanyUuid ? { headers: scopeHeader(companySelection([scopeCompanyUuid])) } : undefined,
    ),
  patch: (runUuid: string, data: PayrollRunUpdate) => accountingApV2PayrollRunsPatch(runUuid, data),
  transition: (runUuid: string, data: PayrollRunStatusChange) =>
    accountingApV2PayrollRunsTransition(runUuid, data),
  addDrivers: (runUuid: string, data: PayrollRunAddDriversRequest) =>
    accountingApV2PayrollRunsAddDrivers(runUuid, data),
  remove: (runUuid: string) => accountingApV2PayrollRunsDelete(runUuid),
};
