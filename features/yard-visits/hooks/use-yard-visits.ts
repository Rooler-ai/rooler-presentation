"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type {
  YardSettingsWriteChecklists,
  YardVisitArrive,
  YardVisitCreate,
  YardVisitUpdate,
} from "@/shared/api/generated/models";
import {
  yardVisitsArriveYardVisit,
  yardVisitsCancelYardVisit,
  yardVisitsCreateYardVisit,
  yardVisitsGetYardSettings,
  yardVisitsGetYardVisit,
  yardVisitsListYardVisits,
  yardVisitsNoShowYardVisit,
  yardVisitsPutYardSettings,
  yardVisitsUpdateYardVisit,
  yardVisitsUploadYardVisitPhoto,
} from "@/shared/api/generated/yard-visits/yard-visits";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { yardVisitKeys } from "../api/query-keys";

const PAGE_SIZE = 50;

/**
 * A check-in moves the driver's status, the truck and trailer, completes the
 * offboarding task and can close cards. Features can't import each other:
 * these are the key roots of those slices.
 */
const ARRIVE_ROOTS = [
  "hr-offboarding",
  "drivers",
  "trucks",
  "trailers",
  "live-board",
  "task-board",
  "fuel-cards",
] as const;

export function useYardVisits(params: { filters?: string; sort?: string; search?: string }) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.YARD_VISIT_READ);
  return useInfiniteListQuery({
    queryKey: yardVisitKeys.list(scopeKey, params),
    queryFn: (page) => yardVisitsListYardVisits({ ...params, page, limit: PAGE_SIZE }),
    enabled: Boolean(scopeKey) && canRead,
  });
}

export function useYardVisit(uuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.YARD_VISIT_READ);
  return useQuery({
    queryKey: yardVisitKeys.detail(scopeKey, uuid),
    queryFn: () => yardVisitsGetYardVisit(uuid),
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
  });
}

/** `GET /settings/fleet/yards` wants exactly one company, so the request is pinned to it. */
export function useYardSettings(companyUuid: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.YARD_VISIT_READ);
  return useQuery({
    queryKey: yardVisitKeys.settings(scopeKey, companyUuid),
    queryFn: () => yardVisitsGetYardSettings(companyRequestOptions(companyUuid)),
    enabled: Boolean(scopeKey) && Boolean(companyUuid) && canRead,
  });
}

function useInvalidateYardVisits() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: yardVisitKeys.root(scopeKey) });
}

export function useCreateYardVisit() {
  const invalidate = useInvalidateYardVisits();
  return useMutation({
    mutationKey: ["yard-visits", "create"],
    mutationFn: (body: YardVisitCreate) => yardVisitsCreateYardVisit(body),
    onSuccess: () => {
      showSuccessToast("Visit planned");
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't plan the visit"),
  });
}

export function useUpdateYardVisit(uuid: string) {
  const invalidate = useInvalidateYardVisits();
  return useMutation({
    mutationKey: ["yard-visits", "update", uuid],
    mutationFn: (body: YardVisitUpdate) => yardVisitsUpdateYardVisit(uuid, body),
    onSuccess: () => {
      showSuccessToast("Visit updated");
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't save the visit"),
  });
}

/** One file per call; the caller loops with `mutateAsync` and keeps the returned uuids. */
export function useUploadYardVisitPhoto(uuid: string) {
  return useMutation({
    mutationKey: ["yard-visits", "photo", uuid],
    mutationFn: (file: File) => yardVisitsUploadYardVisitPhoto(uuid, { file }),
    onError: (error) => showApiErrorToast(error, "Couldn't upload the photo"),
  });
}

/** The 409 (a truck held by another driver) and the 422 (a required item) are the server's sentences. */
export function useArriveYardVisit(uuid: string) {
  const invalidate = useInvalidateYardVisits();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["yard-visits", "arrive", uuid],
    mutationFn: (body: YardVisitArrive) => yardVisitsArriveYardVisit(uuid, body),
    onSuccess: () => {
      for (const root of ARRIVE_ROOTS) {
        void queryClient.invalidateQueries({ queryKey: [root, scopeKey] });
      }
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't check the driver in"),
  });
}

export function useCloseYardVisit(uuid: string, kind: "no_show" | "cancel") {
  const invalidate = useInvalidateYardVisits();
  return useMutation({
    mutationKey: ["yard-visits", kind, uuid],
    mutationFn: (note: string | null) =>
      kind === "no_show"
        ? yardVisitsNoShowYardVisit(uuid, { note })
        : yardVisitsCancelYardVisit(uuid, { note }),
    onSuccess: () => {
      showSuccessToast(kind === "no_show" ? "Marked as a no-show" : "Visit canceled");
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't update the visit"),
  });
}

export function useSaveYardChecklists() {
  const invalidate = useInvalidateYardVisits();
  return useMutation({
    mutationKey: ["yard-visits", "settings"],
    mutationFn: (checklists: YardSettingsWriteChecklists) =>
      yardVisitsPutYardSettings({ checklists }),
    onSuccess: () => {
      showSuccessToast("Checklists saved");
      return invalidate();
    },
    onError: (error) => showApiErrorToast(error, "Couldn't save the checklists"),
  });
}
