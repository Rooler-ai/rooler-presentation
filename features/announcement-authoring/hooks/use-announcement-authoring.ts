"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  announcementsGetAnnouncementTemplates,
  announcementsManageAcknowledgements,
  announcementsManageArchive,
  announcementsManageAudienceSize,
  announcementsManageCreate,
  announcementsManageLimits,
  announcementsManageList,
  announcementsManagePublish,
  announcementsManageRead,
  announcementsManageStats,
  announcementsManageUpdate,
  announcementsManageUploadImage,
  announcementsManageWithdraw,
} from "@/shared/api/generated/announcements/announcements";
import type {
  AnnouncementsManageAcknowledgementsStatus,
  AnnouncementsManageListStatus,
  OrganizationAnnouncementRead,
  OrganizationAnnouncementUpdate,
  OrganizationAnnouncementWrite,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { useOrg } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui";

import { announcementAuthoringKeys } from "../api/query-keys";
import type { WebAudience } from "../model/audience";

/**
 * Every `/announcements/manage/*` call and the template catalog, keyed by the
 * organization (see `api/query-keys.ts`). Route-level `announcement:read`
 * gates the page; the buttons that write hide without `announcement:manage`.
 * Create / update leave the failure to the form (a 422 lands on its field);
 * publish / withdraw / archive toast here.
 */

type QueryOptions = { enabled?: boolean };

/** One page of the manage list — the backend's default; at most 5 are published at once. */
export const ANNOUNCEMENT_LIST_LIMIT = 100;
export const ACKNOWLEDGEMENT_PAGE_LIMIT = 100;

export function useAnnouncementTemplatesQuery({ enabled = true }: QueryOptions = {}) {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: announcementAuthoringKeys.templates(orgUuid),
    queryFn: () => announcementsGetAnnouncementTemplates(),
    enabled: Boolean(orgUuid) && enabled,
    staleTime: 10 * 60 * 1000,
  });
}

export function useAnnouncementLimitsQuery({ enabled = true }: QueryOptions = {}) {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: announcementAuthoringKeys.limits(orgUuid),
    queryFn: () => announcementsManageLimits(),
    enabled: Boolean(orgUuid) && enabled,
    staleTime: 10 * 60 * 1000,
  });
}

/** `GET /announcements/manage?status=` — newest created first (one page of 100). */
export function useManagedAnnouncementsQuery(
  status: AnnouncementsManageListStatus | null = null,
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const params = { ...(status ? { status } : {}), limit: ANNOUNCEMENT_LIST_LIMIT };
  return useQuery({
    queryKey: announcementAuthoringKeys.list(orgUuid, params),
    queryFn: () => announcementsManageList(params),
    enabled: Boolean(orgUuid) && enabled,
    placeholderData: keepPreviousData,
  });
}

/**
 * How many are published now — the "N of max" line. Its own `status=published`
 * read (`total`), so the list's status filter never changes the count.
 */
export function usePublishedAnnouncementCountQuery({ enabled = true }: QueryOptions = {}) {
  const orgUuid = useOrg().uuid;
  const params = { status: "published" as const, limit: 1 };
  return useQuery({
    queryKey: announcementAuthoringKeys.list(orgUuid, params),
    queryFn: () => announcementsManageList(params),
    enabled: Boolean(orgUuid) && enabled,
    select: (data) => data.total,
  });
}

export function useManagedAnnouncementQuery(
  announcementUuid: string | null | undefined,
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: announcementAuthoringKeys.detail(orgUuid, announcementUuid ?? ""),
    queryFn: () => announcementsManageRead(announcementUuid!),
    enabled: Boolean(orgUuid) && Boolean(announcementUuid) && enabled,
  });
}

export function useAnnouncementStatsQuery(
  announcementUuid: string | null | undefined,
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: announcementAuthoringKeys.stats(orgUuid, announcementUuid ?? ""),
    queryFn: () => announcementsManageStats(announcementUuid!),
    enabled: Boolean(orgUuid) && Boolean(announcementUuid) && enabled,
    staleTime: 60 * 1000,
  });
}

/** `…/acknowledgements?status=` — the audience resolved now, by name, paged by `offset`. */
export function useAnnouncementAcknowledgementsQuery(
  announcementUuid: string | null | undefined,
  status: AnnouncementsManageAcknowledgementsStatus,
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const params = { status, limit: ACKNOWLEDGEMENT_PAGE_LIMIT };
  const query = useInfiniteQuery({
    queryKey: announcementAuthoringKeys.acknowledgements(orgUuid, announcementUuid ?? "", params),
    queryFn: ({ pageParam }) =>
      announcementsManageAcknowledgements(announcementUuid!, { ...params, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
      return loaded < last.total && last.items.length > 0 ? loaded : undefined;
    },
    enabled: Boolean(orgUuid) && Boolean(announcementUuid) && enabled,
  });
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? null;
  return { ...query, rows, total };
}

/**
 * `POST /announcements/manage/audience-size` for the audience the form holds
 * (debounce it before passing it in); off while it is `null` (an empty list
 * kind). A refusal (422 naming an item) is the caller's to show.
 */
export function useAudienceSizeQuery(audience: WebAudience | null) {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: announcementAuthoringKeys.audienceSize(orgUuid, audience),
    queryFn: () => announcementsManageAudienceSize({ audience: audience! }),
    enabled: Boolean(orgUuid) && audience !== null,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    retry: false,
  });
}

/** Seed the detail and refresh every list / stats read of the organization. */
const useApplyAnnouncement = () => {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return (announcement: OrganizationAnnouncementRead) => {
    queryClient.setQueryData(
      announcementAuthoringKeys.detail(orgUuid, announcement.uuid),
      announcement,
    );
    void queryClient
      .invalidateQueries({ queryKey: announcementAuthoringKeys.lists(orgUuid) })
      .catch(logger.captureException);
    void queryClient
      .invalidateQueries({ queryKey: announcementAuthoringKeys.stats(orgUuid, announcement.uuid) })
      .catch(logger.captureException);
  };
};

/** `POST /announcements/manage` — a draft. The form maps a 422 onto its field. */
export function useCreateAnnouncementMutation() {
  const apply = useApplyAnnouncement();
  return useMutation({
    mutationKey: ["announcement-authoring", "create"],
    mutationFn: (body: OrganizationAnnouncementWrite) => announcementsManageCreate(body),
    onSuccess: apply,
  });
}

/** `PATCH /announcements/manage/{uuid}` — only the fields sent change. */
export function useUpdateAnnouncementMutation() {
  const apply = useApplyAnnouncement();
  return useMutation({
    mutationKey: ["announcement-authoring", "update"],
    mutationFn: ({
      announcementUuid,
      body,
    }: {
      announcementUuid: string;
      body: OrganizationAnnouncementUpdate;
    }) => announcementsManageUpdate(announcementUuid, body),
    onSuccess: apply,
  });
}

/**
 * `POST …/{uuid}/publish` — draft | withdrawn → published. 409 at the
 * organization's limit or when already published, 422 when `ends_at` is past:
 * the backend's sentence is the toast.
 */
export function usePublishAnnouncementMutation() {
  const apply = useApplyAnnouncement();
  return useMutation({
    mutationKey: ["announcement-authoring", "publish"],
    mutationFn: (announcementUuid: string) => announcementsManagePublish(announcementUuid),
    onError: (error) => showApiErrorToast(error, "Couldn't publish the announcement."),
    onSuccess: apply,
  });
}

/** `POST …/{uuid}/withdraw` — published → withdrawn. */
export function useWithdrawAnnouncementMutation() {
  const apply = useApplyAnnouncement();
  return useMutation({
    mutationKey: ["announcement-authoring", "withdraw"],
    mutationFn: (announcementUuid: string) => announcementsManageWithdraw(announcementUuid),
    onError: (error) => showApiErrorToast(error, "Couldn't withdraw the announcement."),
    onSuccess: apply,
  });
}

/** `DELETE /announcements/manage/{uuid}` — archive a draft or a withdrawn one. */
export function useArchiveAnnouncementMutation() {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["announcement-authoring", "archive"],
    mutationFn: (announcementUuid: string) => announcementsManageArchive(announcementUuid),
    onError: (error) => showApiErrorToast(error, "Couldn't archive the announcement."),
    onSuccess: (_data, announcementUuid) => {
      queryClient.removeQueries({
        queryKey: announcementAuthoringKeys.detail(orgUuid, announcementUuid),
      });
      void queryClient
        .invalidateQueries({ queryKey: announcementAuthoringKeys.lists(orgUuid) })
        .catch(logger.captureException);
    },
  });
}

/** `POST /announcements/manage/images` → `{ url }` for `template.image_url`. The field shows a 413 / 422. */
export function useUploadAnnouncementImageMutation() {
  return useMutation({
    mutationKey: ["announcement-authoring", "upload-image"],
    mutationFn: (file: File) => announcementsManageUploadImage({ file }),
  });
}
