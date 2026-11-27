"use client";

import { useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringPevCancelPevRequest,
  hrHiringPevClosePevGoodFaith,
  hrHiringPevCreatePevRequest,
  hrHiringPevDownloadInvestigationFile,
  hrHiringPevLogPevAttempt,
  hrHiringPevPreviewPevForm,
  hrHiringPevRecordPevAnswer,
  hrHiringPevSendPevRelease,
  hrHiringPevSendPevRequest,
  hrHiringPevSharePevWithDriver,
  hrHiringPevUpdatePevRequest,
} from "@/shared/api/generated/hr-hiring-pev/hr-hiring-pev";
import type {
  PevAttemptBodyChannel,
  PevAttemptBodyResult,
  PevRequestRead,
  PevRequestUpdate,
  PevTabRead,
} from "@/shared/api/generated/models";
import { saveObjectUrl } from "@/shared/lib/download-file";
import { readBlobErrorBody } from "@/shared/lib";

import { hrCandidatesKeys } from "../api/query-keys";
import { formatPevDatesWorked, type PevAddEmployerValues } from "../lib/pev-add-employer.schema";
import type { PevLogTryValues } from "../lib/pev-log-try.schema";
import { toPevDrugAlcohol, type PevRecordAnswerValues } from "../lib/pev-record-answer.schema";

/**
 * The PEV tab's commands (Figma 5546:80415), all under
 * `/hr/hiring-cases/{uuid}/pev` — the candidate's uuid is its hiring case's.
 * Every write needs `hiring_case:update`; the tab decides who sees them.
 */

/**
 * What a PEV command can change beyond the tab: the `pev` step and its
 * blockers on the hiring case, the Activity feed and the case's tasks — and, for an answer or a
 * fresh investigation file, the DQ grid's `pev_responses` slot.
 */
function usePevRefresh(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useCallback(
    ({ documents = false }: { documents?: boolean } = {}) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.pev(scopeKey, candidateUuid) }),
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
        }),
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.activity(scopeKey, candidateUuid),
        }),
        // Activity merges the case's tasks: an answer that differs opens a review task,
        // a call reminder opens one at the call time (closed by its result or an answer).
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.sub(scopeKey, "tasks", candidateUuid),
        }),
        documents
          ? queryClient.invalidateQueries({
              queryKey: hrCandidatesKeys.documentsGrid(scopeKey, candidateUuid),
            })
          : null,
      ]),
    [queryClient, scopeKey, candidateUuid],
  );
}

/** A file route answers with bytes; a refusal's `detail` arrives as a Blob too. */
async function fetchPdf(request: () => Promise<unknown>): Promise<Blob> {
  try {
    return (await request()) as Blob;
  } catch (error) {
    await readBlobErrorBody(error);
    throw error;
  }
}

/**
 * Save the driver investigation history file — every request, try and
 * written answer as one PDF (the header's download glyph). The route serves
 * the bytes itself (no storage redirect) and files the PDF in the DQ grid's
 * `pev_responses` slot when it changed, so the grid refetches.
 */
export function useDownloadPevInvestigationFile(candidateUuid: string) {
  const refresh = usePevRefresh(candidateUuid);

  return useMutation({
    mutationFn: async (filename: string) => {
      const blob = await fetchPdf(() =>
        hrHiringPevDownloadInvestigationFile(candidateUuid, { responseType: "blob" }),
      );
      const url = URL.createObjectURL(blob);
      try {
        saveObjectUrl(url, filename);
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    onSuccess: () => refresh({ documents: true }),
  });
}

/**
 * "Preview request form": the PDF an employer gets, as it would be sent, in a
 * new tab. The tab is opened before the request so a popup blocker lets it
 * through; it closes again if the request fails. Throws what the request
 * threw; the caller toasts it.
 */
export async function previewPevForm(candidateUuid: string, pevUuid: string) {
  const preview = window.open("", "_blank");
  try {
    const blob = await fetchPdf(() =>
      hrHiringPevPreviewPevForm(candidateUuid, pevUuid, { responseType: "blob" }),
    );
    const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
    if (preview) preview.location.href = url;
    else window.open(url, "_blank", "noopener");
    // The new tab reads the bytes on load; give it time before letting them go.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    preview?.close();
    throw error;
  }
}

/**
 * "Add and send request": the employer the application missed. A
 * DOT-regulated job goes to the driver first — a release naming this employer
 * to sign (49 CFR 40.321(b)) — and the request is emailed by itself once it's
 * signed. The answer's `send_problem` says why the release couldn't go; the
 * employer is added either way.
 */
export function useAddPevEmployerMutation(candidateUuid: string) {
  const refresh = usePevRefresh(candidateUuid);

  return useMutation({
    mutationFn: (values: PevAddEmployerValues) =>
      hrHiringPevCreatePevRequest(candidateUuid, {
        employer_name: values.employer_name,
        contact_email: values.contact_email,
        contact_phone: values.contact_phone || null,
        dates_text: formatPevDatesWorked(values.dates_worked) || null,
        dot_regulated: true,
      }),
    onSuccess: () => refresh(),
  });
}

/** One employer's commands — each answers with the request as it now stands. */
export type PevRequestCommand =
  /**
   * "Schedule a call reminder" — a scheduled call try for the next weekday 10:00 AM,
   * the employer's time (`pending_call`), and a recruiter task at that time — closed
   * when the result is logged or an answer arrives. Nothing dials: a person calls.
   * One pending call at a time: the backend's refusal names when it's set for.
   */
  | { command: "call" }
  /** "Log a try" — a follow-up made outside Rooler. */
  | { command: "log"; values: PevLogTryValues }
  /** "Save answer" — also a late answer after a good-faith close. */
  | { command: "answer"; values: PevRecordAnswerValues }
  /** "Close and record the effort". */
  | { command: "close"; reason: string }
  /** "Cancel request" — not a DOT employer after all, a duplicate. */
  | { command: "cancel"; reason: string }
  /** "Send release" — the driver signs a release naming this employer; the request follows. */
  | { command: "release" }
  /** "Send request" — email the form to the safety contact (a release naming them is signed). */
  | { command: "send" }
  /**
   * "Edit contact details" — only the fields that changed. A new email on a
   * request already sent sends it again there (a new link, the old one revoked).
   */
  | { command: "update"; body: PevRequestUpdate };

const runPevCommand = async (
  caseUuid: string,
  pevUuid: string,
  cmd: PevRequestCommand,
): Promise<PevRequestRead> => {
  switch (cmd.command) {
    case "call":
      return hrHiringPevLogPevAttempt(caseUuid, pevUuid, { channel: "call", by: "assistant" });
    case "log":
      return hrHiringPevLogPevAttempt(caseUuid, pevUuid, {
        // The schema keeps both to the backend's values ("" = no result).
        channel: cmd.values.channel as PevAttemptBodyChannel,
        by: "user",
        note: cmd.values.note,
        result: (cmd.values.result || null) as PevAttemptBodyResult,
      });
    case "answer": {
      const { values } = cmd;
      const drugAlcohol = toPevDrugAlcohol(values.drug_alcohol);
      return hrHiringPevRecordPevAnswer(caseUuid, pevUuid, {
        dates_confirmed: values.dates_confirmed,
        accidents_reported: values.accidents_reported,
        notes: values.notes || null,
        position_confirmed: values.position_confirmed || null,
        answered_by: values.answered_by || null,
        file: values.file,
        // Only on a job under another DOT agency, for the drug and alcohol program contact.
        ...(drugAlcohol ? { drug_alcohol: JSON.stringify(drugAlcohol) } : {}),
      });
    }
    case "close":
      return hrHiringPevClosePevGoodFaith(caseUuid, pevUuid, { reason: cmd.reason });
    case "cancel":
      return hrHiringPevCancelPevRequest(caseUuid, pevUuid, { note: cmd.reason });
    case "release":
      return (await hrHiringPevSendPevRelease(caseUuid, pevUuid)).request;
    case "send":
      return hrHiringPevSendPevRequest(caseUuid, pevUuid, { channel: "email" });
    case "update":
      return hrHiringPevUpdatePevRequest(caseUuid, pevUuid, cmd.body);
  }
};

/**
 * One employer card's commands. The answer replaces the request in the tab's
 * cache at once (a scheduled call joins the tries, a closed request shows its
 * strip); then the tab, the hiring case and Activity refetch — and the DQ
 * grid after an answer, which files the written answer. The caller toasts.
 */
export function usePevRequestCommand(candidateUuid: string, pevUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refresh = usePevRefresh(candidateUuid);

  return useMutation({
    mutationFn: (cmd: PevRequestCommand) => runPevCommand(candidateUuid, pevUuid, cmd),
    onSuccess: (request, cmd) => {
      queryClient.setQueryData<PevTabRead>(hrCandidatesKeys.pev(scopeKey, candidateUuid), (tab) =>
        tab
          ? { ...tab, requests: tab.requests.map((r) => (r.uuid === request.uuid ? request : r)) }
          : tab,
      );
      return refresh({ documents: cmd.command === "answer" });
    },
  });
}

/**
 * "Send … the answers": a link to what previous employers answered, by text
 * (email without a phone), once per new answer set (49 CFR 391.23(i)).
 */
export function useSharePevWithDriverMutation(candidateUuid: string) {
  const refresh = usePevRefresh(candidateUuid);

  return useMutation({
    mutationFn: () => hrHiringPevSharePevWithDriver(candidateUuid),
    onSuccess: () => refresh(),
  });
}
