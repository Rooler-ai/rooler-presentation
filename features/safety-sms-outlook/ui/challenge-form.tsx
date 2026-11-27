"use client";

import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ChallengeReason } from "@/shared/api/generated/models";
import { getApiErrorMessage, logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { EditTextareaField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useChallengeViolationMutation } from "../hooks/use-sms-record";
import { challengeRequest, type PointsTableRow } from "../lib/record-display";
import {
  CHALLENGE_FORM_DEFAULTS,
  challengeFormSchema,
  type ChallengeFormValues,
} from "../model/record-forms";

/**
 * The row's inline "Challenge in DataQs": a reason pill (the server's
 * `challenge_reasons`), the reviewer's note, Submit / Cancel. Submitting opens
 * a dispute (`POST /safety/disputes`) — Rooler drafts the DataQs request, staff
 * file it — so the row then shows the dispute chip.
 */
export function ChallengeForm({
  row,
  reasons,
  onDone,
}: {
  row: PointsTableRow;
  reasons: readonly ChallengeReason[];
  onDone: () => void;
}) {
  const challenge = useChallengeViolationMutation();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<ChallengeFormValues>({
    resolver: zodResolver(challengeFormSchema) as unknown as Resolver<ChallengeFormValues>,
    defaultValues: CHALLENGE_FORM_DEFAULTS,
  });
  const grounds = form.watch("grounds");
  const groundsError = form.formState.errors.grounds?.message;

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await challenge.mutateAsync(challengeRequest(row, values.grounds, values.note));
      onDone();
    } catch (error) {
      // HTTP failures are already reported; 409 / 422 carry the server's sentence.
      logger.captureException(error, { source: "sms-record/challenge-violation" });
      setServerError(getApiErrorMessage(error, "Couldn’t open the dispute."));
    }
  });

  return (
    <Form {...form}>
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col gap-3 rounded-xl border border-line bg-surface-secondary p-4"
      >
        <span className="text-sm/5 font-medium text-label">
          Why should this violation be reviewed?
        </span>
        <div role="group" aria-label="Reason" className="flex flex-wrap gap-2">
          {reasons.map((reason) => {
            const on = grounds === reason.grounds;
            return (
              <button
                key={reason.grounds}
                type="button"
                aria-pressed={on}
                onClick={() => form.setValue("grounds", reason.grounds, { shouldValidate: true })}
                className={cn(
                  "h-8 cursor-pointer rounded-full border px-3 text-[13px]/5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on
                    ? "border-accent-violet bg-accent-violet/10 text-label"
                    : "border-line bg-surface text-label-secondary hover:text-label",
                )}
              >
                {reason.label}
              </button>
            );
          })}
        </div>
        {groundsError ? (
          <p role="alert" className="text-[13px]/5 text-accent-red">
            {groundsError}
          </p>
        ) : null}
        <EditTextareaField
          control={form.control}
          name="note"
          label="Note for the reviewer"
          placeholder="For example: the court dismissed the citation on Sep 30. Order attached."
          className="h-[88px]"
        />
        {serverError ? (
          <p role="alert" className="text-[13px]/5 text-accent-red">
            {serverError}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs/4 text-label-tertiary">
            Opens a dispute and drafts the Request for Data Review
            {row.reportNumber ? ` for report ${row.reportNumber}` : ""}. Attach court orders or
            repair records on the dispute before filing.
          </span>
          <span className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onDone}
              disabled={challenge.isPending}
              data-form-cancel
            >
              Cancel
            </Button>
            <Button type="submit" disabled={challenge.isPending}>
              {challenge.isPending ? <Spinner className="size-4" /> : null}
              Open dispute
            </Button>
          </span>
        </div>
      </form>
    </Form>
  );
}
