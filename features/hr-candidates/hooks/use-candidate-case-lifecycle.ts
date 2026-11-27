"use client";

import { useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  hrCandidatesRejectCompanyCandidate,
  hrCandidatesWithdrawCompanyCandidate,
} from "@/shared/api/generated/hr-candidates/hr-candidates";
import {
  hrHiringCasesAssignHiringCaseRecruiter,
  hrHiringCasesGetHiringCase,
  hrHiringCasesReengageHiringCase,
  hrHiringCasesRestoreHiringCase,
} from "@/shared/api/generated/hr-hiring-cases/hr-hiring-cases";
import type { ArchiveRequest, CaseDetailRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { breadcrumb, getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showErrorToast } from "@/shared/ui";

import { hrCandidatesKeys } from "../api/query-keys";
import { isAlreadyReengagedError, openCaseUuidOf } from "../lib/reengage";
import { THEY_DECLINED_REASONS } from "../model/archive-reasons";
import { useScopeKey } from "@/shared/tenancy";

/**
 * The hiring case's lifecycle from the header's ⋮ menu (guides 01 / 02):
 * archive with a reason (through `/hr/candidates/{uuid}/reject` or `/withdraw`),
 * restore in the stage it was archived in, re-engage an archived person,
 * assign the recruiter. Restore and assign answer the new
 * `CaseDetailRead`, which goes straight into the cached case; the candidate
 * row's stage follows on the server, so the rest of the scope refetches.
 */
function useCaseAnswer() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return (caseUuid: string, detail?: CaseDetailRead) => {
    if (detail) queryClient.setQueryData(hrCandidatesKeys.hiringCase(scopeKey, caseUuid), detail);
    return queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) });
  };
}

/**
 * Archive with a reason — the candidate page's Archive / Mark withdrawn and a
 * board card's Reject / Withdraw, one dialog. A They declined reason goes to
 * `POST /hr/candidates/{uuid}/withdraw`, every other to `/reject` (the case
 * uuid is the candidate uuid; both are organization-wide, so they work under
 * several companies). They answer the candidate row, so the case refetches.
 */
export function useArchiveCaseMutation(caseUuid: string) {
  const answer = useCaseAnswer();
  return useMutation({
    mutationKey: ["hr-candidates", "case", "archive"],
    mutationFn: (body: ArchiveRequest) =>
      THEY_DECLINED_REASONS.has(body.reason)
        ? hrCandidatesWithdrawCompanyCandidate(caseUuid, body)
        : hrCandidatesRejectCompanyCandidate(caseUuid, body),
    onSuccess: () => answer(caseUuid),
  });
}

export function useRestoreCaseMutation(caseUuid: string) {
  const answer = useCaseAnswer();
  return useMutation({
    mutationKey: ["hr-candidates", "case", "restore"],
    mutationFn: () => hrHiringCasesRestoreHiringCase(caseUuid),
    onSuccess: (detail) => answer(caseUuid, detail),
  });
}

/**
 * Re-engage (`POST /hr/hiring-cases/{uuid}/re-engage`) opens a NEW case in
 * Lead from the archived one (`new_case_uuid`) and, with consent, messages the
 * person — the backend picks text or email. `status` is `sent`, `queued`
 * (quiet hours), `skipped` (no consent / address) or `failed`; the caller
 * toasts and opens the new case. The old case gets `reengaged_case_uuid` and
 * leaves the Eligible again group, so the scope refetches.
 */
export function useReengageCaseMutation(caseUuid: string) {
  const answer = useCaseAnswer();
  return useMutation({
    mutationKey: ["hr-candidates", "case", "re-engage"],
    mutationFn: () => hrHiringCasesReengageHiringCase(caseUuid, {}),
    onSuccess: () => answer(caseUuid),
  });
}

/**
 * The error toast of a write on an archived case — Re-engage, Restore,
 * Snooze, Don't resurface. Re-engage's 409 "already has an open hiring case"
 * offers "Open their case" (`open_case_uuid`). A 409 "already re-engaged"
 * offers "Open the new case": the uuid the caller knows
 * (`reengaged_case_uuid`), else the case is read once to find it. Any
 * other failure is `showApiErrorToast`.
 */
export function useArchivedCaseErrorToast() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const { onOpenCandidate } = useEntityDetailUrlOpeners();
  const canReadCase = useCan(PERMISSIONS.HIRING_CASE_READ);

  return useCallback(
    async (
      error: unknown,
      {
        caseUuid,
        fallback,
        newCaseUuid,
      }: { caseUuid: string; fallback: string; newCaseUuid?: string | null },
    ) => {
      const openCase = openCaseUuidOf(error);
      if (openCase) {
        const message = getApiErrorMessage(error, fallback);
        breadcrumb("ui.toast", message, { status: httpStatusOf(error) }, "error");
        showErrorToast(message, {
          action: { label: "Open their case", onClick: () => onOpenCandidate(openCase) },
        });
        return;
      }
      if (!isAlreadyReengagedError(error)) {
        showApiErrorToast(error, fallback);
        return;
      }
      const message = getApiErrorMessage(error, fallback);
      let target = newCaseUuid ?? null;
      if (!target && canReadCase) {
        try {
          const detail = await queryClient.fetchQuery({
            queryKey: hrCandidatesKeys.hiringCase(scopeKey, caseUuid),
            queryFn: () => hrHiringCasesGetHiringCase(caseUuid),
            // A cached read may predate the re-engage: always ask.
            staleTime: 0,
          });
          target = detail.reengaged_case_uuid ?? null;
        } catch (lookupError) {
          // Already reported by the query cache; the toast just goes without its link.
          breadcrumb("ui.toast", "re-engaged case lookup failed", {
            status: httpStatusOf(lookupError),
          });
        }
      }
      breadcrumb("ui.toast", message, { status: httpStatusOf(error) }, "error");
      showErrorToast(
        message,
        target
          ? { action: { label: "Open the new case", onClick: () => onOpenCandidate(target) } }
          : {},
      );
    },
    [queryClient, scopeKey, onOpenCandidate, canReadCase],
  );
}

/** `null` unassigns. */
export function useAssignCaseRecruiterMutation(caseUuid: string) {
  const answer = useCaseAnswer();
  return useMutation({
    mutationKey: ["hr-candidates", "case", "assign"],
    mutationFn: (recruiterUuid: string | null) =>
      hrHiringCasesAssignHiringCaseRecruiter(caseUuid, { recruiter_uuid: recruiterUuid }),
    onSuccess: (detail) => answer(caseUuid, detail),
  });
}
