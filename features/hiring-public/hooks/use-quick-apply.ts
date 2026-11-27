"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import type { PublicApplyCreate } from "@/shared/api/generated/models";

import { hiringPublicApi } from "../api/requests";
import { hiringPublicKeys } from "../api/query-keys";

/**
 * Quick apply's landing (`GET /public/hiring/apply/{company_uuid}`): carrier
 * branding, the consent wording/version to show, and the position list.
 * Records an open on the backend each time, so it does not retry on 4xx (a
 * bad/retired company uuid is terminal) and is not refetched on focus.
 */
export function useQuickApplyPageQuery(
  companyUuid: string,
  params?: { src?: string | null; ref?: string | null },
) {
  return useQuery({
    queryKey: hiringPublicKeys.quickApply(companyUuid, params?.src, params?.ref),
    queryFn: () =>
      hiringPublicApi.quickApply.getPage(companyUuid, {
        src: params?.src ?? undefined,
        ref: params?.ref ?? undefined,
      }),
    enabled: Boolean(companyUuid),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * The company's privacy notice (`GET /public/hiring/apply/{company_uuid}/privacy-notice`),
 * linked from the Quick apply form. A 404 (unknown company, no notice) is terminal, so
 * it does not retry; the text changes only with a new published version.
 */
export function useQuickApplyPrivacyNoticeQuery(companyUuid: string) {
  return useQuery({
    queryKey: hiringPublicKeys.privacyNotice(companyUuid),
    queryFn: () => hiringPublicApi.quickApply.getPrivacyNotice(companyUuid),
    enabled: Boolean(companyUuid),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 30 * 60 * 1000,
  });
}

/** `POST /public/hiring/apply/{company_uuid}` — a New lead. No files, no link back. */
export function useStartApplicationMutation(
  companyUuid: string,
  params?: { src?: string | null; ref?: string | null },
) {
  return useMutation({
    mutationFn: (body: PublicApplyCreate) =>
      hiringPublicApi.quickApply.start(companyUuid, body, {
        src: params?.src ?? undefined,
        ref: params?.ref ?? undefined,
      }),
  });
}
