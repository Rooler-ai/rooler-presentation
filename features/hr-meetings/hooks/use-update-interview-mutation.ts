"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { InterviewRead, InterviewUpdate } from "@/shared/api/generated/models";

import { hrMeetingsApi } from "../api/requests";
import { hrMeetingsKeys } from "../api/query-keys";

/**
 * PATCH an interview (`PATCH /api/v1/hr/interviews/{uuid}`). Writes the fresh
 * row into the detail cache and invalidates the calendar feed so the event
 * re-colours / re-times immediately.
 */
export function useUpdateInterviewMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: InterviewUpdate }) =>
      hrMeetingsApi.updateInterview(uuid, data),
    onSuccess: (updated: InterviewRead, variables) => {
      queryClient.setQueryData(hrMeetingsKeys.detail(scopeKey, variables.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: hrMeetingsKeys.all(scopeKey) });
    },
  });
}
