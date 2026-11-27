"use client";

import { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { toIsoDate } from "@/shared/lib/format";
import { useUploadFiles } from "@/shared/hooks";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  FormModal,
  UploadDropzone,
  showApiErrorToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconShare01 } from "@/shared/ui/icons";

import { useRecordDrugTestResultMutation } from "../../../../../hooks/use-candidate-drug-test";
import { DRUG_TEST_RESULT_OPTIONS } from "../../../../../lib/drug-test-format";
import {
  DRUG_TEST_RESULT_FORM_DEFAULTS,
  drugTestResultFormSchema,
  drugTestResultNeedsFile,
  toDrugTestResultRequest,
  type DrugTestResultFormValues,
} from "../../../../../lib/drug-test-result-form.schema";

/** What the clinic's document may be — the hiring documents' own limits. */
const ACCEPT = "application/pdf,image/jpeg,image/png";
const MAX_SIZE = 20 * 1024 * 1024;

export interface RecordDrugTestResultDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidateUuid: string;
}

/**
 * "Record result" (DER only): the result from the clinic, the collection and
 * MRO verification dates, and the clinic's document — sent with the result
 * in one request, filed straight on the restricted slot. The document is
 * required unless the test was cancelled; the collection date unless the
 * driver refused. 660px, as every file-upload modal.
 */
export function RecordDrugTestResultDialog({
  open,
  onOpenChange,
  candidateUuid,
}: RecordDrugTestResultDialogProps) {
  const record = useRecordDrugTestResultMutation(candidateUuid);
  const today = toIsoDate(new Date());

  const form = useForm<DrugTestResultFormValues>({
    resolver: zodResolver(
      drugTestResultFormSchema(today),
    ) as unknown as Resolver<DrugTestResultFormValues>,
    defaultValues: DRUG_TEST_RESULT_FORM_DEFAULTS,
  });
  const files = useUploadFiles({ multiple: false, accept: ACCEPT, maxSize: MAX_SIZE });
  const pickedFile = files.getValidFiles()[0] ?? null;
  const { clearFiles } = files.actions;

  // A fresh form each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    form.reset(DRUG_TEST_RESULT_FORM_DEFAULTS);
    clearFiles();
  }, [open, form, clearFiles]);

  const result = useWatch({ control: form.control, name: "result" });
  const needsFile = drugTestResultNeedsFile(result);

  const onSubmit = form.handleSubmit((values) => {
    if (needsFile && !pickedFile) return;
    record.mutate(
      { body: toDrugTestResultRequest(values), file: needsFile ? pickedFile : null },
      {
        onSuccess: () => onOpenChange(false),
        onError: (error) => showApiErrorToast(error, "Couldn't record the drug test result."),
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!record.isPending) onOpenChange(next);
      }}
      title="Record result"
      size="md"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-20 rounded-xl border-line shadow-none"
            disabled={record.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 min-w-20 gap-1.5 rounded-xl px-4 shadow-none"
            disabled={record.isPending || (needsFile && !pickedFile)}
            onClick={() => void onSubmit()}
          >
            {record.isPending ? <Spinner className="size-4" /> : null}
            Record result
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          <EditSelectField
            control={form.control}
            name="result"
            label="Result"
            options={DRUG_TEST_RESULT_OPTIONS}
            disabled={record.isPending}
            required
          />
          <EditFieldRow>
            <EditDateField
              control={form.control}
              name="collected_on"
              label="Collected on"
              max={today}
              disabled={record.isPending}
              required={result !== "refusal"}
            />
            <EditDateField
              control={form.control}
              name="mro_verified_on"
              label="MRO verified on"
              max={today}
              disabled={record.isPending}
            />
          </EditFieldRow>
          {needsFile ? (
            <UploadDropzone
              files={files}
              title="Drag and drop the clinic's result here, or click to browse"
              caption="PDF, JPG or PNG"
              captionClassName="leading-5 text-label-tertiary"
              icon={
                <IconShare01 className="mb-2.5 size-8 text-label-secondary" aria-hidden="true" />
              }
              zoneClassName="h-45 border-label-quaternary bg-surface-card"
              disabled={record.isPending}
            />
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
