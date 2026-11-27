"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import type { InterviewRead } from "@/shared/api/generated/models";

import { hrMeetingsApi } from "../api/requests";
import { hrMeetingsKeys } from "../api/query-keys";

/**
 * Interview feed backing the HR meetings calendar, scoped to the displayed
 * month's `[startDate, endDate]` (yyyy-MM-dd). The backend filter API takes a
 * JSON object in `filters` — we bound `scheduled_at` to the visible range and
 * refetch whenever the user navigates to another month.
 */
export function useInterviewsCalendarQuery(startDate: string, endDate: string) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: hrMeetingsKeys.calendar(scopeKey, startDate, endDate),
    queryFn: () =>
      hrMeetingsApi.listInterviews({
        filters: JSON.stringify({
          scheduled_at: { $gte: `${startDate}T00:00:00`, $lte: `${endDate}T23:59:59` },
        }),
        sort: "scheduled_at:asc",
        page: 1,
        limit: 100,
      }),
    enabled: Boolean(scopeKey) && Boolean(startDate) && Boolean(endDate),
  });

  const items: InterviewRead[] = query.data?.items ?? [];

  return { ...query, items };
}
