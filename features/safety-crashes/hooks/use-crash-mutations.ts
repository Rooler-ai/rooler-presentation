"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { safetyKeys, type SafetyKeyRoot } from "@/entities/safety";
import {
  crashesAcknowledgeCrashPage,
  crashesAddCrashFile,
  crashesAnswerCrashSecondDriverDuty,
  crashesAnswerCrashTicket,
  crashesCorrectPostAccidentTest,
  crashesRecordPostAccidentTest,
  crashesReportCrash,
  crashesUpdateCompanyCrash,
} from "@/shared/api/generated/crashes/crashes";
import { fileManagementDeleteFilePermanently } from "@/shared/api/generated/file-management/file-management";
import {
  inspectionsCreateCrashDataqsDraft,
  inspectionsResolveInspectionMatch,
} from "@/shared/api/generated/inspections/inspections";
import type {
  BodyCrashesAddCrashFileKind,
  CrashCreate,
  CrashDetail,
  CrashSecondDriverDuty,
  CrashTestCorrection,
  CrashUpdate,
  MatchResolve,
  PostAccidentTestUpdate,
  TicketAnswer,
} from "@/shared/api/generated/models";
import { safetyDisputesDismissDisputeCandidate } from "@/shared/api/generated/safety-disputes/safety-disputes";

import { createQueryKeys } from "@/shared/api/create-query-keys";

import { crashKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * After a write: the crashes root (list, register, details, summary cards)
 * and the tab badges refetch — realtime is off on the backend for now — plus
 * any other area the write moves (a police report fills the dispute draft, a
 * DataQs draft opens a dispute, a resolved match is an inspection-matches card).
 */
function useInvalidateCrashes() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return (also: SafetyKeyRoot[] = []) =>
    Promise.all(
      [crashKeys.root(scopeKey), safetyKeys.summary(scopeKey)]
        .concat(also.map((root) => safetyKeys.area(scopeKey, root)))
        .map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
}

/** Seeds a crash's detail cache from a write that returns the fresh `CrashDetail`. */
function useSetCrashDetail() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return (crash: CrashDetail) =>
    queryClient.setQueryData(crashKeys.detail(scopeKey, crash.uuid), crash);
}

/**
 * "Save the crash" / "Save as an incident" (`POST /safety/crashes`). The
 * caller shows the server's `toast` and puts a 422 `detail` in the form.
 */
export function useReportCrashMutation() {
  const invalidate = useInvalidateCrashes();
  const setDetail = useSetCrashDetail();
  return useMutation({
    mutationKey: ["safety", "crashes", "report"],
    mutationFn: (body: CrashCreate) => crashesReportCrash(body),
    onSuccess: (saved) => {
      setDetail(saved.crash);
      // Not awaited: the list is paged as it scrolls, and refetching every
      // loaded page would hold "Saving…" while the dialog moves on to the
      // crash page (its detail is seeded above).
      void invalidate();
    },
  });
}

/** Edit the crash or link / unlink its driver and units (`PATCH /safety/crashes/{uuid}`). */
export function useUpdateCrashMutation(crashUuid: string) {
  const invalidate = useInvalidateCrashes();
  const setDetail = useSetCrashDetail();
  return useMutation({
    mutationKey: ["safety", "crashes", "update"],
    mutationFn: (body: CrashUpdate) => crashesUpdateCompanyCrash(crashUuid, body),
    onSuccess: (crash) => {
      setDetail(crash);
      // The crash file page edits the crash too: its title, line and place follow the crash.
      return invalidate(["incident_files"]);
    },
  });
}

/** Record a post-accident test as done or not done. */
export function useRecordPostAccidentTestMutation(crashUuid: string) {
  const invalidate = useInvalidateCrashes();
  return useMutation({
    mutationKey: ["safety", "crashes", "record-test"],
    mutationFn: ({ testUuid, body }: { testUuid: string; body: PostAccidentTestUpdate }) =>
      crashesRecordPostAccidentTest(crashUuid, testUuid, body),
    onSuccess: () => invalidate(),
  });
}

/**
 * Correct a recorded test, with why (`POST …/post-accident-tests/{uuid}/correction`,
 * handoff 41 item 9).
 */
export function useCorrectPostAccidentTestMutation(crashUuid: string) {
  const invalidate = useInvalidateCrashes();
  return useMutation({
    mutationKey: ["safety", "crashes", "correct-test"],
    mutationFn: ({ testUuid, body }: { testUuid: string; body: CrashTestCorrection }) =>
      crashesCorrectPostAccidentTest(crashUuid, testUuid, body),
    onSuccess: () => invalidate(),
  });
}

/**
 * A team crash after a death: was the second driver driving, on duty, in the
 * sleeper berth or off duty (`PUT …/second-driver-duty`, handoff 41 item 16)?
 */
export function useAnswerSecondDriverDutyMutation(crashUuid: string) {
  const invalidate = useInvalidateCrashes();
  const setDetail = useSetCrashDetail();
  return useMutation({
    mutationKey: ["safety", "crashes", "second-driver-duty"],
    mutationFn: (body: CrashSecondDriverDuty) =>
      crashesAnswerCrashSecondDriverDuty(crashUuid, body),
    onSuccess: (crash) => {
      setDetail(crash);
      return invalidate();
    },
  });
}

/**
 * "Was the driver ticketed?" (`PATCH …/ticket`): per driver on a team crash
 * (`driver_uuid`), with when the ticket was issued (`cited_at` /
 * `cited_within_8h`) in the same request — the same answer sent twice is a no-op.
 */
export function useAnswerCrashTicketMutation(crashUuid: string) {
  const invalidate = useInvalidateCrashes();
  const setDetail = useSetCrashDetail();
  return useMutation({
    mutationKey: ["safety", "crashes", "ticket"],
    mutationFn: (body: TicketAnswer) => crashesAnswerCrashTicket(crashUuid, body),
    onSuccess: (crash) => {
      setDetail(crash);
      return invalidate();
    },
  });
}

/**
 * Attach a file to a crash. A police report also fills the open dispute
 * draft's slot, so the disputes area refetches too.
 */
/** The Documents tiles' root (`features/files` keys), rebuilt here: no feature → feature import. */
const filesRoot = createQueryKeys("files");

export function useAddCrashFileMutation() {
  const invalidate = useInvalidateCrashes();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety", "crashes", "add-file"],
    mutationFn: ({
      crashUuid,
      kind,
      file,
    }: {
      crashUuid: string;
      kind: BodyCrashesAddCrashFileKind;
      file: File;
    }) => crashesAddCrashFile(crashUuid, { kind, file }),
    // The crash file lists the crash's files as its records; the Documents tiles show them.
    onSuccess: (_file, { kind }) => {
      void queryClient.invalidateQueries({ queryKey: filesRoot.all(scopeKey) });
      return invalidate(
        kind === "police_report" ? ["disputes", "incident_files"] : ["incident_files"],
      );
    },
  });
}

/**
 * Delete one of the crash's files (Documents; the file manager's delete —
 * `file:delete`). The backend refuses it while the crash file is on legal hold.
 */
export function useDeleteCrashFileMutation() {
  const invalidate = useInvalidateCrashes();
  return useMutation({
    mutationKey: ["safety", "crashes", "delete-file"],
    mutationFn: (fileUuid: string) => fileManagementDeleteFilePermanently(fileUuid),
    onSuccess: () => invalidate(["incident_files"]),
  });
}

/**
 * The DER says "on it" (`POST …/pages/{page_uuid}/acknowledge`). No generic
 * error toast: a 404 means the page isn't the caller's, which the crash page
 * shows quietly.
 */
export function useAcknowledgeCrashPageMutation(crashUuid: string) {
  const invalidate = useInvalidateCrashes();
  return useMutation({
    mutationKey: ["safety", "crashes", "acknowledge-page"],
    mutationFn: (pageUuid: string) => crashesAcknowledgeCrashPage(crashUuid, pageUuid),
    onSuccess: () => invalidate(),
  });
}

/** "Don't file" on a crash candidate (`POST /safety/disputes/candidates/{uuid}/dismiss`). */
export function useDismissCrashCandidateMutation() {
  const invalidate = useInvalidateCrashes();
  return useMutation({
    mutationKey: ["safety", "crashes", "dismiss-candidate"],
    mutationFn: ({ candidateUuid, reason }: { candidateUuid: string; reason?: string | null }) =>
      safetyDisputesDismissDisputeCandidate(candidateUuid, reason ? { reason } : null),
    onSuccess: () => invalidate(["disputes"]),
  });
}

/** "Prepare the request": opens or redrafts the crash's preventability dispute. */
export function useCreateCrashDataqsDraftMutation() {
  const invalidate = useInvalidateCrashes();
  return useMutation({
    mutationKey: ["safety", "crashes", "dataqs-draft"],
    mutationFn: (crashUuid: string) => inspectionsCreateCrashDataqsDraft(crashUuid, null),
    onSuccess: () => invalidate(["disputes"]),
  });
}

/** "Needs a person": link the crash to one of the drivers the evidence points at. */
export function useResolveCrashMatchMutation() {
  const invalidate = useInvalidateCrashes();
  return useMutation({
    mutationKey: ["safety", "crashes", "resolve-match"],
    mutationFn: ({ matchUuid, body }: { matchUuid: string; body: MatchResolve }) =>
      inspectionsResolveInspectionMatch(matchUuid, body),
    onSuccess: () => invalidate(["inspections"]),
  });
}
