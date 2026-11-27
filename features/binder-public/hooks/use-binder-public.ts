"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import { binderPublicApi } from "../api/requests";
import { binderPublicKeys } from "../api/query-keys";

/**
 * The sticker scan: carrier, truck, trailer and a fresh `view_token`. Every
 * scan is logged on the truck's scan log and rate limited (10 per code per
 * minute), so it runs once per page open — never on focus, reconnect or
 * remount; only "Open the documents again" / "Try again" refetch it.
 */
export function useBinderScanQuery(code: string) {
  return useQuery({
    queryKey: binderPublicKeys.scan(code),
    queryFn: () => binderPublicApi.scan(code),
    enabled: Boolean(code),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    // No automatic retry (shared/api/retry.ts): each attempt is another logged,
    // rate-limited scan. The officer retries by hand.
    retry: false,
  });
}

/** The documents of the view the scan opened. 410 once the 2-hour view has closed. */
export function useBinderViewQuery(viewToken: string | undefined) {
  return useQuery({
    queryKey: binderPublicKeys.view(viewToken ?? ""),
    queryFn: () => binderPublicApi.view(viewToken ?? ""),
    enabled: Boolean(viewToken),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
  });
}

/**
 * A 5-minute signed URL for one document. The caller opens the tab and
 * decides what the officer sees on failure (closed view vs a toast).
 */
export function useOpenBinderDocumentMutation(viewToken: string | undefined) {
  return useMutation({
    mutationKey: [...binderPublicKeys.all, "document"],
    mutationFn: (documentType: string) => binderPublicApi.document(viewToken ?? "", documentType),
  });
}
