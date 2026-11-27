"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { noteUrlWrite, queryForWrite } from "@/shared/lib/url-write";

/**
 * Builds the href for setting/removing a single query param while preserving
 * every other param. Pure so it is unit-testable without React/Next.
 *
 * @param pathname     Current pathname (no query string).
 * @param currentQuery Current query string (no leading `?`).
 * @param key          Param to set or remove.
 * @param value        New value, or `null` to delete the param.
 */
export function buildUrlWithParam(
  pathname: string,
  currentQuery: string,
  key: string,
  value: string | null,
): string {
  const params = new URLSearchParams(currentQuery);
  if (value === null) params.delete(key);
  else params.set(key, value);
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export interface UseUrlParamOptions {
  /** Navigation method for updates. Defaults to `"push"`. */
  method?: "push" | "replace";
  /**
   * Write the URL through `window.history` instead of the router. Next syncs
   * `useSearchParams` / `usePathname` with the native History API (docs:
   * "Native History API"), so the value still updates — but the router is not
   * asked to navigate, which spares the RSC round-trip `router.push/replace`
   * makes on every call. Use it for state that only client code reads (an
   * open tab, a selected row); keep the router when a server component reads
   * the param.
   */
  native?: boolean;
}

/**
 * `useState`-shaped accessor for a single URL query param.
 *
 * ```ts
 * const [detailId, setDetailId] = useUrlParam("issue");
 * setDetailId(uuid);  // ?issue=<uuid> (other params preserved)
 * setDetailId(null);  // param removed
 * ```
 *
 * Updates navigate via `router.push` (or `router.replace` with
 * `{ method: "replace" }`), always with `scroll: false`, building the URL from
 * the current pathname + current search params. `{ native: true }` writes the
 * same URL through `window.history` instead — see {@link UseUrlParamOptions}.
 */
export function useUrlParam(
  key: string,
  { method = "push", native = false }: UseUrlParamOptions = {},
): [string | null, (value: string | null) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const value = searchParams.get(key);

  const setValue = useCallback(
    (next: string | null) => {
      // `queryForWrite`: a second setter in the same handler builds on the first.
      const query = queryForWrite(pathname, searchParams.toString());
      const href = buildUrlWithParam(pathname, query, key, next);
      noteUrlWrite(href);
      if (native) {
        window.history[method === "replace" ? "replaceState" : "pushState"](null, "", href);
        return;
      }
      router[method](href, { scroll: false });
    },
    [router, pathname, searchParams, key, method, native],
  );

  return [value, setValue];
}
