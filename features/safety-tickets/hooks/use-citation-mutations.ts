"use client";

import { useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import type {
  CitationCreate,
  CitationRead,
  CitationResult,
  CitationUpdate,
  ConvictionCall,
} from "@/shared/api/generated/models";
import {
  safetyTicketsConvictionCall,
  safetyTicketsCreateCitation,
  safetyTicketsDeleteCitation,
  safetyTicketsRecordResult,
  safetyTicketsUpdateCitation,
} from "@/shared/api/generated/safety-tickets/safety-tickets";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { citationKeys } from "../api/citation-keys";

/**
 * After a write: the fresh ticket replaces its cached page, then every other
 * ticket query of the scope (the lists, a duplicate's other ticket) refetches.
 */
function useRefreshAfterCitationWrite() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useCallback(
    (fresh?: CitationRead) => {
      if (fresh) queryClient.setQueryData(citationKeys.detail(scopeKey, fresh.uuid), fresh);
      void queryClient.invalidateQueries({ queryKey: citationKeys.lists(scopeKey) });
      if (fresh) {
        void queryClient.invalidateQueries({
          queryKey: citationKeys.all(scopeKey),
          predicate: (query) => query.queryKey[2] === "detail" && query.queryKey[3] !== fresh.uuid,
        });
      }
    },
    [queryClient, scopeKey],
  );
}

/**
 * `POST /citations`. Errors are the dialog's: the company choice lands on its
 * field, the rest is toasted there.
 */
export function useCreateCitationMutation() {
  const refresh = useRefreshAfterCitationWrite();
  return useMutation({
    mutationFn: (body: CitationCreate) => safetyTicketsCreateCitation(body),
    onSuccess: (created) => refresh(created),
  });
}

/**
 * `PATCH /citations/{uuid}` — Edit, "Decide: serious violation or not" and
 * "Not the same ticket: count it". A 409 (leaving `fight` while a court
 * track is open) toasts the backend's sentence.
 */
export function useUpdateCitationMutation(uuid: string, successMessage = "Ticket saved") {
  const refresh = useRefreshAfterCitationWrite();
  return useMutation({
    mutationFn: (body: CitationUpdate) => safetyTicketsUpdateCitation(uuid, body),
    onSuccess: (fresh) => {
      refresh(fresh);
      showSuccessToast(successMessage);
    },
    onError: (error) => showApiErrorToast(error, "Couldn't save the ticket."),
  });
}

/** `POST /citations/{uuid}/result`. A 409 (`paid` with an open court track) toasts the backend's sentence. */
export function useRecordCitationResultMutation(uuid: string) {
  const refresh = useRefreshAfterCitationWrite();
  return useMutation({
    mutationFn: (body: CitationResult) => safetyTicketsRecordResult(uuid, body),
    onSuccess: (fresh) => {
      refresh(fresh);
      showSuccessToast("Result recorded");
    },
    onError: (error) => showApiErrorToast(error, "Couldn't record the result."),
  });
}

/** `POST /citations/{uuid}/conviction-call`. */
export function useConvictionCallMutation(uuid: string) {
  const refresh = useRefreshAfterCitationWrite();
  return useMutation({
    mutationFn: (body: ConvictionCall) => safetyTicketsConvictionCall(uuid, body),
    onSuccess: (fresh) => {
      refresh(fresh);
      showSuccessToast("Conviction call saved");
    },
    onError: (error) => showApiErrorToast(error, "Couldn't save the conviction call."),
  });
}

/**
 * `DELETE /citations/{uuid}` — Delete, and "It's the same ticket" on a
 * possible duplicate. A 409 (a court track fights it, money was written on
 * it) toasts the backend's sentence. Only the lists refetch: the deleted
 * ticket's own query is left alone while its page is still mounted (a
 * refetch would 404 and flash the fallback) and is collected once the page
 * navigates away.
 */
export function useDeleteCitationMutation(uuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: () => safetyTicketsDeleteCitation(uuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: citationKeys.lists(scopeKey) });
    },
    onError: (error) => showApiErrorToast(error, "Couldn't delete the ticket."),
  });
}
