"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringScreeningAskAiAgain,
  hrHiringScreeningDecide,
  hrHiringScreeningOrderCheck,
  hrHiringScreeningOverride,
  hrHiringScreeningRecordResultWithFile,
  hrHiringScreeningRefreshClearinghouse,
  hrHiringScreeningRemindClearinghouse,
  hrHiringScreeningReportUrl,
  hrHiringScreeningUndoDecision,
} from "@/shared/api/generated/hr-hiring-screening/hr-hiring-screening";
import type {
  AppHrHiringSchemasScreeningCheckRead,
  AppHrHiringSchemasScreeningReminderRead,
  DecideRequestDecision,
  DecisionRead,
  OrderRequestReason,
  RecordResultRequest,
  RefreshRead,
  ReviewRunRead,
} from "@/shared/api/generated/models";

import { hrCandidatesKeys } from "../api/query-keys";
import { candidateScreeningKey } from "./use-candidate-screening-query";

/**
 * A Screening board command (docs/guides/hr/06-screening-checks.md). The
 * case-level ones take the check type; the rest the check's uuid (a card
 * with `uuid: null` has nothing to decide on).
 */
export type ScreeningCommand =
  | { command: "order"; checkType: string; reason: OrderRequestReason }
  | { command: "remind" }
  | { command: "refresh" }
  | { command: "ai_review"; checkUuid: string }
  | {
      command: "decide";
      checkUuid: string;
      decision: DecideRequestDecision;
      aiReviewUuid: string;
      note?: string;
    }
  | { command: "override"; checkUuid: string; reason: string }
  | { command: "undo"; checkUuid: string };

/** What a command answers: the card (order), the reminder, the status check, a review run or a decision. */
export type ScreeningAnswer =
  | AppHrHiringSchemasScreeningCheckRead
  | AppHrHiringSchemasScreeningReminderRead
  | RefreshRead
  | ReviewRunRead
  | DecisionRead;

const runScreeningCommand = (caseUuid: string, cmd: ScreeningCommand): Promise<ScreeningAnswer> => {
  switch (cmd.command) {
    case "order":
      return hrHiringScreeningOrderCheck(caseUuid, cmd.checkType, { reason: cmd.reason });
    case "remind":
      return hrHiringScreeningRemindClearinghouse(caseUuid);
    case "refresh":
      return hrHiringScreeningRefreshClearinghouse(caseUuid);
    case "ai_review":
      return hrHiringScreeningAskAiAgain(cmd.checkUuid);
    case "decide":
      return hrHiringScreeningDecide(cmd.checkUuid, {
        decision: cmd.decision,
        ai_review_uuid: cmd.aiReviewUuid,
        note: cmd.note || null,
      });
    case "override":
      return hrHiringScreeningOverride(cmd.checkUuid, { reason: cmd.reason });
    case "undo":
      return hrHiringScreeningUndoDecision(cmd.checkUuid);
  }
};

/**
 * After a command the board and the hiring case refetch: a check moves its
 * child step, the step's roll-up and the blockers ("What we are waiting on").
 */
function useRefreshScreening(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: candidateScreeningKey(scopeKey, candidateUuid) }),
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
      }),
    ]);
}

/**
 * Order / Re-run / Send reminder / Check status / Ask AI again / Confirm pass /
 * Mark as fail / Override / Undo on the candidate's screening. The caller
 * decides what the user sees (`showApiErrorToast` — a 409 names the rule that
 * refused, a 429 the wait).
 */
export function useScreeningCommandMutation(candidateUuid: string) {
  const refresh = useRefreshScreening(candidateUuid);

  return useMutation({
    mutationFn: (cmd: ScreeningCommand) => runScreeningCommand(candidateUuid, cmd),
    onSettled: refresh,
  });
}

/**
 * "Record result": one multipart request, `POST …/screening/{type}/result/upload`
 * — `payload` is the `/result` JSON (without `file_uuid`) as a string, `file`
 * the report. The backend stores the report on the case, files it and runs the
 * review in the same request (so it can take a few seconds), and deletes the
 * report again if the result can't be saved. Answers `ReviewRunRead`.
 */
export function useRecordScreeningResultMutation(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refresh = useRefreshScreening(candidateUuid);

  return useMutation({
    mutationFn: ({
      checkType,
      file,
      request,
    }: {
      checkType: string;
      file: File;
      request: Omit<RecordResultRequest, "file_uuid">;
    }) =>
      hrHiringScreeningRecordResultWithFile(candidateUuid, checkType, {
        payload: JSON.stringify(request),
        file,
      }),
    onSuccess: () =>
      // The report is filed into its qualification-file slot too.
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.documentsGrid(scopeKey, candidateUuid),
      }),
    // A refused post (409 on a rule) may mean the board moved under the user.
    onSettled: refresh,
  });
}

/**
 * "View source report": a 5-minute signed link (`screening_report:read`; the
 * view is audited), opened in a new tab. Call it straight from the click — the
 * tab is opened before the await so the browser does not block it as a
 * popup. Throws what the link request threw; the caller toasts it.
 */
export async function openScreeningReport(checkUuid: string) {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  try {
    const { url } = await hrHiringScreeningReportUrl(checkUuid);
    if (tab) tab.location.href = url;
  } catch (error) {
    tab?.close();
    throw error;
  }
}
