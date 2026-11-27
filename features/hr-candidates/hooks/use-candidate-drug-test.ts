"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { QueryScope } from "@/shared/api/create-query-keys";
import {
  hrHiringDrugTestClearDrugTestResult,
  hrHiringDrugTestGetDrugTest,
  hrHiringDrugTestRecordDrugTestResult,
  hrHiringDrugTestRecordDrugTestResultWithFile,
} from "@/shared/api/generated/hr-hiring-drug-test/hr-hiring-drug-test";
import type { DrugTestRead, DrugTestResultRequest } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

const drugTestKey = (scopeKey: QueryScope, uuid: string) =>
  hrCandidatesKeys.sub(scopeKey, "drug-test", uuid);

/**
 * The case's drug test (`GET /hr/hiring-cases/{uuid}/drug-test` →
 * `DrugTestRead`): the status everyone may see, and — for the drug and
 * alcohol program contact (DER) only — the result in `restricted`. Off without
 * `drug_test:read`.
 */
export function useCandidateDrugTestQuery(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DRUG_TEST_READ);

  return useQuery({
    queryKey: drugTestKey(scopeKey, candidateUuid),
    queryFn: () => hrHiringDrugTestGetDrugTest(candidateUuid),
    enabled: Boolean(scopeKey) && Boolean(candidateUuid) && canRead,
  });
}

/**
 * After a command: the answer replaces the cached test, and the hiring case
 * (the step moved — done, failed or reopened — and its blockers), the
 * documents grid (the clinic's file joins or leaves the restricted slot —
 * "View result file" looks it up there) and the activity feed refetch.
 */
function useOnDrugTestChanged(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return (test: DrugTestRead) => {
    queryClient.setQueryData(drugTestKey(scopeKey, candidateUuid), test);
    return Promise.all([
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
      }),
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.documentsGrid(scopeKey, candidateUuid),
      }),
      queryClient.invalidateQueries({
        queryKey: hrCandidatesKeys.activity(scopeKey, candidateUuid),
      }),
    ]);
  };
}

/**
 * "Record result" (DER only). With the clinic's file it is one multipart
 * request, `POST …/drug-test/result/upload` (`payload` = the `/result` JSON
 * as a string, `file`): the backend files the document straight on the
 * restricted slot and deletes it again if the result can't be saved. Without
 * a file (a cancelled test) the plain `POST …/drug-test/result`. Negative →
 * step done; positive / refusal → step failed, hire blocked; cancelled → a
 * new test is needed.
 */
export function useRecordDrugTestResultMutation(candidateUuid: string) {
  const onChanged = useOnDrugTestChanged(candidateUuid);

  return useMutation({
    mutationFn: ({
      body,
      file,
    }: {
      body: Omit<DrugTestResultRequest, "file_uuid">;
      file: File | null;
    }) =>
      file
        ? hrHiringDrugTestRecordDrugTestResultWithFile(candidateUuid, {
            payload: JSON.stringify(body),
            file,
          })
        : hrHiringDrugTestRecordDrugTestResult(candidateUuid, { ...body, file_uuid: null }),
    onSuccess: onChanged,
  });
}

/**
 * "Clear result" (DER only, reason ≥ 10): a result entered by mistake. The
 * record stays in the restricted store and the step reopens.
 */
export function useClearDrugTestResultMutation(candidateUuid: string) {
  const onChanged = useOnDrugTestChanged(candidateUuid);

  return useMutation({
    mutationFn: (reason: string) => hrHiringDrugTestClearDrugTestResult(candidateUuid, { reason }),
    onSuccess: onChanged,
  });
}
