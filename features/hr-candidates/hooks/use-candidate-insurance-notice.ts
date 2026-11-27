"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { QueryScope } from "@/shared/api/create-query-keys";
import {
  hrHiringInsuranceCancelInsuranceNotice,
  hrHiringInsuranceGetCaseInsurance,
  hrHiringInsuranceRemindInsuranceNotice,
  hrHiringInsuranceResendInsuranceNotice,
  hrHiringInsuranceSendInsuranceNotice,
} from "@/shared/api/generated/hr-hiring-insurance/hr-hiring-insurance";
import type { CaseInsuranceRead, InsuranceNoticeRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

const insuranceNoticeKey = (scopeKey: QueryScope, uuid: string) =>
  hrCandidatesKeys.sub(scopeKey, "insurance-notice", uuid);

/**
 * The case's insurance step card (`GET /hr/hiring-cases/{uuid}/insurance-notice`
 * → `CaseInsuranceRead`): who gets the new-hire notice, the notices so far and
 * whether "Send notification" is live. Off without `hiring_case:read`.
 */
export function useCandidateInsuranceNoticeQuery(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useQuery({
    queryKey: insuranceNoticeKey(scopeKey, candidateUuid),
    queryFn: () => hrHiringInsuranceGetCaseInsurance(candidateUuid),
    enabled: Boolean(scopeKey) && Boolean(candidateUuid) && canRead,
  });
}

export type InsuranceNoticeCommand =
  | { command: "send" }
  | { command: "resend"; noticeUuid: string }
  | { command: "remind"; noticeUuid: string }
  | { command: "cancel"; noticeUuid: string; reason?: string };

const runInsuranceCommand = (
  caseUuid: string,
  cmd: InsuranceNoticeCommand,
): Promise<CaseInsuranceRead | InsuranceNoticeRead> => {
  switch (cmd.command) {
    case "send":
      return hrHiringInsuranceSendInsuranceNotice(caseUuid, null);
    case "resend":
      return hrHiringInsuranceResendInsuranceNotice(caseUuid, cmd.noticeUuid);
    case "remind":
      return hrHiringInsuranceRemindInsuranceNotice(caseUuid, cmd.noticeUuid);
    case "cancel":
      return hrHiringInsuranceCancelInsuranceNotice(
        caseUuid,
        cmd.noticeUuid,
        cmd.reason ? { reason: cmd.reason } : null,
      );
  }
};

/**
 * Send notification / Resend / Remind / Cancel on the case's new-hire notice
 * (`insurance_notice:send`). Send answers with the whole card, which replaces
 * the cache; the rest answer with one notice, so the card refetches. Every
 * command can move the insurance step and its blockers, so the hiring case and
 * the activity feed refetch too. A 502 means no contact could be emailed — the
 * caller toasts the backend's message.
 */
export function useInsuranceNoticeCommandMutation(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const cardKey = insuranceNoticeKey(scopeKey, candidateUuid);

  return useMutation({
    mutationFn: (cmd: InsuranceNoticeCommand) => runInsuranceCommand(candidateUuid, cmd),
    onSuccess: (result, cmd) => {
      if (cmd.command === "send") {
        queryClient.setQueryData<CaseInsuranceRead>(cardKey, result as CaseInsuranceRead);
      }
      return Promise.all([
        cmd.command === "send" ? null : queryClient.invalidateQueries({ queryKey: cardKey }),
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
        }),
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.activity(scopeKey, candidateUuid),
        }),
      ]);
    },
  });
}
