"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { useScopedRouter } from "@/shared/ui";

import {
  CLOSED_PARAM,
  DISQUALIFICATION_PARAM,
  DRIVER_PARAM,
  FOCUS_PARAM,
  NOTICE_PARAM,
  TYPE_PARAM,
  resolveAttentionFocus,
  resolveAttentionKind,
  showsClosed,
  withParams,
  type AttentionFocus,
  type AttentionKind,
} from "../model/url-state";

/**
 * The page's URL state (`model/url-state.ts` has the contract): the list's
 * filters — a summary card, the type, the driver, the closed records — and the
 * open record. Changes replace the entry and keep the scroll, so Back leaves
 * the page rather than stepping through filters and records.
 */
export function useLicenseHoldsUrl() {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  const noticeUuid = searchParams.get(NOTICE_PARAM);
  const disqualificationUuid = searchParams.get(DISQUALIFICATION_PARAM);
  const driverUuid = searchParams.get(DRIVER_PARAM);
  const focus = resolveAttentionFocus(searchParams);
  const kind = resolveAttentionKind(searchParams);
  const showClosed = showsClosed(searchParams);

  /** Set (string) or drop (`null`) params. */
  const setParams = useCallback(
    (changes: Record<string, string | null>) => {
      const query = withParams(search, changes);
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, search],
  );

  const openNotice = useCallback(
    (uuid: string) => setParams({ [NOTICE_PARAM]: uuid, [DISQUALIFICATION_PARAM]: null }),
    [setParams],
  );
  const openDisqualification = useCallback(
    (uuid: string) => setParams({ [DISQUALIFICATION_PARAM]: uuid, [NOTICE_PARAM]: null }),
    [setParams],
  );
  const closeRecord = useCallback(
    () => setParams({ [NOTICE_PARAM]: null, [DISQUALIFICATION_PARAM]: null }),
    [setParams],
  );
  /** A summary card: the list narrowed to it (`null` shows the whole list). */
  const setFocus = useCallback(
    (next: AttentionFocus | null) => setParams({ [FOCUS_PARAM]: next }),
    [setParams],
  );
  const setKind = useCallback(
    (next: AttentionKind | null) => setParams({ [TYPE_PARAM]: next }),
    [setParams],
  );
  const setDriver = useCallback(
    (uuid: string | null) => setParams({ [DRIVER_PARAM]: uuid }),
    [setParams],
  );
  const setShowClosed = useCallback(
    (next: boolean) => setParams({ [CLOSED_PARAM]: next ? "true" : null }),
    [setParams],
  );

  return {
    noticeUuid,
    disqualificationUuid,
    driverUuid,
    focus,
    kind,
    showClosed,
    openNotice,
    openDisqualification,
    closeRecord,
    setFocus,
    setKind,
    setDriver,
    setShowClosed,
  };
}
