"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
import { noteUrlWrite, queryForWrite } from "@/shared/lib/url-write";

export interface UrlDateRange {
  start: Date;
  end: Date;
}

/** `?from=yyyy-mm-dd&to=yyyy-mm-dd` → a range; `null` unless both parse. A reversed pair is put in order. */
export function parseUrlDateRange(from: string | null, to: string | null): UrlDateRange | null {
  const start = from ? parseIsoDate(from) : undefined;
  const end = to ? parseIsoDate(to) : undefined;
  if (!start || !end) return null;
  return start <= end ? { start, end } : { start: end, end: start };
}

export interface UseUrlDateRangeOptions {
  /** The two query keys. Default `from` / `to`. */
  fromKey?: string;
  toKey?: string;
  /** Navigation method for updates. Default `replace` — paging through periods must not pile up history. */
  method?: "push" | "replace";
}

/**
 * A date range kept in the URL — `useState`-shaped, both params written in
 * ONE navigation so the page never renders a half-changed range. The range
 * survives a reload and travels in a link; `fallback()` is what the page
 * shows while the URL carries none (`null` = nothing picked yet).
 *
 * ```ts
 * const [period, setPeriod] = useUrlDateRange(() => thisWeek());
 * ```
 */
export function useUrlDateRange<TFallback extends UrlDateRange | null>(
  fallback: () => TFallback,
  { fromKey = "from", toKey = "to", method = "replace" }: UseUrlDateRangeOptions = {},
): [UrlDateRange | TFallback, (next: UrlDateRange | null) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const from = searchParams.get(fromKey);
  const to = searchParams.get(toKey);
  const range = useMemo(
    () => parseUrlDateRange(from, to) ?? fallback(),
    // `fallback` is a plain function the caller writes inline; re-running it
    // only when the params change is the point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [from, to],
  );

  const setRange = useCallback(
    (next: UrlDateRange | null) => {
      const params = new URLSearchParams(queryForWrite(pathname, searchParams.toString()));
      if (next) {
        params.set(fromKey, toIsoDate(next.start));
        params.set(toKey, toIsoDate(next.end));
      } else {
        params.delete(fromKey);
        params.delete(toKey);
      }
      const qs = params.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      noteUrlWrite(href);
      router[method](href, { scroll: false });
    },
    [router, pathname, searchParams, fromKey, toKey, method],
  );

  return [range, setRange];
}
