"use client";

import { useQuery } from "@tanstack/react-query";

import {
  mailSecurityMailSecurityDigestLatest,
  mailSecurityMailSecurityStats,
  mailSecurityMailSecurityStatsCurrentWeek,
} from "@/shared/api/generated/mail-security/mail-security";
import type {
  MailSecurityMailSecurityStatsParams,
  MailSecurityMailSecurityStatsScope,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useOrg } from "@/shared/tenancy";

import { mailSecurityKeys } from "../api/query-keys";

type QueryOptions = { enabled?: boolean };

/** `scope=org` needs `mail_security:read` (403 otherwise) — the hooks stay off without it. */
const useCanReadScope = (scope: MailSecurityMailSecurityStatsScope | undefined) => {
  const canReadOrg = useCan(PERMISSIONS.MAIL_SECURITY_READ);
  return scope !== "org" || canReadOrg;
};

/**
 * `GET /mail-security/stats?scope=me|org&weeks=12&per_mailbox=false` →
 * `{ scope, weeks[] }`, oldest first, missing weeks as zeros. `per_mailbox`
 * (scope `me`) adds `weeks[].mailboxes`.
 */
export function useMailSecurityStatsQuery(
  params: MailSecurityMailSecurityStatsParams = {},
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const allowed = useCanReadScope(params.scope);
  return useQuery({
    queryKey: mailSecurityKeys.statsSeries(orgUuid, params),
    queryFn: () => mailSecurityMailSecurityStats(params),
    enabled: Boolean(orgUuid) && allowed && enabled,
  });
}

/** `GET /mail-security/stats/current-week?scope=me|org` — live counts for this week. */
export function useMailSecurityCurrentWeekQuery(
  scope: MailSecurityMailSecurityStatsScope = "me",
  { enabled = true }: QueryOptions = {},
) {
  const orgUuid = useOrg().uuid;
  const allowed = useCanReadScope(scope);
  return useQuery({
    queryKey: mailSecurityKeys.statsCurrentWeek(orgUuid, scope),
    queryFn: () => mailSecurityMailSecurityStatsCurrentWeek({ scope }),
    enabled: Boolean(orgUuid) && allowed && enabled,
  });
}

/**
 * `GET /mail-security/digests/latest` → `{ digest: null }` until the first
 * Monday run. `top_blocked_domains` / `example` only with `mail_security:read`.
 */
export function useLatestDigestQuery({ enabled = true }: QueryOptions = {}) {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: mailSecurityKeys.digestLatest(orgUuid),
    queryFn: () => mailSecurityMailSecurityDigestLatest(),
    enabled: Boolean(orgUuid) && enabled,
  });
}
