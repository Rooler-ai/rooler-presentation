"use client";

import type {
  AppSafetyInspectionsSchemasInspectionsDriverSummary as DriverSummary,
  MatchCandidateRead,
} from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { IconClock } from "@/shared/ui/icons";

import { useAskDriverMutation } from "../../hooks/use-inspection-matches";
import {
  driverName,
  formatScorePreview,
  isAskScheduled,
  previewFor,
  readableEvidence,
} from "../../lib/matches";

/**
 * The pieces of a "Needs a person" card (§33) that both the matches card and
 * the Safety board's `driver_unknown` attention card draw (BAC-508): why no
 * driver was linked, who was asked, a candidate's name with its score preview,
 * and the "Text them?" confirmation.
 */

/** Why no driver was linked — the backend's sentence, with the evidence's plain values under it. */
export function MatchReasonBlock({ match }: { match: MatchCandidateRead }) {
  if (!match.reason) return null;
  const evidence = readableEvidence(match.evidence);
  return (
    <div className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label">
      {match.reason}
      {evidence.length ? (
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          {evidence.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-label-tertiary">{row.label}</dt>
              <dd className="text-label-secondary">{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/** Who was asked and when (a future `asked_at` is a text held for quiet hours), and the answer once it came in. */
export function AskedBlock({ match }: { match: MatchCandidateRead }) {
  if (!match.asked_driver && !match.asked_text) return null;
  const askedName = driverName(match.asked_driver);
  const scheduled = isAskScheduled(match.asked_at);
  const answerQuoted = Boolean(match.ask_answer && match.asked_text?.includes(match.ask_answer));
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line px-3 py-2 text-sm">
      <p className="text-label">
        {match.asked_text ||
          `Asked ${askedName}${match.asked_at ? ` · ${formatDateTime(match.asked_at)}` : ""}.`}
      </p>
      {scheduled ? (
        <p className="inline-flex items-center gap-1 text-xs text-label-secondary">
          <IconClock className="size-3.5" aria-hidden="true" />
          Quiet hours — the text goes out {formatDateTime(match.asked_at)}.
        </p>
      ) : null}
      {match.ask_answer && !answerQuoted ? (
        <p className="text-label-secondary">
          {askedName} answered: “{match.ask_answer}”
          {match.ask_answered_at ? ` · ${formatDateTime(match.ask_answered_at)}` : null}
        </p>
      ) : null}
      {match.ask_answer && match.ask_answered_at && answerQuoted ? (
        <p className="text-xs text-label-tertiary">
          Answered {formatDateTime(match.ask_answered_at)}
        </p>
      ) : null}
    </div>
  );
}

/** A candidate's name and, when the backend previewed it, what linking does to their scores. */
export function CandidateName({
  match,
  driver,
}: {
  match: Pick<MatchCandidateRead, "previews">;
  driver: DriverSummary;
}) {
  const preview = formatScorePreview(previewFor(match, driver.uuid));
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium text-label">{driverName(driver)}</p>
      {preview ? <p className="text-xs text-label-secondary">{preview}</p> : null}
    </div>
  );
}

/**
 * "Text Carlos?" — `POST /inspection-matches/{uuid}/ask-driver`. Links nothing;
 * quiet hours hold the text and the toast says when it goes out.
 */
export function AskDriverConfirm({
  open,
  onOpenChange,
  match,
  driver,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  match: Pick<MatchCandidateRead, "uuid" | "truck" | "subject">;
  /** Whom to text; the dialog keeps the last name while it animates out. */
  driver: DriverSummary | null;
}) {
  const ask = useAskDriverMutation();
  const name = driverName(driver);
  const confirm = () => {
    if (!driver) return;
    ask.mutate(
      { matchUuid: match.uuid, driverUuid: driver.uuid },
      {
        onSuccess: (updated) => {
          showSuccessToast(
            isAskScheduled(updated.asked_at)
              ? `It's quiet hours for ${name}. The text goes out ${formatDateTime(updated.asked_at)}.`
              : `Texted ${name}.`,
          );
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, `Couldn't text ${name}.`),
      },
    );
  };
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && ask.isPending) return;
        onOpenChange(next);
      }}
      variant="default"
      title={`Text ${name}?`}
      description={`Rooler texts ${name} asking whether they were driving ${
        match.truck?.truck_number ? `truck ${match.truck.truck_number}` : "the truck"
      } on ${formatDate(match.subject.date)}. Nothing gets linked until someone clicks Link. Texts go out between 8 AM and 8 PM in the driver's time zone; outside those hours it waits.`}
      confirmLabel="Send text"
      pendingLabel="Sending…"
      isPending={ask.isPending}
      onConfirm={confirm}
    />
  );
}
