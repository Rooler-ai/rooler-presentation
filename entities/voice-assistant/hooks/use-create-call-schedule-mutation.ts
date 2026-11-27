"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceAiCallSchedulesCreateCallSchedule } from "@/shared/api/generated/voice-ai-—-call-schedules/voice-ai-—-call-schedules";
import type { CallScheduleCreate } from "@/shared/api/generated/models";

import { voiceSchedulesBaseKeys } from "../api/query-keys";

/**
 * Create a recurring call schedule (BAC-371). Lives in entities/ next to
 * `useTriggerCallMutation` so both the single-call form and the batch form
 * can turn "run now" into "run on a cadence" without cross-feature imports.
 * Creating a schedule never places a call.
 */
export function useCreateCallScheduleMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (data: CallScheduleCreate) => voiceAiCallSchedulesCreateCallSchedule(data),
    onSuccess: () => {
      // The shared factory `features/voice-schedules` spreads.
      void queryClient.invalidateQueries({ queryKey: voiceSchedulesBaseKeys.all(scopeKey) });
    },
  });
}
