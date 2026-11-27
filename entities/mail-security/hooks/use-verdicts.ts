"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  mailSecurityMailSecurityBlockVerdictSender,
  mailSecurityMailSecurityGetVerdict,
  mailSecurityMailSecurityListVerdicts,
  mailSecurityMailSecurityReleaseVerdict,
  mailSecurityMailSecurityReportMessage,
  mailSecurityMailSecurityVerdictsQueryConfig,
} from "@/shared/api/generated/mail-security/mail-security";
import type {
  MailSecurityBlockSenderRequest,
  MailSecurityMailSecurityListVerdictsParams,
  MailSecurityReleaseRequest,
  MailSecurityReportRequest,
  MailSecurityVerdictDetail,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { useOrg } from "@/shared/tenancy";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { MAIL_SECURITY_QUERY_CONFIG_ENTITIES, mailSecurityKeys } from "../api/query-keys";
import { showMailSecurityError } from "../lib/action-errors";
import { MAIL_SECURITY_PAGE_LIMIT, useQuerykitInfiniteList } from "./infinite-list";

type QueryOptions = { enabled?: boolean };

export type VerdictListParams = Omit<MailSecurityMailSecurityListVerdictsParams, "page">;

/**
 * `GET /mail-security/verdicts` — querykit `Page[MailSecurityVerdictRead]`.
 * Without `mail_security:read`: the caller's own mailboxes, enforce-mode only;
 * with it: every member's mailbox, shadow included (the backend decides — no
 * permission gate here). Extra params: `connection_uuid`, `include_clean`
 * (default false), `category`. Returns the infinite query plus `rows` / `total`.
 */
export function useVerdictsQuery(
  params: VerdictListParams = {},
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const queryParams = { ...params, limit: params.limit ?? MAIL_SECURITY_PAGE_LIMIT };
  return useQuerykitInfiniteList({
    queryKey: mailSecurityKeys.verdictList(orgUuid, queryParams),
    fetchPage: (page) => mailSecurityMailSecurityListVerdicts({ ...queryParams, page }),
    enabled: Boolean(orgUuid) && enabled,
  });
}

/** `GET /mail-security/verdicts/query-config`. */
export function useVerdictsQueryConfig({ enabled = true }: QueryOptions = {}) {
  return useQueryConfig(
    MAIL_SECURITY_QUERY_CONFIG_ENTITIES.verdicts,
    () => mailSecurityMailSecurityVerdictsQueryConfig(),
    { enabled },
  );
}

/** `GET /mail-security/verdicts/{verdict_uuid}` — the row plus `reasons`, `signals`, `actions`. */
export function useVerdictDetailQuery(
  verdictUuid: string | null | undefined,
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: mailSecurityKeys.verdictDetail(orgUuid, verdictUuid ?? ""),
    queryFn: () => mailSecurityMailSecurityGetVerdict(verdictUuid!),
    enabled: Boolean(orgUuid) && Boolean(verdictUuid) && enabled,
  });
}

/**
 * After a verdict action: the detail from the response, then every verdict
 * list, the stats / digest and every mailbox's lists (approve_sender / a block
 * add an entry). The org lists only when the block was org-wide.
 */
const useApplyVerdictResult = () => {
  const orgUuid = useOrg().uuid;
  const queryClient = useQueryClient();
  return (verdict: MailSecurityVerdictDetail | null, { orgLists = false } = {}) => {
    if (verdict)
      queryClient.setQueryData(mailSecurityKeys.verdictDetail(orgUuid, verdict.uuid), verdict);
    const keys = [
      mailSecurityKeys.verdicts(orgUuid),
      mailSecurityKeys.stats(orgUuid),
      mailSecurityKeys.mailboxes(orgUuid),
      ...(orgLists ? [mailSecurityKeys.orgLists(orgUuid)] : []),
    ];
    for (const queryKey of keys) {
      void queryClient.invalidateQueries({ queryKey }).catch(logger.captureException);
    }
  };
};

export type ReleaseVerdictVariables = {
  verdictUuid: string;
} & MailSecurityReleaseRequest;

/**
 * `POST /mail-security/verdicts/{uuid}/release` `{ approve_sender }` → the
 * detail (back to the Inbox, label off; `approve_sender: true` also trusts the
 * sender for this mailbox). Owner: `personal_integration:update`; an admin
 * with `mail_security:manage` on a member's mailbox. 409 already released /
 * reconnect, 502 provider refused (safe to retry) — mapped by
 * `showMailSecurityError`. The inbox's `MessageResponse.security` lives in
 * `features/email`'s cache: patch it from the call site's `onSuccess`.
 */
export function useReleaseVerdictMutation() {
  const apply = useApplyVerdictResult();
  return useMutation({
    mutationKey: ["mail-security", "verdict", "release"],
    mutationFn: ({ verdictUuid, ...body }: ReleaseVerdictVariables) =>
      mailSecurityMailSecurityReleaseVerdict(verdictUuid, body),
    onError: (error) =>
      showMailSecurityError(error, "Couldn't mark the message as safe.", "verdict-action"),
    onSuccess: (verdict) => apply(verdict),
  });
}

export type BlockVerdictSenderVariables = {
  verdictUuid: string;
} & MailSecurityBlockSenderRequest;

/**
 * `POST /mail-security/verdicts/{uuid}/block-sender` `{ match, scope }` → the
 * detail; adds the block and moves the message to Spam. `scope: "org"` needs
 * `mail_security:manage` (403). 400 no sender, 409 / 502 as release.
 */
export function useBlockVerdictSenderMutation() {
  const apply = useApplyVerdictResult();
  return useMutation({
    mutationKey: ["mail-security", "verdict", "block-sender"],
    mutationFn: ({ verdictUuid, ...body }: BlockVerdictSenderVariables) =>
      mailSecurityMailSecurityBlockVerdictSender(verdictUuid, body),
    onError: (error) => showMailSecurityError(error, "Couldn't block the sender.", "block-sender"),
    onSuccess: (verdict, { scope }) => apply(verdict, { orgLists: scope === "org" }),
  });
}

/**
 * `POST /mail-security/report` `{ connection_uuid, message_id }` → 202
 * `{ status: "reported" | "queued", verdict_uuid? }` — "Report as phishing"
 * from the message menu (`message_id` = the provider message id).
 */
export function useReportMessageMutation() {
  const apply = useApplyVerdictResult();
  return useMutation({
    mutationKey: ["mail-security", "report"],
    mutationFn: (body: MailSecurityReportRequest) => mailSecurityMailSecurityReportMessage(body),
    onError: (error) =>
      showMailSecurityError(error, "Couldn't report the message.", "verdict-action"),
    onSuccess: () => apply(null),
  });
}
