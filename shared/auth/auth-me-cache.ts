"use client";

import { useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import {
  hashKey,
  QueryClientContext,
  type QueryClient,
  type QueryKey,
  type QueryState,
} from "@tanstack/react-query";
import { AUTH_ME_QUERY_KEY } from "./auth-query-key";

/**
 * Calls `onChange` whenever the cached query under `queryKey` changes. A
 * plain query-cache listener, not a `QueryObserver`: an observer copies its
 * options onto the shared query on every render, so a subscribe-only observer
 * (`queryFn: skipToken`) re-rendering last would leave the query with no
 * callable `queryFn`, and the next `invalidateQueries` would fail it with
 * "Missing queryFn". A listener reads the cache without owning any options.
 */
export const subscribeToQueryData = (
  client: QueryClient,
  queryKey: QueryKey,
  onChange: () => void,
): (() => void) => {
  const hash = hashKey(queryKey);
  return client.getQueryCache().subscribe((event) => {
    if (event.query.queryHash !== hash) return;
    // Only a change of the query's STATE matters to a reader. The observer
    // bookkeeping events ("added", "observerAdded", "observerResultsUpdated",
    // "observerOptionsUpdated"…) fire while another component renders its own
    // `useQuery` for this key — notifying then makes React update this
    // subscriber during someone else's render ("Cannot update a component
    // while rendering a different component").
    if (event.type === "updated" || event.type === "removed") onChange();
  });
};

const NO_CLIENT_UNSUBSCRIBE = () => undefined;

/**
 * The query client, or `undefined` where none is provided — the tenancy hooks
 * read auth-me from every client component, including the few rendered
 * outside `QueryProvider` (the driver-app shell); there the cache is simply
 * empty, not a crash.
 */
const useOptionalQueryClient = (): QueryClient | undefined => useContext(QueryClientContext);

/** The auth-me cache listener shared by the hooks below. */
const useAuthMeSubscribe = (client: QueryClient | undefined) =>
  useCallback(
    (onChange: () => void) =>
      client ? subscribeToQueryData(client, AUTH_ME_QUERY_KEY, onChange) : NO_CLIENT_UNSUBSCRIBE,
    [client],
  );

/**
 * The auth-me payload as it sits in the TanStack cache, re-rendering when it
 * changes. Read-only: `useAuthMeQuery` (`entities/user`) stays the one
 * fetching observer, so `shared/` reads auth-me without importing upward and
 * without touching that query's options.
 */
export const useAuthMeCache = <TData>(): TData | undefined => {
  const client = useOptionalQueryClient();
  const subscribe = useAuthMeSubscribe(client);
  const getSnapshot = useCallback(() => client?.getQueryData<TData>(AUTH_ME_QUERY_KEY), [client]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};

export interface AuthMeCacheState<TData> {
  /** The cached payload — kept through a failed refetch, like `useQuery().data`. */
  data: TData | undefined;
  /** The fetching observer's last fetch failed (`status === "error"`). */
  isError: boolean;
}

/**
 * `{ data, isError }` of a cached query state — what a reader that fails
 * closed on an auth-me error needs, and nothing an observer would own.
 */
export const authMeStateOf = <TData>(
  state: QueryState<TData> | undefined,
): AuthMeCacheState<TData> => ({
  data: state?.data,
  isError: state?.status === "error",
});

/**
 * `useAuthMeCache` plus the query's error flag, for readers that must fail
 * closed when auth-me is in error (feature gates). The snapshot is the
 * query's `state` object, which TanStack replaces immutably, so it is stable
 * between changes.
 */
export const useAuthMeState = <TData>(): AuthMeCacheState<TData> => {
  const client = useOptionalQueryClient();
  const subscribe = useAuthMeSubscribe(client);
  const getSnapshot = useCallback(() => client?.getQueryState<TData>(AUTH_ME_QUERY_KEY), [client]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return useMemo(() => authMeStateOf(state), [state]);
};
