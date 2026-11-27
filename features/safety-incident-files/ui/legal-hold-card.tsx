"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { LegalHoldRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import { DetailSideCard, EditTextareaField, EditTextField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { showSuccessToast } from "@/shared/ui/toast-helpers";

import { useReleaseHoldMutation, useStartHoldMutation } from "../hooks/use-incident-file-mutations";
import { formatShortDate, holdItemRange } from "../lib/incident-file-display";
import {
  releaseHoldSchema,
  type ReleaseHoldValues,
  startHoldSchema,
  type StartHoldValues,
} from "../model/schemas";
import { FormError } from "./parts";

interface LegalHoldCardProps {
  fileUuid: string;
  hold: LegalHoldRead;
  /** claim:update — turn the hold on. */
  canStart: boolean;
  /** legal_hold:release — the release button (enabled only when `can_release`). */
  canRelease: boolean;
}

/**
 * The legal hold in its three states: on (amber, items, release), off and
 * released (turn it on, with an optional reason). Only "on" is designed; the
 * other two follow its layout.
 */
export function LegalHoldCard({ fileUuid, hold, canStart, canRelease }: LegalHoldCardProps) {
  const on = hold.state === "on";
  const since = formatShortDate(hold.since);
  const releasedOn = formatShortDate(hold.released_at);

  // The rail's card, as the crash and claim rails draw theirs: the state as a
  // pill on the title row, a rule, then the body.
  const statePill = (
    <>
      {on ? (
        <span className="inline-flex h-6 items-center rounded-full bg-accent-orange/10 px-2.5 text-xs font-medium text-accent-orange">
          {since ? `On since ${since}` : "On"}
        </span>
      ) : hold.state === "released" ? (
        <span className="inline-flex h-6 items-center rounded-full bg-surface-tertiary px-2.5 text-xs font-medium text-label">
          {releasedOn ? `Released ${releasedOn}` : "Released"}
        </span>
      ) : (
        <span className="inline-flex h-6 items-center rounded-full bg-surface-tertiary px-2.5 text-xs font-medium text-label-secondary">
          Off
        </span>
      )}
    </>
  );

  return (
    <DetailSideCard title="Legal hold" action={statePill} contentClassName="gap-3 text-[13px]/5">
      {on ? (
        <HoldOn fileUuid={fileUuid} hold={hold} canRelease={canRelease} />
      ) : (
        <>
          {hold.state === "released" ? (
            <p className="text-label">
              {hold.release_approved_by
                ? `Released with the approval of ${hold.release_approved_by}.`
                : "The hold was released."}{" "}
              Records follow their normal deletion dates again.
            </p>
          ) : (
            <p className="text-label">
              No hold on this file. Turn it on to keep the incident’s records past the date Rooler
              would normally delete them.
            </p>
          )}
          {canStart ? (
            <StartHoldForm fileUuid={fileUuid} again={hold.state === "released"} />
          ) : null}
        </>
      )}
    </DetailSideCard>
  );
}

function HoldOn({
  fileUuid,
  hold,
  canRelease,
}: {
  fileUuid: string;
  hold: LegalHoldRead;
  canRelease: boolean;
}) {
  const [releasing, setReleasing] = useState(false);
  const items = hold.items ?? [];
  const releasable = Boolean(hold.can_release);

  return (
    <>
      <div className="flex flex-col gap-1">
        {hold.reason ? <p className="text-label">{hold.reason}</p> : null}
        <p className="text-label-secondary">Turned on by {hold.by ?? "Rooler"}.</p>
        <p className="text-label">
          Rooler keeps these records until the hold is released, even past the date it would
          normally delete them:
        </p>
      </div>

      {items.length ? (
        <ul className="flex flex-col gap-2.5">
          {items.map((item) => {
            const range = holdItemRange(item);
            return (
              <li key={`${item.record_type}-${item.label}`} className="flex flex-col">
                <span className="text-label">
                  {item.label}
                  {range ? `, ${range}` : ""}
                </span>
                <span className="text-xs text-label-secondary">{item.retention_note}</span>
              </li>
            );
          })}
        </ul>
      ) : null}

      <p className="rounded-lg border border-line bg-surface-secondary px-3 py-2.5 text-label">
        Deleting records once a lawsuit is likely can lead to court sanctions.
      </p>

      {canRelease ? (
        releasing && releasable ? (
          <ReleaseHoldForm fileUuid={fileUuid} onDone={() => setReleasing(false)} />
        ) : (
          <button
            type="button"
            aria-disabled={!releasable || undefined}
            onClick={() => releasable && setReleasing(true)}
            title={!releasable ? (hold.release_blocked_reason ?? undefined) : undefined}
            className={cn(
              "inline-flex min-h-10 items-center justify-center rounded-lg border border-line px-3 text-[13px]/5 font-medium",
              releasable
                ? "bg-surface-tertiary text-label hover:bg-surface-secondary"
                : "cursor-not-allowed bg-surface-card text-label-quaternary",
            )}
          >
            Release the hold
          </button>
        )
      ) : null}
      {/* Why Release is inert — the backend's sentence, as sent (same as its 409 detail). */}
      {!releasable && hold.release_blocked_reason ? (
        <p className="text-label-secondary">{hold.release_blocked_reason}</p>
      ) : null}
    </>
  );
}

function StartHoldForm({ fileUuid, again }: { fileUuid: string; again: boolean }) {
  const start = useStartHoldMutation(fileUuid);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<StartHoldValues>({
    resolver: zodResolver(startHoldSchema),
    defaultValues: { reason: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await start.mutateAsync({ reason: values.reason || null });
      showSuccessToast("The legal hold is on.");
      form.reset();
    } catch (caught) {
      setServerError(getErrorMessage(caught));
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
        <EditTextField control={form.control} name="reason" label="Reason (optional)" />
        <FormError>{serverError}</FormError>
        <Button type="submit" variant="outline" className="min-h-10" disabled={start.isPending}>
          {start.isPending
            ? "Turning it on…"
            : again
              ? "Turn the hold on again"
              : "Turn the hold on"}
        </Button>
      </form>
    </Form>
  );
}

/** Counsel's approval and the reason, both required (422 wording on the client too). */
function ReleaseHoldForm({ fileUuid, onDone }: { fileUuid: string; onDone: () => void }) {
  const release = useReleaseHoldMutation(fileUuid);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<ReleaseHoldValues>({
    resolver: zodResolver(releaseHoldSchema),
    defaultValues: { approvedBy: "", reason: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await release.mutateAsync({ approved_by: values.approvedBy, reason: values.reason });
      showSuccessToast("The legal hold is released.");
      onDone();
    } catch (caught) {
      // 409 "blocked" / 422 sentences belong in the form.
      setServerError(getErrorMessage(caught));
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
        <EditTextField
          control={form.control}
          name="approvedBy"
          label="Approved by"
          placeholder="Normally counsel"
        />
        <EditTextareaField
          control={form.control}
          name="reason"
          label="Why the hold can be released"
          className="h-15"
        />
        <FormError>{serverError}</FormError>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="min-h-10" disabled={release.isPending}>
            {release.isPending ? "Releasing…" : "Release the hold"}
          </Button>
          <Button type="button" variant="outline" className="min-h-10" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Form>
  );
}
