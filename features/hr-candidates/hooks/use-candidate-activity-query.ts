"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { eventLogsGetEventLogs } from "@/shared/api/generated/event-logs/event-logs";
import { hrHiringCasesListHiringCaseActivity } from "@/shared/api/generated/hr-hiring-cases/hr-hiring-cases";
import { hrHiringInboundListInboundMessages } from "@/shared/api/generated/hr-hiring-inbound/hr-hiring-inbound";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/** One "Load more" step of the audit trail. */
const ACTIVITY_PAGE_LIMIT = 25;

/** A candidate has a handful of event-log records; the newest hundred cover any of them. */
const EVENT_LOG_LIMIT = 100;

/** The API's page cap — one page holds every text and email reply a case gets. */
const INBOUND_MESSAGES_LIMIT = 200;

/**
 * The hiring case's audit rows (`GET /hr/hiring-cases/{case}/activity`),
 * newest first, a page at a time — the Activity tab's pipeline records and
 * matched messages. The candidate uuid is the case uuid. Off without
 * `hiring_case:read` (no 403 toast); mutations that write a row invalidate
 * `hrCandidatesKeys.activity`.
 */
export function useCandidateActivityQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useInfiniteQuery({
    queryKey: hrCandidatesKeys.activity(scopeKey, uuid ?? ""),
    queryFn: ({ pageParam }) =>
      hrHiringCasesListHiringCaseActivity(uuid as string, {
        sort: "created_at:desc",
        page: pageParam,
        limit: ACTIVITY_PAGE_LIMIT,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
  });
}

/**
 * The candidate's event-log records (`GET /core/event-logs`, owner
 * `candidates`): added, moved to a stage, rejected, withdrew, restored, hired,
 * photo / referrer updated — what the old candidate routes record, and all a
 * candidate from before the hiring pipeline has. Keyed under
 * `hrCandidatesKeys.activity`, so whatever refreshes the audit rows refreshes
 * these too. Off without `event_log:read`.
 */
export function useCandidateEventLogQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.EVENT_LOG_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.sub(scopeKey, "activity", uuid ?? "", "event-log"),
    queryFn: async () => {
      const page = await eventLogsGetEventLogs({
        owner_type: "candidates",
        owner_uuid: uuid ?? "",
        page: 1,
        limit: EVENT_LOG_LIMIT,
      });
      return page.items;
    },
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
  });
}

/**
 * The texts and email replies that came in on the case
 * (`GET /hr/hiring/inbound/messages`, every status, newest first) — the
 * Activity tab's incoming conversation cards, with the subject, body and
 * attachments the `message.received` audit row lacks. Not pushed live: read
 * again whenever the tab mounts and the window regains focus (the app's
 * defaults do neither). Keyed under `hrCandidatesKeys.activity`. Off without
 * `hiring_case:read`.
 */
export function useCandidateInboundMessagesQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.sub(scopeKey, "activity", uuid ?? "", "inbound"),
    queryFn: async () => {
      const page = await hrHiringInboundListInboundMessages({
        status: "all",
        hiring_case_uuid: uuid,
        limit: INBOUND_MESSAGES_LIMIT,
      });
      return page.items ?? [];
    },
    enabled: Boolean(scopeKey) && Boolean(uuid) && canRead,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
}
