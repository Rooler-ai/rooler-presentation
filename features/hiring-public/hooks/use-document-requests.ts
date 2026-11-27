"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { PublicInfoAnswer, PublicUploadResult } from "@/shared/api/generated/models";
import { httpStatusOf } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { documentRequestKeys, documentRequestsApi } from "../api/document-requests";
import {
  applySendResult,
  keepReceived,
  type DocumentRequestPage,
} from "../model/document-requests";

/**
 * What the office asked for behind a link token. 404 is an unknown link, 410 an
 * expired one. Every load records an open, and each send updates the cache from
 * its answer — so no refetch unless the backend's count disagrees.
 */
export function useDocumentRequestsQuery(token: string) {
  const queryClient = useQueryClient();
  const key = documentRequestKeys.page(token);

  return useQuery({
    queryKey: key,
    queryFn: async () =>
      keepReceived(
        await documentRequestsApi.load(token),
        queryClient.getQueryData<DocumentRequestPage>(key),
      ),
    enabled: Boolean(token),
    staleTime: Infinity,
  });
}

/** After a send: the request reads "Received", and a list the office changed meanwhile reloads. */
function useApplySend(token: string) {
  const queryClient = useQueryClient();
  const key = documentRequestKeys.page(token);

  return (result: PublicUploadResult) => {
    const current = queryClient.getQueryData<DocumentRequestPage>(key);
    if (!current) return;
    const { page, stale } = applySendResult(current, result);
    queryClient.setQueryData(key, page);
    if (stale) void queryClient.invalidateQueries({ queryKey: key });
  };
}

/**
 * A refused send. The backend's messages are written for the person (file type /
 * size, an infected file, "already on file", too many requests), so they are shown
 * as they come. A closed request (404) or an expired link (410) also reloads the
 * page: the card drops out, or the page turns into the expired-link card.
 */
function useOnSendError(token: string) {
  const queryClient = useQueryClient();

  return (error: unknown, fallback: string) => {
    showApiErrorToast(error, fallback);
    const status = httpStatusOf(error);
    if (status === 404 || status === 410) {
      void queryClient.invalidateQueries({ queryKey: documentRequestKeys.page(token) });
    }
  };
}

export function useUploadRequestedDocumentMutation(token: string, requestUuid: string) {
  const applySend = useApplySend(token);
  const onSendError = useOnSendError(token);

  return useMutation({
    mutationKey: ["hiring-public", "document-requests", "upload"],
    mutationFn: (file: File) => documentRequestsApi.upload(token, requestUuid, file),
    onSuccess: applySend,
    onError: (error) => onSendError(error, "Could not send the file. Try again."),
  });
}

export function useAnswerRequestedInfoMutation(token: string, requestUuid: string) {
  const applySend = useApplySend(token);
  const onSendError = useOnSendError(token);

  return useMutation({
    mutationKey: ["hiring-public", "document-requests", "answer"],
    mutationFn: (body: PublicInfoAnswer) => documentRequestsApi.answer(token, requestUuid, body),
    // The body may carry an SSN: drop the finished mutation (and its variables) at once.
    gcTime: 0,
    onSuccess: applySend,
    onError: (error) => onSendError(error, "Could not send your answer. Try again."),
  });
}
