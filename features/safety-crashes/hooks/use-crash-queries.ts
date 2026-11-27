"use client";

import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  crashesAccidentRegister,
  crashesCrashesQueryConfig,
  crashesCrashSummary,
  crashesCrashTestRequirement,
  crashesGetCompanyCrash,
  crashesGetCrashActivity,
  crashesListCompanyCrashes,
} from "@/shared/api/generated/crashes/crashes";
import { taskBoardListTasks } from "@/shared/api/generated/task-board/task-board";
import { claimsGetCrashFile } from "@/shared/api/generated/claims/claims";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { inspectionsGetInspectionMatch } from "@/shared/api/generated/inspections/inspections";
import type {
  CrashesListCompanyCrashesParams,
  TestRequirementRequest,
} from "@/shared/api/generated/models";
import {
  safetyDisputesDisputeCandidates,
  safetyDisputesListDisputes,
} from "@/shared/api/generated/safety-disputes/safety-disputes";
import { useDebouncedValue } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { crashKeys } from "../api/query-keys";
import { useCrashPermissions } from "./use-crash-permissions";
import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

/** Rows per page of "All crashes". */
export const CRASHES_PAGE_SIZE = 25;

/** `GET /safety/crashes/summary` — the five cards (`crash:read`, handoff 43). */
export function useCrashSummaryQuery() {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  return useQuery({
    queryKey: crashKeys.summary(scopeKey),
    queryFn: () => crashesCrashSummary(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** `GET /safety/crashes/query-config` — the list's sortable, searchable and filterable fields. */
export const useCrashesQueryConfig = () => useQueryConfig("crashes", crashesCrashesQueryConfig);

/**
 * `GET /safety/crashes` (`crash:read`) — "All crashes" (every crash; one older
 * than 3 years is kept as history, handoff 42), the grid's pages as it
 * scrolls; newest first unless a header sorts it (the server's default). Blank
 * `search` / `filters` stay off the request.
 */
export function useCrashesListQuery({
  sort,
  search,
  filters,
}: Pick<CrashesListCompanyCrashesParams, "sort" | "search" | "filters"> = {}) {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  const params = useMemo<CrashesListCompanyCrashesParams>(
    () => ({
      limit: CRASHES_PAGE_SIZE,
      sort: sort ?? "occurred_on:desc",
      ...(search ? { search } : {}),
      ...(filters ? { filters } : {}),
    }),
    [sort, search, filters],
  );
  return useInfiniteListQuery({
    queryKey: crashKeys.list(scopeKey, params),
    queryFn: (page) => crashesListCompanyCrashes({ ...params, page }),
    enabled: Boolean(scopeKey) && canRead,
    placeholderData: keepPreviousData,
  });
}

/** `GET /safety/accident-register?format=json` — the 390.15(b) table (`crash:read`, handoff 43). */
export function useAccidentRegisterQuery() {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  // Kept per carrier (49 CFR 390.15): never asked for under several companies.
  const oneCompany = useSingleCompanyId() !== null;
  return useQuery({
    queryKey: crashKeys.register(scopeKey),
    queryFn: () => crashesAccidentRegister({ format: "json" }),
    enabled: Boolean(scopeKey) && canRead && oneCompany,
  });
}

/**
 * "Crashes that look not preventable": the nightly dispute candidates for
 * crashes, still `suggested` (a dismissed one drops off). Needs `dataqs:read`.
 */
export function useCrashCandidatesQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  return useQuery({
    queryKey: crashKeys.candidates(scopeKey),
    queryFn: () =>
      safetyDisputesDisputeCandidates({ subject_type: "crash", decision: "suggested" }),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** The crash file (`GET /crashes/{uuid}/file`) — for Crash info's file owner. */
export function useCrashFileQuery(crashUuid: string) {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  return useQuery({
    queryKey: crashKeys.file(scopeKey, crashUuid),
    queryFn: () => claimsGetCrashFile(crashUuid),
    enabled: Boolean(scopeKey) && Boolean(crashUuid) && canRead,
  });
}

/**
 * The crash's dispute — its newest, open or decided (`GET /safety/disputes`
 * filtered on `crash.uuid`; `dataqs:read`). `null` when it has none.
 */
export function useCrashDisputeQuery(crashUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  return useQuery({
    queryKey: crashKeys.dispute(scopeKey, crashUuid),
    queryFn: () =>
      safetyDisputesListDisputes({
        state: "all",
        filters: JSON.stringify({ "crash.uuid": { $eq: crashUuid } }),
        limit: 1,
      }),
    select: (page) => page.items?.[0] ?? null,
    enabled: Boolean(scopeKey) && Boolean(crashUuid) && canRead,
  });
}

/** `GET /safety/crashes/{uuid}` — a row's expansion and the crash page. */
export function useCrashDetailQuery(crashUuid: string, enabled = true) {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  return useQuery({
    queryKey: crashKeys.detail(scopeKey, crashUuid),
    queryFn: () => crashesGetCompanyCrash(crashUuid),
    enabled: Boolean(scopeKey) && Boolean(crashUuid) && canRead && enabled,
  });
}

/**
 * The live 382.303 answer box: `POST /crashes/test-requirement` (stateless),
 * re-asked 300 ms after the last field change. The previous answer stays on
 * screen while the next one loads.
 */
export function useCrashTestRequirementQuery(body: TestRequirementRequest, enabled: boolean) {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  // Debounce the serialised body: a fresh object each render would reset the timer.
  const debouncedKey = useDebouncedValue(JSON.stringify(body), 300);
  const debouncedBody = useMemo(
    () => JSON.parse(debouncedKey) as TestRequirementRequest,
    [debouncedKey],
  );
  return useQuery({
    queryKey: crashKeys.testRequirement(scopeKey, debouncedBody),
    queryFn: () => crashesCrashTestRequirement(debouncedBody),
    enabled: Boolean(scopeKey) && canRead && enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/** The crash's open "Needs a person" card — the drivers the evidence points at. */
export function useCrashMatchQuery(matchUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  return useQuery({
    queryKey: crashKeys.match(scopeKey, matchUuid ?? ""),
    queryFn: () => inspectionsGetInspectionMatch(matchUuid as string),
    enabled: Boolean(scopeKey) && Boolean(matchUuid) && canRead,
  });
}

/**
 * `GET /safety/crashes/{uuid}/activity` (handoff 39) — the Activity tab:
 * newest first, each entry with its author and a readable title, plus the
 * events Rooler adds from the records (learned of it from FMCSA, added to the
 * register, pages closed, files added). The backend gates it on
 * `inspection:read` until `crash:read` replaces it, so either opens it.
 */
export function useCrashActivityQuery(crashUuid: string) {
  const scopeKey = useScopeKey();
  const { canRead } = useCrashPermissions();
  const canReadInspections = useCan(PERMISSIONS.INSPECTION_READ);
  return useQuery({
    queryKey: crashKeys.activity(scopeKey, crashUuid),
    queryFn: () => crashesGetCrashActivity(crashUuid),
    select: (list) => list.items ?? [],
    enabled: Boolean(scopeKey) && Boolean(crashUuid) && (canRead || canReadInspections),
  });
}

/** The task board's cards linked to one crash — at most this many are read. */
const CRASH_TASKS_LIMIT = 100;

/**
 * The task board's cards linked to the crash (`GET /tasks` on
 * `related_owner_*`, `task:read`) — the Tasks tab's "Rooler checks nobody
 * owns yet" leaves out a check that already has a card of its words.
 */
export function useCrashTasksQuery(crashUuid: string) {
  const scopeKey = useScopeKey();
  const canReadTasks = useCan(PERMISSIONS.TASK_READ);
  return useQuery({
    queryKey: crashKeys.tasks(scopeKey, crashUuid),
    queryFn: async () => {
      const page = await taskBoardListTasks({
        filters: JSON.stringify({
          related_owner_type: { $eq: "carrier_crashes" },
          related_owner_uuid: { $eq: crashUuid },
        }),
        limit: CRASH_TASKS_LIMIT,
      });
      return page.items ?? [];
    },
    enabled: Boolean(scopeKey) && Boolean(crashUuid) && canReadTasks,
  });
}
