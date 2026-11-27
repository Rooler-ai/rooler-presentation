"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { PevRequestRead } from "@/shared/api/generated/models";
import {
  EditSelectField,
  EditTextareaField,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { usePevRequestCommand } from "../../../../hooks/use-candidate-pev-actions";
import {
  PEV_LOG_TRY_DEFAULTS,
  PEV_TRY_CHANNEL_OPTIONS,
  PEV_TRY_RESULT_OPTIONS,
  pevLogTrySchema,
  type PevLogTryInput,
  type PevLogTryValues,
} from "../../../../lib/pev-log-try.schema";
import { PevFormDismiss, PevFormSubmit } from "./pev-form-buttons";

/**
 * "Log a try" (no frame — built on the close form's 5602:84103 geometry):
 * a follow-up made outside Rooler for the good-faith record — a call, a fax
 * sent by hand (there is no fax provider). How (Call by default), how it went
 * (optional) side by side from 512px, what you did (100px), then "Save try" /
 * Cancel. A call logged once the assistant's scheduled call is due fills that
 * try instead of adding one (the backend's rule); the tries list refreshes.
 */
export function PevLogTryForm({
  candidateUuid,
  request,
  onDone,
}: {
  candidateUuid: string;
  request: PevRequestRead;
  /** Closes the form — Cancel, or a saved try. */
  onDone: () => void;
}) {
  const log = usePevRequestCommand(candidateUuid, request.uuid);
  const form = useForm<PevLogTryInput, unknown, PevLogTryValues>({
    resolver: zodResolver(pevLogTrySchema),
    defaultValues: PEV_LOG_TRY_DEFAULTS,
  });

  const submit = form.handleSubmit(async (values) => {
    try {
      await log.mutateAsync({ command: "log", values });
      showSuccessToast(`Try logged for ${request.employer_name}`);
      onDone();
    } catch (error) {
      showApiErrorToast(error, "Could not log the try");
    }
  });

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => void submit(event)}
        aria-label="Log a try"
        className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3"
      >
        <div className="flex max-w-150 flex-col">
          <h4 className="text-sm/5 font-medium text-label">Log a try</h4>
          <p className="text-xs/4.5 font-medium text-label-tertiary">
            A call, fax or letter you made yourself. It goes in the investigation history file as
            part of the good-faith effort.
          </p>
        </div>
        <div className="flex w-full max-w-150 flex-col gap-1.5">
          <div className="grid grid-cols-1 gap-1.5 @lg:grid-cols-2">
            <EditSelectField
              control={form.control}
              name="channel"
              label="How"
              options={PEV_TRY_CHANNEL_OPTIONS}
            />
            <EditSelectField
              control={form.control}
              name="result"
              label="How it went (optional)"
              options={PEV_TRY_RESULT_OPTIONS}
            />
          </div>
          <EditTextareaField
            control={form.control}
            name="note"
            label="What you did"
            placeholder="For example: called the main office, left a voicemail for the safety manager."
            className="h-25"
          />
          <div className="flex gap-1.5">
            <PevFormSubmit pending={log.isPending} pendingLabel="Saving…" className="min-w-25">
              Save try
            </PevFormSubmit>
            <PevFormDismiss onClick={onDone} className="min-w-25">
              Cancel
            </PevFormDismiss>
          </div>
        </div>
      </form>
    </Form>
  );
}
