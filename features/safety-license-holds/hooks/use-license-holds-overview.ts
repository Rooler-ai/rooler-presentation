"use client";

import { useMemo } from "react";

import { attentionCounts, attentionRows, closedRows } from "../lib/attention";
import { useConvictionNotices, useDisqualifications } from "./use-license-holds";
import { useLicenseHoldsUrl } from "./use-license-holds-url";

/**
 * Both lists under the page's driver filter and nothing else — what the
 * summary cards count and the page's one list shows. The lists come whole
 * (plain arrays), so the figures are counts of rows the backend flagged, not a
 * total of pages.
 */
export function useLicenseHoldsOverview() {
  const { driverUuid } = useLicenseHoldsUrl();
  const params = useMemo(() => (driverUuid ? { driver_uuid: driverUuid } : {}), [driverUuid]);
  const disqualifications = useDisqualifications(params);
  const notices = useConvictionNotices(params);

  const rows = useMemo(
    () => attentionRows(disqualifications.data, notices.data),
    [disqualifications.data, notices.data],
  );
  const closed = useMemo(
    () => closedRows(disqualifications.data, notices.data),
    [disqualifications.data, notices.data],
  );
  const counts = useMemo(() => attentionCounts(rows), [rows]);
  const failed = disqualifications.isError ? disqualifications : notices;

  return {
    /** What holds a driver or waits on the office, the holds first. */
    rows,
    /** Everything else: signed, reinstated, cleared. */
    closed,
    counts,
    /** Both lists are in: the figures are whole. */
    ready: Boolean(disqualifications.data && notices.data),
    isLoading: disqualifications.isLoading || notices.isLoading,
    isError: disqualifications.isError || notices.isError,
    error: failed.error,
    isFetching: disqualifications.isFetching || notices.isFetching,
    refetch: () => Promise.all([disqualifications.refetch(), notices.refetch()]),
  };
}
