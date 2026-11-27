"use client";

import { useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { PublicNoticePage } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { ConfirmDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconCheckCircle } from "@/shared/ui/icons";

import { DISPUTE_NOTE_MAX, disputeSchema, type DisputeValues } from "../model/adverse-action";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * "Dispute the report" (`POST …/dispute`, pre-adverse notice inside the waiting
 * period): an optional note, a confirm, then the page comes back with the clock
 * paused and the card turns into the confirmation.
 */
export function AdverseActionDisputeForm({
  company,
  isPending,
  onSend,
}: {
  company: string;
  isPending: boolean;
  onSend: (values: DisputeValues, onDone: () => void) => void;
}) {
  const noteId = useId();
  const [confirming, setConfirming] = useState<DisputeValues | null>(null);
  const form = useForm<DisputeValues>({
    resolver: zodResolver(disputeSchema),
    defaultValues: { note: "" },
  });
  const noteError = form.formState.errors.note?.message;

  return (
    <PublicCard className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base leading-5.5 font-semibold text-label md:text-xl md:leading-6.5">
          Dispute the report
        </h2>
        <p className="text-[13px] leading-4.5 font-medium text-label-tertiary md:text-sm md:leading-5">
          Let {company} know that you dispute what the report says.
        </p>
      </div>

      <form
        noValidate
        onSubmit={form.handleSubmit((values) => setConfirming(values))}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor={noteId} className="text-sm font-medium text-label-secondary">
            What is wrong or missing in the report?
            <span className="text-label-tertiary"> · Optional</span>
          </label>
          <Textarea
            id={noteId}
            rows={5}
            maxLength={DISPUTE_NOTE_MAX}
            disabled={isPending}
            aria-invalid={Boolean(noteError) || undefined}
            placeholder="For example: The violation on March 2, 2024 is not mine."
            {...form.register("note")}
            className="min-h-28 rounded-xl border-line bg-surface text-base text-label shadow-none md:text-sm"
          />
          {noteError ? (
            <p role="alert" className="text-xs font-medium text-accent-red">
              {noteError}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isPending}
          className="h-12 w-full rounded-full px-6 text-base font-semibold shadow-none sm:w-auto sm:self-end"
        >
          Send dispute
        </Button>
      </form>

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
        variant="default"
        title={`Send your dispute to ${company}?`}
        description={`${company} will pause the decision while your dispute is looked at.`}
        confirmLabel="Send dispute"
        pendingLabel="Sending…"
        isPending={isPending}
        onConfirm={() => {
          if (confirming) onSend(confirming, () => setConfirming(null));
        }}
      />
    </PublicCard>
  );
}

/**
 * A dispute on file (`dispute_open`). Right after sending it here: "Your
 * dispute was sent on …"; on a later visit — or one the company recorded for
 * you — that one is on file.
 */
export function AdverseActionDisputeOnFile({
  page,
  company,
  justSent,
}: {
  page: PublicNoticePage;
  company: string;
  justSent: boolean;
}) {
  const when = page.disputed_at ? formatDateTime(page.disputed_at) : null;
  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-green">
        <IconCheckCircle className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl leading-6.5 font-semibold text-label">
          {justSent
            ? when
              ? `Your dispute was sent on ${when}`
              : "Your dispute was sent"
            : when
              ? `A dispute is on file since ${when}`
              : "A dispute is on file"}
        </h2>
        <p className="text-sm font-medium text-label-tertiary">
          The waiting period is paused while {company} looks into it. You don&apos;t need to do
          anything else on this page.
        </p>
      </div>
    </PublicCard>
  );
}
