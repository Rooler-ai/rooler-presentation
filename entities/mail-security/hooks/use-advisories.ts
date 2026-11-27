"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  mailSecurityMailSecurityAdvisoriesList,
  mailSecurityMailSecurityAdvisoriesQueryConfig,
  mailSecurityMailSecurityAdvisoryRead,
  mailSecurityMailSecurityManageAdvisoriesList,
  mailSecurityMailSecurityManageAdvisoryCreate,
  mailSecurityMailSecurityManageAdvisoryPublish,
  mailSecurityMailSecurityManageAdvisoryRead,
  mailSecurityMailSecurityManageAdvisoryUpdate,
  mailSecurityMailSecurityManageAdvisoryWithdraw,
} from "@/shared/api/generated/mail-security/mail-security";
import type {
  MailSecurityAdvisoryCreate,
  MailSecurityAdvisoryRead,
  MailSecurityAdvisoryUpdate,
  MailSecurityMailSecurityAdvisoriesListParams,
  MailSecurityMailSecurityManageAdvisoriesListParams,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useOrg } from "@/shared/tenancy";
import { showWarningToast } from "@/shared/ui";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { MAIL_SECURITY_QUERY_CONFIG_ENTITIES, mailSecurityKeys } from "../api/query-keys";
import { showMailSecurityError } from "../lib/action-errors";
import { MAIL_SECURITY_PAGE_LIMIT, useQuerykitInfiniteList } from "./infinite-list";

type QueryOptions = { enabled?: boolean };

export type AdvisoryListParams = Omit<MailSecurityMailSecurityAdvisoriesListParams, "page">;
export type ManageAdvisoryListParams = Omit<
  MailSecurityMailSecurityManageAdvisoriesListParams,
  "page"
>;

/**
 * `GET /mail-security/advisories` — published Rooler-wide + own-org advisories,
 * newest first (any member). Returns the infinite query plus `rows` / `total`.
 */
export function useAdvisoriesQuery(
  params: AdvisoryListParams = {},
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const queryParams = { ...params, limit: params.limit ?? MAIL_SECURITY_PAGE_LIMIT };
  return useQuerykitInfiniteList({
    queryKey: mailSecurityKeys.advisoryList(orgUuid, queryParams),
    fetchPage: (page) => mailSecurityMailSecurityAdvisoriesList({ ...queryParams, page }),
    enabled: Boolean(orgUuid) && enabled,
  });
}

/** `GET /mail-security/advisories/query-config` (the manage list takes the same filters). */
export function useAdvisoriesQueryConfig({ enabled = true }: QueryOptions = {}) {
  return useQueryConfig(
    MAIL_SECURITY_QUERY_CONFIG_ENTITIES.advisories,
    () => mailSecurityMailSecurityAdvisoriesQueryConfig(),
    { enabled },
  );
}

/** `GET /mail-security/advisories/{slug}` — own org's advisory with that slug, else Rooler's; 404 otherwise. */
export function useAdvisoryBySlugQuery(
  slug: string | null | undefined,
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: mailSecurityKeys.advisoryBySlug(orgUuid, slug ?? ""),
    queryFn: () => mailSecurityMailSecurityAdvisoryRead(slug!),
    enabled: Boolean(orgUuid) && Boolean(slug) && enabled,
  });
}

/** `GET /mail-security/advisories/manage` (`mail_security:manage`) — the org's own, every status. */
export function useManageAdvisoriesQuery(
  params: ManageAdvisoryListParams = {},
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const canManage = useCan(PERMISSIONS.MAIL_SECURITY_MANAGE);
  const queryParams = { ...params, limit: params.limit ?? MAIL_SECURITY_PAGE_LIMIT };
  return useQuerykitInfiniteList({
    queryKey: mailSecurityKeys.manageAdvisoryList(orgUuid, queryParams),
    fetchPage: (page) => mailSecurityMailSecurityManageAdvisoriesList({ ...queryParams, page }),
    enabled: Boolean(orgUuid) && canManage && enabled,
  });
}

/** `GET /mail-security/advisories/manage/{uuid}` (`mail_security:manage`). */
export function useManageAdvisoryQuery(
  advisoryUuid: string | null | undefined,
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const canManage = useCan(PERMISSIONS.MAIL_SECURITY_MANAGE);
  return useQuery({
    queryKey: mailSecurityKeys.manageAdvisoryDetail(orgUuid, advisoryUuid ?? ""),
    queryFn: () => mailSecurityMailSecurityManageAdvisoryRead(advisoryUuid!),
    enabled: Boolean(orgUuid) && Boolean(advisoryUuid) && canManage && enabled,
  });
}

/** Seed the manage detail, refresh every advisory list (published + manage) and slug read. */
const useApplyAdvisory = () => {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return (advisory: MailSecurityAdvisoryRead) => {
    queryClient.setQueryData(
      mailSecurityKeys.manageAdvisoryDetail(orgUuid, advisory.uuid),
      advisory,
    );
    void queryClient
      .invalidateQueries({ queryKey: mailSecurityKeys.advisories(orgUuid) })
      .catch(logger.captureException);
  };
};

/** `POST /mail-security/advisories/manage` — a draft org advisory (never public). */
export function useCreateAdvisoryMutation() {
  const apply = useApplyAdvisory();
  return useMutation({
    mutationKey: ["mail-security", "advisory", "create"],
    mutationFn: (body: MailSecurityAdvisoryCreate) =>
      mailSecurityMailSecurityManageAdvisoryCreate(body),
    onError: (error) => showMailSecurityError(error, "Couldn't create the advisory."),
    onSuccess: apply,
  });
}

/** `PATCH /mail-security/advisories/manage/{uuid}` — only the fields sent change. */
export function useUpdateAdvisoryMutation() {
  const apply = useApplyAdvisory();
  return useMutation({
    mutationKey: ["mail-security", "advisory", "update"],
    mutationFn: ({
      advisoryUuid,
      ...body
    }: { advisoryUuid: string } & MailSecurityAdvisoryUpdate) =>
      mailSecurityMailSecurityManageAdvisoryUpdate(advisoryUuid, body),
    onError: (error) => showMailSecurityError(error, "Couldn't save the advisory."),
    onSuccess: apply,
  });
}

/**
 * `POST …/manage/{uuid}/publish` — draft | withdrawn → published (409 when
 * already published) and an org announcement. At the announcement limit the
 * advisory still publishes: the response's `warning` is shown as a warning toast.
 */
export function usePublishAdvisoryMutation() {
  const apply = useApplyAdvisory();
  return useMutation({
    mutationKey: ["mail-security", "advisory", "publish"],
    mutationFn: (advisoryUuid: string) =>
      mailSecurityMailSecurityManageAdvisoryPublish(advisoryUuid),
    onError: (error) => showMailSecurityError(error, "Couldn't publish the advisory."),
    onSuccess: ({ warning, ...advisory }) => {
      apply(advisory);
      if (warning) showWarningToast(warning);
    },
  });
}

/** `POST …/manage/{uuid}/withdraw`. */
export function useWithdrawAdvisoryMutation() {
  const apply = useApplyAdvisory();
  return useMutation({
    mutationKey: ["mail-security", "advisory", "withdraw"],
    mutationFn: (advisoryUuid: string) =>
      mailSecurityMailSecurityManageAdvisoryWithdraw(advisoryUuid),
    onError: (error) => showMailSecurityError(error, "Couldn't withdraw the advisory."),
    onSuccess: apply,
  });
}
