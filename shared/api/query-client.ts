/**
 * TanStack `QueryClient` for the browser + a per-request factory for SSR.
 *
 * `queryClient` is the BROWSER singleton: `providers/query-provider.tsx`
 * uses it as the `QueryClientProvider` value on the client, and it is
 * exported for imperative access from non-React code (WebSocket handlers,
 * cross-store adapters, etc.). Inside React components always prefer
 * `useQueryClient()`.
 *
 * On the server the provider must NOT use this module-level instance —
 * one cache shared across concurrent requests grows unboundedly and can
 * leak data between tenants. Server renders get a fresh client via
 * `createQueryClient()` (see `query-provider.tsx`).
 *
 * Defaults tuned for an SPA-style workspace:
 *   - `staleTime: 60s` — cheap pages stay fresh for a minute before
 *     a refetch is even considered;
 *   - `refetchOnWindowFocus: false` — prevents tab-switch thrash in a
 *     tool that people leave open alongside their CRM/email.
 *   - `retry: retryNon4xx` — 4xx are final; retrying only delays `isError`
 *     and multiplies reports (F052).
 *
 * The caches carry the global error sink (F006): ~800 hooks funnel through
 * one client, and a call-site `onError` does not fire after unmount. These
 * handlers always do — they breadcrumb every failure and report whatever the
 * HTTP layer has not already marked. Toasts stay at the call sites.
 *
 * Known gap: a throwing `select` never reaches `QueryCache.onError` — TanStack
 * keeps it in the observer as `status: "error"` (no fetch failure, nothing
 * thrown). The current `select` sites are plain field mappers; a `select` that
 * can genuinely throw must `reportError` itself.
 */
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import {
  axiosMethodOf,
  axiosUrlOf,
  breadcrumb,
  httpStatusOf,
  isExpectedHttpError,
  isReported,
  reportError,
  routeTemplate,
} from "@/shared/lib/monitoring";

import { retryNon4xx } from "./retry";

/** uuids / long hex ids inside keys and hashes — grouping is per query, not per record. */
const ID_PATTERN = /[0-9a-f-]{8,}/gi;

/**
 * `["loads", "detail", "8f1c…", { filters, page }]` → `loads/detail/:id/{filters,page}`.
 * Object values are dropped, not masked: filter objects carry search text and
 * driver phone numbers.
 */
const sanitizeKey = (key: readonly unknown[]): string =>
  key
    .map((part) => {
      if (typeof part === "string") return part.replace(ID_PATTERN, ":id");
      if (typeof part === "number" || typeof part === "boolean") return String(part);
      if (part === null || part === undefined) return String(part);
      if (Array.isArray(part)) return `[${part.length}]`;
      if (typeof part === "object") return `{${Object.keys(part).join(",")}}`;
      return typeof part;
    })
    .join("/");

/** Only the shape of the variables ever leaves the app — never their values (driver PII). */
const variableKeysOf = (variables: unknown): string[] => {
  if (variables === null || variables === undefined) return [];
  if (Array.isArray(variables)) return [`[${variables.length}]`];
  if (typeof variables === "object") return Object.keys(variables);
  return [typeof variables];
};

const buildCaches = () => ({
  queryCache: new QueryCache({
    onError: (error, query) => {
      const status = httpStatusOf(error);
      // Never `query.queryHash`: it serialises the filter objects (search text,
      // emails) that `sanitizeKey` drops, and every distinct value would become
      // its own issue and its own rate-limit bucket.
      const keyText = sanitizeKey(query.queryKey);
      breadcrumb("query", keyText, { status }, "error");
      if (isReported(error) || isExpectedHttpError(error)) return;
      reportError(error, {
        tags: { layer: "query", http_status: status },
        extra: { queryKey: keyText },
        fingerprint: ["query", keyText, String(status ?? "none")],
      });
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, variables, _context, mutation) => {
      // Only 4 of ~420 mutations set a key (F057): fall back to the request itself.
      const key = mutation.options.mutationKey ?? [
        routeTemplate(axiosUrlOf(error)),
        axiosMethodOf(error),
      ];
      const keyText = sanitizeKey(key);
      const status = httpStatusOf(error);
      breadcrumb("mutation", keyText, { status }, "error");
      if (isReported(error) || isExpectedHttpError(error)) return;
      reportError(error, {
        tags: { layer: "mutation", http_status: status },
        extra: { mutationKey: keyText, variableKeys: variableKeysOf(variables) },
        // Unexpected 4xx (400/429) share one AxiosError message and stack, so
        // default grouping would merge every mutation into one issue; non-HTTP
        // errors keep their stack-based grouping.
        fingerprint: status !== undefined ? ["mutation", keyText, String(status)] : undefined,
      });
    },
  }),
});

const defaultQueryClientOptions = {
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      refetchOnWindowFocus: false,
      retry: retryNon4xx,
    },
  },
} as const;

/** Отдельный инстанс на запрос RSC для `dehydrate` → `HydrationBoundary`. */
export const createQueryClient = (): QueryClient =>
  // Caches are per client: a QueryCache cannot be shared between instances.
  new QueryClient({ ...buildCaches(), ...defaultQueryClientOptions });

export const queryClient = createQueryClient();
