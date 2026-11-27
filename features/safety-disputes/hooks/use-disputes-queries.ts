"use client";

import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { createQueryKeys } from "@/shared/api/create-query-keys";
import { crashesGetCompanyCrash } from "@/shared/api/generated/crashes/crashes";
import { inspectionsGetInspection } from "@/shared/api/generated/inspections/inspections";
import {
  safetyDisputesDisputeCandidates,
  safetyDisputesDisputeOptions,
  safetyDisputesDisputeRecords,
  safetyDisputesDisputesQueryConfig,
  safetyDisputesDisputesSummary,
  safetyDisputesGetDispute,
  safetyDisputesListDisputes,
  safetyDisputesViolationCode,
} from "@/shared/api/generated/safety-disputes/safety-disputes";
import type {
  DisputeDetail,
  SafetyDisputesDisputeOptionsParams,
  SafetyDisputesListDisputesParams,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { disputesKeys } from "../api/disputes-keys";
import { useScopeKey } from "@/shared/tenancy";

export type DisputesState = "open" | "decided" | "all";

const PAGE_SIZE = 25;

/** `GET /safety/disputes/query-config` — the list's sortable, searchable and filterable fields. */
export const useDisputesQueryConfig = () =>
  useQueryConfig("safety-disputes", safetyDisputesDisputesQueryConfig);

/**
 * `GET /safety/disputes` — the board's grid, its pages as it scrolls. Without
 * a header sort the server's order stands (open first, then the newest);
 * blank `search` / `filters` stay off the request.
 */
export function useDisputesListQuery({
  state,
  sort,
  search,
  filters,
}: { state: DisputesState } & Pick<
  SafetyDisputesListDisputesParams,
  "sort" | "search" | "filters"
>) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  const params = useMemo<SafetyDisputesListDisputesParams>(
    () => ({
      state,
      limit: PAGE_SIZE,
      ...(sort ? { sort } : {}),
      ...(search ? { search } : {}),
      ...(filters ? { filters } : {}),
    }),
    [state, sort, search, filters],
  );
  return useInfiniteListQuery({
    queryKey: disputesKeys.list(scopeKey, params),
    queryFn: (page) => safetyDisputesListDisputes({ ...params, page }),
    enabled: Boolean(scopeKey) && canRead,
    placeholderData: keepPreviousData,
  });
}

export function useDisputesSummaryQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  return useQuery({
    queryKey: disputesKeys.summary(scopeKey),
    queryFn: () => safetyDisputesDisputesSummary(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** "Not disputed, and why" + suggestions, as the nightly job left them. */
export function useDisputeCandidatesQuery() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  return useQuery({
    queryKey: disputesKeys.candidates(scopeKey),
    queryFn: () => safetyDisputesDisputeCandidates(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** New dispute's record picker — loaded only while the modal is open. */
export function useDisputeRecordsQuery(enabled: boolean) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  return useQuery({
    queryKey: disputesKeys.records(scopeKey),
    queryFn: () => safetyDisputesDisputeRecords(),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
}

/** Record card + every option; `requested_code` prices "Wrong code" and adds `code_line`. */
export function useDisputeOptionsQuery(params: SafetyDisputesDisputeOptionsParams | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  return useQuery({
    queryKey: disputesKeys.options(scopeKey, params ?? {}),
    queryFn: () => safetyDisputesDisputeOptions(params ?? {}),
    enabled: Boolean(scopeKey) && canRead && params !== null,
    // Keep the options on screen while a requested code is re-priced, but
    // never across records: another record's card, options or "Open it" link
    // must not linger while the new one loads.
    placeholderData: (previous, previousQuery) => {
      const prev = previousQuery?.queryKey.at(-1) as SafetyDisputesDisputeOptionsParams | undefined;
      const sameRecord =
        prev?.violation_uuid === params?.violation_uuid && prev?.crash_uuid === params?.crash_uuid;
      return sameRecord ? previous : undefined;
    },
  });
}

/** Severity and BASIC of a code, for the "Code it should be" field. 404 = unknown code. */
export function useViolationCodeQuery(code: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  const trimmed = code.trim();
  return useQuery({
    queryKey: disputesKeys.violationCode(scopeKey, trimmed),
    queryFn: () => safetyDisputesViolationCode(encodeURIComponent(trimmed)),
    enabled: Boolean(scopeKey) && canRead && trimmed.length > 0,
    retry: false,
  });
}

export function useDisputeDetailQuery(uuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DATAQS_READ);
  return useQuery({
    queryKey: disputesKeys.detail(scopeKey, uuid),
    queryFn: () => safetyDisputesGetDispute(uuid),
    enabled: Boolean(scopeKey) && canRead && Boolean(uuid),
  });
}

/**
 * The inspection page's own key (`features/inspection`'s `inspectionsKeys`
 * is this factory), so the dispute page and the inspection page share one
 * cached read and the inspection's writes refresh it here too (and a
 * dispute's writes refresh it there).
 */
export const inspectionKeys = createQueryKeys("inspections");

/**
 * The contested record's own read — `GET /safety/inspections/{uuid}` or
 * `GET /safety/crashes/{uuid}`, under the inspection and crash pages' keys —
 * for the contested lines' second line, the record line and the rail's record
 * card. Needs `inspection:read`; without it nothing is asked and both stay
 * null.
 */
export function useDisputeRecordQuery(record: Pick<DisputeDetail["record"], "type" | "uuid">) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.INSPECTION_READ);
  const isCrash = record.type === "crash";
  const enabled = Boolean(scopeKey) && Boolean(record.uuid) && canRead;
  const inspection = useQuery({
    queryKey: inspectionKeys.detail(scopeKey, record.uuid),
    queryFn: () => inspectionsGetInspection(record.uuid),
    enabled: enabled && !isCrash,
  });
  const crash = useQuery({
    queryKey: safetyKeys.detail(scopeKey, "crashes", record.uuid),
    queryFn: () => crashesGetCompanyCrash(record.uuid),
    enabled: enabled && isCrash,
  });
  const query = isCrash ? crash : inspection;
  return {
    inspection: isCrash ? null : (inspection.data ?? null),
    crash: isCrash ? (crash.data ?? null) : null,
    canRead,
    isPending: canRead && query.isPending,
    isError: query.isError,
  };
}
