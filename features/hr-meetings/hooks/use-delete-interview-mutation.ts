"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrMeetingsApi } from "../api/requests";
import { hrMeetingsKeys } from "../api/query-keys";

/**
 * DELETE an interview (`DELETE /api/v1/hr/interviews/{uuid}`). Drops the detail
 * cache entry and invalidates the calendar feed so the event disappears.
 */
export function useDeleteInterviewMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (uuid: string) => hrMeetingsApi.deleteInterview(uuid),
    onSuccess: (_data, uuid) => {
      queryClient.removeQueries({ queryKey: hrMeetingsKeys.detail(scopeKey, uuid) });
      void queryClient.invalidateQueries({ queryKey: hrMeetingsKeys.all(scopeKey) });
    },
  });
}
