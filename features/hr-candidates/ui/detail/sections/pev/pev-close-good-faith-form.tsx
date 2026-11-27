"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { PevRequestRead } from "@/shared/api/generated/models";
import { EditTextareaField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { usePevRequestCommand } from "../../../../hooks/use-candidate-pev-actions";
import {
  PEV_CLOSE_GOOD_FAITH_DEFAULTS,
  pevCloseGoodFaithSchema,
  type PevCloseGoodFaithValues,
} from "../../../../lib/pev-close-good-faith.schema";
import { pevCloseExplainer } from "../../../../lib/pev-lines";
import { PevFormDismiss, PevFormSubmit } from "./pev-form-buttons";

/**
 * "Close with good-faith effort" (Figma 5602:84103), under the card's actions
 * on the card surface: the title (14/20) and what closing does (12/18
 * tertiary), "Why you're closing it" (100px), then "Close and record the
 * effort" / "Keep trying".
 */
export function PevCloseGoodFaithForm({
  candidateUuid,
  request,
  firstName,
  onDone,
}: {
  candidateUuid: string;
  request: PevRequestRead;
  firstName: string | null | undefined;
  /** Closes the form — Keep trying, or a recorded close. */
  onDone: () => void;
}) {
  const close = usePevRequestCommand(candidateUuid, request.uuid);
  const form = useForm<PevCloseGoodFaithValues>({
    resolver: zodResolver(pevCloseGoodFaithSchema),
    defaultValues: PEV_CLOSE_GOOD_FAITH_DEFAULTS,
  });

  const submit = form.handleSubmit(async ({ reason }) => {
    try {
      await close.mutateAsync({ command: "close", reason });
      showSuccessToast(`${request.employer_name} closed with a good-faith effort`);
      onDone();
    } catch (error) {
      showApiErrorToast(error, "Could not close the request");
    }
  });

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => void submit(event)}
        aria-label="Close with good-faith effort"
        className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3"
      >
        <div className="flex max-w-150 flex-col">
          <h4 className="text-sm/5 font-medium text-label">Close with good-faith effort</h4>
          <p className="text-xs/4.5 font-medium text-label-tertiary">
            {pevCloseExplainer(request.tries_made ?? 0, firstName)}
          </p>
        </div>
        <div className="flex w-full max-w-150 flex-col gap-1.5">
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Why you’re closing it"
            placeholder="For example: the company closed its Dallas terminal and the listed number no longer answers."
            className="h-25"
          />
          <div className="flex gap-1.5">
            <PevFormSubmit pending={close.isPending} pendingLabel="Closing…">
              Close and record the effort
            </PevFormSubmit>
            <PevFormDismiss onClick={onDone}>Keep trying</PevFormDismiss>
          </div>
        </div>
      </form>
    </Form>
  );
}
