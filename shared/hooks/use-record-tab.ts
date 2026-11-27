"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { noteUrlWrite, queryForWrite } from "@/shared/lib/url-write";

/** The query param a record page keeps its tab in. */
export const RECORD_TAB_PARAM = "tab";

/**
 * A record page's tab, deep-linked through `?tab=` (the other params —
 * `?from=`, `?period=` — kept). An absent tab, or one not in `tabs` (unknown,
 * or hidden for this user), is `fallback`. `goToTab` pushes without
 * scrolling. The page header standard's tab row (`PageHeaderTabs`) takes
 * `tabHref` per tab and `tabHref(activeTab)` as `activeHref`.
 */
export function useRecordTab<T extends string>(
  tabs: readonly T[],
  fallback: T,
  param: string = RECORD_TAB_PARAM,
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const raw = searchParams.get(param);
  const activeTab =
    raw !== null && (tabs as readonly string[]).includes(raw) ? (raw as T) : fallback;

  const tabHref = useCallback(
    (tab: T) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(param, tab);
      return `${pathname}?${params.toString()}`;
    },
    [param, pathname, searchParams],
  );

  const goToTab = useCallback(
    (tab: T) => {
      if (tab === activeTab) return;
      // Not `tabHref`: that one is for links and reads the render's query; a
      // write builds on an earlier write of the same handler.
      const params = new URLSearchParams(queryForWrite(pathname, searchParams.toString()));
      params.set(param, tab);
      const href = `${pathname}?${params.toString()}`;
      noteUrlWrite(href);
      router.push(href, { scroll: false });
    },
    [activeTab, router, param, pathname, searchParams],
  );

  return { activeTab, tabHref, goToTab };
}
