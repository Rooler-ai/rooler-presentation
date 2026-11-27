"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { hrHiringCasesCallHiringCaseNow } from "@/shared/api/generated/hr-hiring-cases/hr-hiring-cases";
import type { AICallNowBody, CaseDetailRead } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * "AI call" (`POST /hr/hiring-cases/{uuid}/ai-call`, FRONTEND-306): calls the
 * driver now, or schedules the call for the next 8 AM in their time zone
 * (`placed: false`). The answered `ai_call` goes straight into the cached
 * case so the header's button follows at once; the case, the list, the
 * boards and the activity feed all live under `hrCandidatesKeys.all`, so the
 * whole scope refetches. A 409 carries the reason in `detail` (no consent,
 * opted out, case closed, item not outstanding, a call in progress).
 */
export function useCandidateAiCallMutation(caseUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-candidates", "case", "ai-call"],
    mutationFn: (body: AICallNowBody) => hrHiringCasesCallHiringCaseNow(caseUuid, body),
    onSuccess: (answer) => {
      if (answer.ai_call) {
        queryClient.setQueryData<CaseDetailRead>(
          hrCandidatesKeys.hiringCase(scopeKey, caseUuid),
          (current) => (current ? { ...current, ai_call: answer.ai_call } : current),
        );
      }
      return queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) });
    },
  });
}
