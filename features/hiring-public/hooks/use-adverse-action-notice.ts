"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { PublicNoticePage } from "@/shared/api/generated/models";
import { httpStatusOf, saveObjectUrl } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { adverseActionApi, adverseActionKeys } from "../api/adverse-action";
import { noticePdfFilename, type DisputeValues } from "../model/adverse-action";

/**
 * The notice behind the link. Unauthenticated; 404 is an unknown link, 410 an
 * expired or replaced one. Every GET records an open, so it never refetches on
 * its own — only after a dispute the backend refused.
 */
export function useAdverseActionNoticeQuery(token: string) {
  return useQuery({
    queryKey: adverseActionKeys.notice(token),
    queryFn: () => adverseActionApi.open(token),
    enabled: Boolean(token),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * 409 = a dispute is not allowed any more (final notice, already disputed,
 * outside the waiting period): the form shows the backend's sentence.
 */
export const isDisputeRefused = (error: unknown) => httpStatusOf(error) === 409;

/**
 * "Dispute the report". The answer is the page with the clock paused, written
 * straight into the cache. 409 / 404 / 410: the notice moved — reread it (an
 * expired link lands on the link error card).
 */
export function useDisputeNoticeMutation(token: string) {
  const queryClient = useQueryClient();
  const key = adverseActionKeys.notice(token);

  return useMutation({
    mutationKey: ["hiring-public", "adverse-action", "dispute"],
    mutationFn: (values: DisputeValues) => adverseActionApi.dispute(token, values),
    onSuccess: (page) => queryClient.setQueryData<PublicNoticePage>(key, page),
    onError: (error) => {
      const status = httpStatusOf(error);
      if (status === 409 || status === 404 || status === 410) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
      if (!isDisputeRefused(error)) showApiErrorToast(error, "Could not send your dispute.");
    },
  });
}

/** Fetch the notice package as a blob and save it under a name of our own. */
export function useDownloadNoticePdfMutation(token: string) {
  return useMutation({
    mutationKey: ["hiring-public", "adverse-action", "pdf"],
    mutationFn: async (page: Pick<PublicNoticePage, "kind">) => {
      const blob = await adverseActionApi.noticePdf(token);
      const url = URL.createObjectURL(blob);
      try {
        saveObjectUrl(url, noticePdfFilename(page));
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    onError: (error) => showApiErrorToast(error, "Could not download the notice."),
  });
}
