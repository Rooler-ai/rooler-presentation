"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { employeePayKeys } from "@/entities/employee";
import {
  accountingEmployeePayRunsAddEmployeePayRunEmployees,
  accountingEmployeePayRunsChangeEmployeePayRunStatus,
  accountingEmployeePayRunsCreateEmployeePayRun,
  accountingEmployeePayRunsDeleteEmployeePayRun,
  accountingEmployeePayRunsGetEmployeePayRun,
  accountingEmployeePayRunsGetEmployeePayRunTotals,
  accountingEmployeePayRunsListEmployeePayRunCandidates,
  accountingEmployeePayRunsListEmployeePayRuns,
  accountingEmployeePayRunsUpdateEmployeePayRun,
} from "@/shared/api/generated/accounting-employee-pay-runs/accounting-employee-pay-runs";
import {
  accountingEmployeePayStatementsGetEmployeePayStatement,
  accountingEmployeePayStatementsListEmployeePayStatements,
  accountingEmployeePayStatementsRemoveEmployeePayStatement,
} from "@/shared/api/generated/accounting-employee-pay-statements/accounting-employee-pay-statements";
import type {
  AccountingEmployeePayRunsListEmployeePayRunCandidatesParams,
  AccountingEmployeePayRunsListEmployeePayRunsParams,
  AccountingEmployeePayStatementsListEmployeePayStatementsParams,
  EmployeePayLine,
  EmployeePayRunCreate,
  EmployeePayRunRead,
} from "@/shared/api/generated/models";
import { MAX_PAGE_LIMIT } from "@/shared/api/pagination";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { isRefusedWriteError } from "@/shared/lib/errors";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";

import { employeeBalanceKeys } from "../../employee-balances/api/query-keys";
import type { EmployeePayRunStatus } from "../model/pay-run-status";

const PAGE_SIZE = 50;

/** The next page while the loaded rows are fewer than the server's total. */
const nextPage = (lastPage: { meta: { page: number; limit: number; total: number } }) =>
  lastPage.meta.page * lastPage.meta.limit < lastPage.meta.total
    ? lastPage.meta.page + 1
    : undefined;

export type EmployeePayRunsParams = Omit<
  AccountingEmployeePayRunsListEmployeePayRunsParams,
  "page" | "limit"
>;

/** Pay runs, the newest month first. */
export const useInfiniteEmployeePayRunsQuery = (params: EmployeePayRunsParams) => {
  const scopeKey = useScopeKey();
  const query = useInfiniteQuery({
    queryKey: employeePayKeys.runs(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      accountingEmployeePayRunsListEmployeePayRuns({
        ...params,
        limit: PAGE_SIZE,
        page: pageParam as number,
      }),
    getNextPageParam: nextPage,
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });
  const rows: EmployeePayRunRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );
  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

/**
 * The pending runs of one company for one month — what a month that is on no
 * run can still be put on, beside a new run (a month may have several runs:
 * the people added late get their own). The company comes from the scope
 * header, as for the picker.
 */
export const usePendingEmployeePayRunsQuery = (
  ref: { companyUuid: string; /** `YYYY-MM`. */ month: string },
  options: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  const filters = JSON.stringify({
    status: { $eq: "pending" },
    period_start: { $eq: `${ref.month}-01` },
  });
  return useQuery({
    queryKey: employeePayKeys.runs(scopeKey, { filters, companyUuid: ref.companyUuid }),
    queryFn: async () => {
      const page = await accountingEmployeePayRunsListEmployeePayRuns(
        { filters, limit: 10, page: 1 },
        companyRequestOptions(ref.companyUuid),
      );
      return page.items ?? [];
    },
    enabled: Boolean(scopeKey) && (options.enabled ?? true),
  });
};

export const useEmployeePayRunQuery = (runUuid: string) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.run(scopeKey, runUuid),
    queryFn: () => accountingEmployeePayRunsGetEmployeePayRun(runUuid),
    enabled: Boolean(scopeKey) && Boolean(runUuid),
  });
};

/** The run's counts and breakdown — the summary strip above its statements. */
export const useEmployeePayRunTotalsQuery = (runUuid: string) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.runTotals(scopeKey, runUuid),
    queryFn: () => accountingEmployeePayRunsGetEmployeePayRunTotals(runUuid),
    enabled: Boolean(scopeKey) && Boolean(runUuid),
  });
};

export type EmployeePayRunCandidatesParams = Omit<
  AccountingEmployeePayRunsListEmployeePayRunCandidatesParams,
  "page" | "limit"
>;

/**
 * The picker of a run: the month's lines, only the people on no run of
 * that month yet. A run is one company's, so `companyUuid` narrows the request
 * to it whatever the page's selection is. Read in the API's largest pages: a
 * company's office staff then nearly always arrives in one, so "select all"
 * and a person ticked from their month line are in the list from the start.
 */
export const useInfiniteEmployeePayRunCandidatesQuery = (
  params: EmployeePayRunCandidatesParams,
  options: { companyUuid: string | null; enabled?: boolean },
) => {
  const scopeKey = useScopeKey();
  const { companyUuid, enabled = true } = options;
  const query = useInfiniteQuery({
    queryKey: employeePayKeys.runCandidates(scopeKey, { ...params, companyUuid }),
    queryFn: ({ pageParam = 1 }) =>
      accountingEmployeePayRunsListEmployeePayRunCandidates(
        { ...params, available_only: true, limit: MAX_PAGE_LIMIT, page: pageParam as number },
        companyRequestOptions(companyUuid),
      ),
    getNextPageParam: nextPage,
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && enabled,
  });
  const rows: EmployeePayLine[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );
  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

export type EmployeePayStatementsParams = Omit<
  AccountingEmployeePayStatementsListEmployeePayStatementsParams,
  "page" | "limit"
>;

/** The months that are on a run — one run's (`run_uuid`) or every run's. */
export const useInfiniteEmployeePayStatementsQuery = (params: EmployeePayStatementsParams) => {
  const scopeKey = useScopeKey();
  const query = useInfiniteQuery({
    queryKey: employeePayKeys.runStatements(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      accountingEmployeePayStatementsListEmployeePayStatements({
        ...params,
        limit: PAGE_SIZE,
        page: pageParam as number,
      }),
    getNextPageParam: nextPage,
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });
  const rows: EmployeePayLine[] = useFlattenInfinitePages(
    query.data?.pages,
    (page) => page.items ?? [],
  );
  return { ...query, rows, total: query.data?.pages[0]?.meta.total ?? 0 };
};

/** One statement by its own uuid — the same line the month routes answer. */
export const useEmployeePayStatementQuery = (statementUuid: string) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeePayKeys.statement(scopeKey, statementUuid),
    queryFn: () => accountingEmployeePayStatementsGetEmployeePayStatement(statementUuid),
    enabled: Boolean(scopeKey) && Boolean(statementUuid),
  });
};

/**
 * A write on a run changes who is on it, the statements, their
 * numbers and the totals — everything under the employee-pay root is re-read.
 * So are the balances: joining a run raises a loan's installment, and moving a
 * run back to pending recalls its statements, which puts installments back.
 *
 * A refused write (403 / 404 / 409 — the run was reviewed meanwhile, a picked
 * person joined another run, a statement on it was settled) re-reads the same,
 * so the button or the candidate that was just refused goes away.
 */
const useRunWrite = <TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeeBalanceKeys.root() });
      return queryClient.invalidateQueries({ queryKey: employeePayKeys.all(scopeKey) });
    },
    onError: (error) => {
      if (!isRefusedWriteError(error)) return;
      void queryClient.invalidateQueries({ queryKey: employeePayKeys.all(scopeKey) });
    },
  });
};

/** A run for one month in one company; without `user_uuids` — everyone free that month. */
export const useCreateEmployeePayRunMutation = () =>
  useRunWrite((data: EmployeePayRunCreate) => accountingEmployeePayRunsCreateEmployeePayRun(data));

export const useAddEmployeesToPayRunMutation = () =>
  useRunWrite(({ runUuid, userUuids }: { runUuid: string; userUuids: string[] }) =>
    accountingEmployeePayRunsAddEmployeePayRunEmployees(runUuid, { user_uuids: userUuids }),
  );

/** One step along pending → reviewed → paid, either way. */
export const useChangeEmployeePayRunStatusMutation = () =>
  useRunWrite(({ runUuid, status }: { runUuid: string; status: EmployeePayRunStatus }) =>
    accountingEmployeePayRunsChangeEmployeePayRunStatus(runUuid, { status }),
  );

export const useUpdateEmployeePayRunMutation = () =>
  useRunWrite(({ runUuid, notes }: { runUuid: string; notes: string | null }) =>
    accountingEmployeePayRunsUpdateEmployeePayRun(runUuid, { notes }),
  );

/** A pending run with nothing settled. */
export const useDeleteEmployeePayRunMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (runUuid: string) => accountingEmployeePayRunsDeleteEmployeePayRun(runUuid),
    onSuccess: (_result, runUuid) => {
      // The run is gone, and its page is still mounted until the caller
      // navigates away: removing or invalidating the run's own reads here makes
      // that page ask for them once more and get two 404s (seen on dev). So
      // everything else is refreshed and the dead entries are left to be
      // collected unobserved.
      const gone = new Set([
        JSON.stringify(employeePayKeys.run(scopeKey, runUuid)),
        JSON.stringify(employeePayKeys.runTotals(scopeKey, runUuid)),
      ]);
      // Its statements' loan installments are pending no more.
      void queryClient.invalidateQueries({ queryKey: employeeBalanceKeys.root() });
      return queryClient.invalidateQueries({
        queryKey: employeePayKeys.all(scopeKey),
        predicate: (query) => !gone.has(JSON.stringify(query.queryKey)),
      });
    },
    onError: (error) => {
      // `has_settled` / `run_not_pending`: the run moved on — show it as it is now.
      if (!isRefusedWriteError(error)) return;
      void queryClient.invalidateQueries({ queryKey: employeePayKeys.all(scopeKey) });
    },
  });
};

/**
 * Takes a statement off its pending run; the month keeps its figures and
 * number. The statement's own read is dropped first: off a run it is no
 * statement any more, and the page that showed it is about to leave.
 */
export const useRemoveEmployeePayStatementMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (statementUuid: string) =>
      accountingEmployeePayStatementsRemoveEmployeePayStatement(statementUuid),
    onSuccess: (_result, statementUuid) => {
      queryClient.removeQueries({ queryKey: employeePayKeys.statement(scopeKey, statementUuid) });
      void queryClient.invalidateQueries({ queryKey: employeeBalanceKeys.root() });
      return queryClient.invalidateQueries({ queryKey: employeePayKeys.all(scopeKey) });
    },
    onError: (error) => {
      if (!isRefusedWriteError(error)) return;
      void queryClient.invalidateQueries({ queryKey: employeePayKeys.all(scopeKey) });
    },
  });
};
