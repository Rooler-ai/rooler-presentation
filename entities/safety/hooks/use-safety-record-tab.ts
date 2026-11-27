"use client";

import { RECORD_TAB_PARAM, useRecordTab } from "@/shared/hooks/use-record-tab";

/** The query param a Safety record page keeps its tab in — the shared record tab's. */
export const SAFETY_RECORD_TAB_PARAM = RECORD_TAB_PARAM;

/**
 * A Safety record page's tab, deep-linked through `?tab=` — the shared
 * `useRecordTab` (`@/shared/hooks`), kept under its Safety name for the
 * claim / inspection / crash / dispute pages.
 */
export function useSafetyRecordTab<T extends string>(tabs: readonly T[], fallback: T) {
  return useRecordTab(tabs, fallback, SAFETY_RECORD_TAB_PARAM);
}
