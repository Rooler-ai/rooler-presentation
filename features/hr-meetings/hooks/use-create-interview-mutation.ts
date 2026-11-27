"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { InterviewCreate } from "@/shared/api/generated/models";

import { hrMeetingsApi } from "../api/requests";
import { hrMeetingsKeys } from "../api/query-keys";

/**
 * Create an interview (`POST /api/v1/hr/interviews`). Invalidates the calendar
 * feed so the new meeting appears on its scheduled day.
 */
export function useCreateInterviewMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: InterviewCreate) => hrMeetingsApi.createInterview(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hrMeetingsKeys.all(scopeKey) });
    },
  });
}
