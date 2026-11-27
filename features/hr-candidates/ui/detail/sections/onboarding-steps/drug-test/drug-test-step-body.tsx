"use client";

import { useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconCheckCircle, IconReverseLeft } from "@/shared/ui/icons";

import {
  useCandidateDrugTestQuery,
  useClearDrugTestResultMutation,
} from "../../../../../hooks/use-candidate-drug-test";
import { openSlotDocument } from "../../../../../hooks/use-candidate-document-slot";
import { useCandidateDocumentsGridQuery } from "../../../../../hooks/use-candidate-documents-grid-query";
import {
  describeDrugTest,
  drugTestActions,
  drugTestResultDocumentUuid,
} from "../../../../../lib/drug-test-format";
import { StepBodyBlock } from "../step-body-parts";
import { StepReasonDialog } from "../step-reason-dialog";
import { RecordDrugTestResultDialog } from "./record-drug-test-result-dialog";

/**
 * "View result file" — the DER only: `restricted.file_uuid` is filled for
 * `drug_alcohol_result:read` alone, so for anyone else this never mounts and
 * asks for nothing. The file opens as its DQ document (the restricted
 * `drug_test_result` slot, found in the documents grid) through the 15-minute
 * signed link of `GET /hr/hiring/documents/{uuid}/url`, which checks the
 * slot's permission and logs the view. Hidden until the grid has the file.
 */
const ViewDrugTestResultFile = ({
  candidateUuid,
  fileUuid,
}: {
  candidateUuid: string;
  fileUuid: string;
}) => {
  const { data: grid } = useCandidateDocumentsGridQuery(candidateUuid);
  const documentUuid = drugTestResultDocumentUuid(fileUuid, grid?.tiles);
  if (!documentUuid) return null;
  const open = () =>
    openSlotDocument(documentUuid, "view").catch((error: unknown) =>
      showApiErrorToast(error, "Couldn't open the result file."),
    );
  return (
    <button
      type="button"
      onClick={open}
      className="self-start rounded-sm text-sm/5 font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary"
    >
      View result file
    </button>
  );
};

/**
 * Expanded "Drug test" row (Figma 5450:88386): one note line, then the
 * actions. Everyone with `drug_test:read` sees where the test stands (never
 * the result); the drug and alcohol program contact (`drug_alcohol_result:read`)
 * sees the result and dates, the clinic's file, and gets Record result /
 * Clear result. No test
 * is ordered from here — no provider can be connected yet (`/order` is a 409),
 * so the frame's Reschedule and Accept CDL instead are not drawn.
 */
export const DrugTestStepBody = ({
  candidateUuid,
  readOnly,
}: {
  candidateUuid: string;
  readOnly: boolean;
}) => {
  const canRead = useCan(PERMISSIONS.DRUG_TEST_READ);
  const isDer = useCan(PERMISSIONS.DRUG_ALCOHOL_RESULT_READ);
  const { data: test, isLoading, isError } = useCandidateDrugTestQuery(candidateUuid);
  const clear = useClearDrugTestResultMutation(candidateUuid);
  const [recordOpen, setRecordOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const actions = drugTestActions(test, { isDer, readOnly });
  const fileUuid = test?.restricted?.file_uuid;

  return (
    <>
      <StepBodyBlock className="gap-1">
        {!canRead ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            You don&apos;t have access to the drug test.
          </p>
        ) : isLoading ? (
          <Skeleton className="h-4 w-56" />
        ) : isError ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            Couldn&apos;t load the drug test.
          </p>
        ) : test ? (
          <>
            <p className="text-sm/5 font-medium text-label-tertiary">{describeDrugTest(test)}</p>
            {fileUuid ? (
              <ViewDrugTestResultFile candidateUuid={candidateUuid} fileUuid={fileUuid} />
            ) : null}
          </>
        ) : null}
      </StepBodyBlock>
      {actions.record || actions.clear ? (
        <StepBodyBlock>
          <div className="flex flex-wrap items-start gap-2">
            {actions.record ? (
              <Button className="h-9 gap-1.5 rounded-xl px-3" onClick={() => setRecordOpen(true)}>
                <IconCheckCircle className="size-4" aria-hidden="true" />
                Record result
              </Button>
            ) : null}
            {actions.clear ? (
              <Button
                variant="outline"
                className="h-9 gap-1.5 rounded-xl px-3"
                onClick={() => setClearOpen(true)}
              >
                <IconReverseLeft className="size-4" aria-hidden="true" />
                Clear result
              </Button>
            ) : null}
          </div>
        </StepBodyBlock>
      ) : null}

      <RecordDrugTestResultDialog
        open={recordOpen}
        onOpenChange={setRecordOpen}
        candidateUuid={candidateUuid}
      />
      <StepReasonDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Clear the drug test result"
        description="For a result entered by mistake. The record is kept, and the step reopens."
        minLength={10}
        maxLength={500}
        confirmLabel="Clear result"
        isPending={clear.isPending}
        onConfirm={(reason) =>
          clear.mutate(reason, {
            onSuccess: () => setClearOpen(false),
            onError: (error) => showApiErrorToast(error, "Couldn't clear the drug test result."),
          })
        }
      />
    </>
  );
};
