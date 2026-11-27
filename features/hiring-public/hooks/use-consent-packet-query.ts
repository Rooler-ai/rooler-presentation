"use client";

import { useQuery } from "@tanstack/react-query";

import { hiringPublicApi } from "../api/requests";
import { hiringPublicKeys } from "../api/query-keys";

/**
 * The candidate's consent packet behind a link token. Unauthenticated; 404 is an
 * unknown link, 410 an expired or replaced one.
 */
export function useConsentPacketQuery(token: string) {
  return useQuery({
    queryKey: hiringPublicKeys.consentPacket(token),
    queryFn: () => hiringPublicApi.consents.load(token),
    enabled: Boolean(token),
    // Every load is recorded as a view on the e-sign evidence, and the page's
    // own mutations hand back the fresh packet — it never needs a refetch.
    staleTime: Infinity,
  });
}
