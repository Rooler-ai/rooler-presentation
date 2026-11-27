"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { createQueryKeys } from "@/shared/api/create-query-keys";
import type { CitationFromViolation } from "@/shared/api/generated/models";
import {
  safetyTicketsCreateFromViolation,
  safetyTicketsListCitations,
} from "@/shared/api/generated/safety-tickets/safety-tickets";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { inspectionsKeys } from "../api/query-keys";
import { ticketsByViolation } from "../lib/violation-tickets";

/**
 * Under Safety › Tickets' own root (`["safety-citations", scopeKey]`), so a
 * ticket write there — and the tickets' realtime handler — refreshes the
 * inspection's "Ticket" lines too.
 */
const citationsBase = createQueryKeys("safety-citations");

/** One inspection's tickets (`?filters={"inspection.uuid":…}`), by violation. */
export function useInspectionViolationTickets(inspectionUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CITATION_READ);
  const query = useQuery({
    queryKey: citationsBase.sub(scopeKey, "inspection", inspectionUuid),
    queryFn: () =>
      safetyTicketsListCitations({
        filters: JSON.stringify({ "inspection.uuid": { $eq: inspectionUuid } }),
        limit: 200,
      }),
    enabled: Boolean(scopeKey) && canRead && Boolean(inspectionUuid),
  });
  const byViolation = useMemo(() => ticketsByViolation(query.data?.items ?? []), [query.data]);
  return { ...query, byViolation };
}

/**
 * `POST /safety/citations/from-violation` (`citation:manage`): the ticket
 * written with one inspection violation. A 409 names the existing ticket
 * (`existingTicketUuidOf`); the caller decides what the person sees.
 */
export function useCreateTicketFromViolation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety-citations", "from-violation"],
    mutationFn: (body: CitationFromViolation) => safetyTicketsCreateFromViolation(body),
    // The violation takes the ticket number too, so the inspection's reads refresh with the tickets.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: citationsBase.all(scopeKey) }),
        queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) }),
      ]),
  });
}
