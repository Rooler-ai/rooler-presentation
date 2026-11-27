"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type {
  DriverDocumentRequestCreate,
  DriverDocumentRequestRead,
  PageDriverDocumentRequestRead,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { driverDocumentRequestsApi } from "../api/document-requests";
import { driversKeys } from "../api/query-keys";

/** The list the driver page shows: requests still waiting on the driver, newest first. */
const OPEN_REQUESTS_PARAMS = {
  filters: JSON.stringify({ status: { $eq: "requested" } }),
  sort: "created_at:desc",
  limit: 50,
} as const;

export function useOpenDriverDocumentRequestsQuery(driverUuid: string | null) {
  const canRead = useCan(PERMISSIONS.DRIVER_READ);
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: driversKeys.documentRequests(scopeKey, driverUuid ?? ""),
    queryFn: () => driverDocumentRequestsApi.list(driverUuid!, OPEN_REQUESTS_PARAMS),
    enabled: canRead && Boolean(scopeKey) && Boolean(driverUuid),
  });
}

export interface CreateDriverDocumentRequestResult {
  request: DriverDocumentRequestRead;
  /** The backend found this request already open (and reminded the driver) instead of creating one. */
  alreadyOpen: boolean;
}

export function useCreateDriverDocumentRequestMutation(driverUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const key = driversKeys.documentRequests(scopeKey, driverUuid);
  return useMutation({
    mutationFn: async (
      data: DriverDocumentRequestCreate,
    ): Promise<CreateDriverDocumentRequestResult> => {
      // The response is the same for a new and an already-open request (200 vs 201 is
      // not visible here), so "already open" = the returned uuid was in the list before.
      const before = queryClient.getQueryData<PageDriverDocumentRequestRead>(key);
      const request = await driverDocumentRequestsApi.create(driverUuid, data);
      const alreadyOpen = before?.items?.some((item) => item.uuid === request.uuid) ?? false;
      return { request, alreadyOpen };
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: key }),
  });
}

export function useCancelDriverDocumentRequestMutation(driverUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (requestUuid: string) => driverDocumentRequestsApi.cancel(requestUuid),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: driversKeys.documentRequests(scopeKey, driverUuid),
      }),
  });
}
