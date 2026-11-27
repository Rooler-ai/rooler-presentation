"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrLeaveRequestsApi } from "../api/requests";
import { hrLeaveRequestsKeys } from "../api/query-keys";
import type { LeaveRequestRead } from "../model/types";

/** Backend caps `limit` at 100. */
const CALENDAR_LIMIT = 100;

/**
 * Leave requests for the Calendar view, mapped by their start/end range
 * client-side. The list is fetched unfiltered and {@link EventCalendar} pages
 * months locally (mirrors the Fleet Maintenance calendar).
 */
export function useLeaveRequestsCalendarQuery() {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: hrLeaveRequestsKeys.calendar(scopeKey, "all"),
    queryFn: () => hrLeaveRequestsApi.list({ page: 1, limit: CALENDAR_LIMIT }),
    enabled: Boolean(scopeKey),
  });

  const items: LeaveRequestRead[] = query.data?.items ?? [];

  return { ...query, items };
}
