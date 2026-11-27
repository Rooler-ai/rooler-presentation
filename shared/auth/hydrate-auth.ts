import { dehydrate, type DehydratedState } from "@tanstack/react-query";

import { createQueryClient } from "@/shared/api/query-client";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { fetchAuthMeServer } from "@/shared/auth/fetch-auth-me-server";

/**
 * RSC: a single `QueryClient` + the raw `/auth/me/context` snapshot →
 * `dehydrate` for `QueryProvider` / `HydrationBoundary`. The context is
 * selection-independent, so the same snapshot serves every company. With a
 * cross-origin HttpOnly cookie (set on the API, not on Next) the fetch often
 * fails here — fine, the client fetches it.
 */
export const buildRootLayoutAuthDehydratedState = async (): Promise<DehydratedState> => {
  const result = await fetchAuthMeServer();
  const client = createQueryClient();
  if (result.ok) {
    client.setQueryData(AUTH_ME_QUERY_KEY, result.me);
  }
  return dehydrate(client);
};
