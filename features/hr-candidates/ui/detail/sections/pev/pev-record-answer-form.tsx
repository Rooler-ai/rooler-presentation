"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { PevRequestRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks/use-upload-files";
import { cn } from "@/shared/lib/cn";
import {
  EditSelectField,
  EditTextareaField,
  EditTextField,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { IconFile06 } from "@/shared/ui/icons";

import { usePevRequestCommand } from "../../../../hooks/use-candidate-pev-actions";
import {
  PEV_ANSWER_FILE_ACCEPT,
  PEV_DA_QUESTIONS,
  PEV_DRUG_ALCOHOL_DEFAULTS,
  PEV_RECORD_ANSWER_DEFAULTS,
  PEV_YES_NO_OPTIONS,
  pevRecordAnswerSchemaFor,
  type PevRecordAnswerInput,
  type PevRecordAnswerValues,
} from "../../../../lib/pev-record-answer.schema";
import { PevFormDismiss, PevFormSubmit } from "./pev-form-buttons";

/**
 * "Record their answer" (Figma 5602:83965), under the card's actions on the
 * card surface: the title (16/22), Dates they confirmed and Accidents reported
 * side by side, then Position and Answered by (optional — the backend checks
 * the position against the application), Notes (100px), their written answer — a dashed picker, then
 * the picked file's row — and Save answer / Cancel.
 *
 * A job under another DOT agency (`dot_testing_inquiry`) also answers the
 * 49 CFR 40.25(b) questions — the backend refuses its answer without them.
 * The card opens the form there only for the drug and alcohol program
 * contact (`drug_alcohol_result:read`).
 */
export function PevRecordAnswerForm({
  candidateUuid,
  request,
  onSaved,
  onDone,
}: {
  candidateUuid: string;
  request: PevRequestRead;
  /** The answer is on file — the card then shows what was entered. */
  onSaved?: () => void;
  /** Closes the form — Cancel, or a saved answer. */
  onDone: () => void;
}) {
  const record = usePevRequestCommand(candidateUuid, request.uuid);
  const needsDrugAlcohol = request.dot_testing_inquiry;
  const form = useForm<PevRecordAnswerInput, unknown, PevRecordAnswerValues>({
    resolver: zodResolver(pevRecordAnswerSchemaFor(needsDrugAlcohol)),
    defaultValues: needsDrugAlcohol
      ? { ...PEV_RECORD_ANSWER_DEFAULTS, drug_alcohol: PEV_DRUG_ALCOHOL_DEFAULTS }
      : PEV_RECORD_ANSWER_DEFAULTS,
  });
  const drugAlcohol = form.watch("drug_alcohol");
  const violation = PEV_DA_QUESTIONS.some(({ key }) => drugAlcohol?.[key] === "yes");

  // The schema checks the file with the backend's sentences, so the picker
  // only filters the dialog (`accept` on the input, not on the hook).
  const files = useUploadFiles({
    multiple: false,
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      form.setValue("file", file instanceof File ? file : null, {
        shouldDirty: true,
        shouldValidate: form.formState.isSubmitted,
      });
    },
  });
  const picked = form.watch("file");

  const submit = form.handleSubmit(async (values) => {
    // Before the request: its answer lands in the cache with the response, and
    // the section must already keep the card here (the strip, not the answered
    // card). Harmless if it fails — the section looks only once there's an answer.
    onSaved?.();
    try {
      await record.mutateAsync({ command: "answer", values });
      showSuccessToast(`Answer from ${request.employer_name} recorded`);
      onDone();
    } catch (error) {
      showApiErrorToast(error, "Could not save the answer");
    }
  });

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => void submit(event)}
        aria-label="Record their answer"
        className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3"
      >
        <h4 className="text-base/5.5 font-medium text-label">Record their answer</h4>
        <div className="flex w-full max-w-150 flex-col gap-1.5">
          <div className="grid grid-cols-1 gap-1.5 @lg:grid-cols-2">
            <EditTextField
              control={form.control}
              name="dates_confirmed"
              label="Dates they confirmed"
              placeholder={request.employment_period || "Jan 2024 – Mar 2024"}
            />
            <EditTextField
              control={form.control}
              name="accidents_reported"
              label="Accidents reported (last 3 years)"
              placeholder="0 if none"
              inputMode="numeric"
              sanitize={(raw) => raw.replace(/\D/g, "")}
            />
          </div>
          <div className="grid grid-cols-1 gap-1.5 @lg:grid-cols-2">
            <EditTextField
              control={form.control}
              name="position_confirmed"
              label="Position (optional)"
              placeholder={request.position_claimed || "Company driver"}
            />
            <EditTextField
              control={form.control}
              name="answered_by"
              label="Answered by (optional)"
              placeholder="Name, title"
            />
          </div>
          <EditTextareaField
            control={form.control}
            name="notes"
            label="Notes (optional)"
            placeholder="How they answered, anything else they said"
            className="h-25"
          />
          {needsDrugAlcohol ? (
            <fieldset className="flex flex-col gap-1.5">
              <legend className="pb-1.5 text-sm/5 font-medium text-label">
                Drug and alcohol history, last 3 years (49 CFR 40.25)
              </legend>
              <div className="grid grid-cols-1 gap-1.5 @lg:grid-cols-2">
                {PEV_DA_QUESTIONS.map(({ key, label }) => (
                  <EditSelectField
                    key={key}
                    control={form.control}
                    name={`drug_alcohol.${key}`}
                    label={label}
                    options={PEV_YES_NO_OPTIONS}
                  />
                ))}
                {violation ? (
                  <EditSelectField
                    control={form.control}
                    name="drug_alcohol.return_to_duty_completed"
                    label="Return-to-duty completed"
                    options={PEV_YES_NO_OPTIONS}
                  />
                ) : null}
              </div>
              <EditTextareaField
                control={form.control}
                name="drug_alcohol.details"
                label="Details (optional)"
                placeholder="Dates, the program, anything else they said"
                className="h-25"
              />
            </fieldset>
          ) : null}
          <FormField
            control={form.control}
            name="file"
            render={() => (
              <FormItem className="flex flex-col gap-1.5">
                {/* Outside the zone: the dialog's programmatic click must not bubble back into it. */}
                <input
                  {...files.actions.getInputProps({ accept: PEV_ANSWER_FILE_ACCEPT })}
                  className="sr-only"
                  tabIndex={-1}
                />
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Attach their written answer"
                  onClick={files.actions.openFileDialog}
                  onKeyDown={files.handleDropZoneKeyDown}
                  onDragEnter={files.actions.handleDragEnter}
                  onDragLeave={files.actions.handleDragLeave}
                  onDragOver={files.actions.handleDragOver}
                  onDrop={files.actions.handleDrop}
                  className={cn(
                    "flex h-12.5 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-label-quaternary bg-surface px-3 text-sm/5 font-medium text-label outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-primary",
                    files.state.isDragging && "border-primary bg-surface-secondary",
                  )}
                >
                  <IconFile06 className="size-5 shrink-0" aria-hidden="true" />
                  Their written answer
                </div>
                {picked instanceof File ? (
                  <div className="flex h-12.5 min-w-0 items-center gap-2 rounded-xl border border-label-quaternary bg-surface px-3 text-sm/5 font-medium text-label">
                    <IconFile06 className="size-5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{picked.name}</span>
                  </div>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex gap-1.5">
          {/* 100px each in the frame; "Save answer" needs a few more in the browser's font. */}
          <PevFormSubmit pending={record.isPending} pendingLabel="Saving…" className="min-w-25">
            Save answer
          </PevFormSubmit>
          <PevFormDismiss onClick={onDone} className="min-w-25">
            Cancel
          </PevFormDismiss>
        </div>
      </form>
    </Form>
  );
}
