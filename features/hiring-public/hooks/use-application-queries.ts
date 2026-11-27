"use client";

import { useQuery } from "@tanstack/react-query";

import { hiringPublicApi } from "../api/requests";
import { hiringPublicKeys } from "../api/query-keys";

/*
 * The driver application behind a link token. Unauthenticated; 404 is an unknown
 * link, 410 an expired or replaced one.
 */

/**
 * The start page. Every load is recorded as an open, and the page's own writes
 * patch this cache — it is never refetched on its own.
 */
export function useApplicationStartQuery(token: string) {
  return useQuery({
    queryKey: hiringPublicKeys.applicationStart(token),
    queryFn: () => hiringPublicApi.applications.open(token),
    enabled: Boolean(token),
    staleTime: Infinity,
  });
}

/** The 16-page definition — fixed for the life of the page. */
export function useApplicationFormQuery(token: string, enabled: boolean) {
  return useQuery({
    queryKey: hiringPublicKeys.applicationForm(token),
    queryFn: () => hiringPublicApi.applications.form(token),
    enabled: Boolean(token) && enabled,
    staleTime: Infinity,
  });
}

/**
 * The saved draft — read once to seed the form, which owns the answers from then
 * on (each autosave answers for its own page). Exists only after the share box.
 */
export function useApplicationDraftQuery(token: string, enabled: boolean) {
  return useQuery({
    queryKey: hiringPublicKeys.applicationDraft(token),
    queryFn: () => hiringPublicApi.applications.draft(token),
    enabled: Boolean(token) && enabled,
    staleTime: Infinity,
  });
}

/**
 * "Review and sign". `afterSaves` resolves once every autosave still out has
 * landed, so the review never reads a draft a page behind.
 */
export function useApplicationReviewQuery(token: string, afterSaves: () => Promise<unknown>) {
  return useQuery({
    queryKey: hiringPublicKeys.applicationReview(token),
    queryFn: async () => {
      await afterSaves();
      return hiringPublicApi.applications.review(token);
    },
    enabled: Boolean(token),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
}
