"use client";

import { useId, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";

import type {
  AppFleetInsuranceSchemasNoticesPublicDecisionIn,
  PublicUnitNotice,
} from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { ConfirmDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Textarea } from "@/shared/ui/components/textarea";
import { DateField } from "@/shared/ui/date-field";
import { PublicCard } from "@/shared/ui/public-page";

import { isInlineDecisionError, useDecideUnitNoticeMutation } from "../hooks";
import {
  decisionOptions,
  emptyUnitDecision,
  toUnitDecisionBody,
  unitDecisionSchema,
  unitLabel,
  unitNoticeErrorKind,
  type UnitDecision,
  type UnitDecisionValues,
} from "../lib/unit-notice";

const FIELD_CLASS =
  "h-11 w-full rounded-xl border-line bg-surface text-base text-label shadow-none md:h-10 md:text-sm";
const TEXTAREA_CLASS =
  "rounded-xl border-line bg-surface text-base text-label shadow-none md:text-sm";

/** The sentence under the button for a failure the form answers itself. */
function problemText(error: unknown): string {
  switch (unitNoticeErrorKind(error)) {
    case "rate-limited":
      return "Too many requests — wait a minute and try again.";
    case "conflict":
      return getApiErrorMessage(error, "This notice was already answered or withdrawn.");
    case "invalid":
      return getApiErrorMessage(error, "This answer doesn't fit the notice.");
    default:
      return getApiErrorMessage(error, "This link no longer works.");
  }
}

const confirmTitle = (decision: UnitDecision | undefined, unit: string) =>
  decision === "added"
    ? `Add ${unit} to the policy?`
    : decision === "removed"
      ? `Remove ${unit} from the policy?`
      : `Decline the request for ${unit}?`;

const submitLabel = (decision: UnitDecision | "") =>
  decision === "added"
    ? "Confirm it's added"
    : decision === "removed"
      ? "Confirm it's removed"
      : decision === "declined"
        ? "Decline"
        : "Send answer";

/**
 * The agent's answer (`POST …/{token}/decision`): one of the offered
 * `decisions`, the date it takes effect (prefilled with the acquired / left
 * date; not asked on a decline), an optional note — then a confirm, since the
 * answer can only be changed through the carrier. `onDecided` gets what was sent.
 */
export function UnitNoticeDecisionForm({
  token,
  notice,
  onDecided,
}: {
  token: string;
  notice: PublicUnitNotice;
  onDecided: (body: AppFleetInsuranceSchemasNoticesPublicDecisionIn) => void;
}) {
  const options = decisionOptions(notice.decisions);
  const form = useForm<UnitDecisionValues>({
    resolver: zodResolver(unitDecisionSchema),
    defaultValues: emptyUnitDecision(notice),
  });
  const { control, register, formState } = form;
  const errors = formState.errors;
  const decision = useWatch({ control, name: "decision" });
  const decideMutation = useDecideUnitNoticeMutation(token, onDecided);
  const [pending, setPending] = useState<AppFleetInsuranceSchemasNoticesPublicDecisionIn | null>(
    null,
  );
  const [problem, setProblem] = useState<string | null>(null);
  const busy = decideMutation.isPending;
  const ids = {
    title: useId(),
    choiceError: useId(),
    effective: useId(),
    effectiveError: useId(),
    note: useId(),
    noteError: useId(),
  };

  const unit = unitLabel(notice.unit);
  const carrier = notice.carrier.name;
  const declining = decision === "declined";

  const review = form.handleSubmit((values) => {
    setProblem(null);
    if (values.decision === "") return;
    setPending(toUnitDecisionBody({ ...values, decision: values.decision }));
  });

  const send = () => {
    if (!pending) return;
    decideMutation.mutate(pending, {
      onSuccess: () => setPending(null),
      onError: (error) => {
        setPending(null);
        if (isInlineDecisionError(error)) setProblem(problemText(error));
      },
    });
  };

  if (options.length === 0) return null;

  return (
    <form onSubmit={review} noValidate aria-labelledby={ids.title}>
      <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-col gap-1">
          <h2 id={ids.title} className="text-lg leading-6 font-semibold text-label">
            Your answer
          </h2>
          <p className="text-sm font-medium text-label-tertiary">
            {carrier} is waiting for your answer on {unit}. You can answer once; to change it later,
            contact {carrier}.
          </p>
        </div>

        <Controller
          control={control}
          name="decision"
          render={({ field }) => (
            <fieldset
              aria-describedby={errors.decision ? ids.choiceError : undefined}
              aria-invalid={Boolean(errors.decision) || undefined}
              className={cn(
                "flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3 [&>legend+*]:clear-both",
                errors.decision && "border-accent-red",
              )}
            >
              <legend className="float-left mb-2 w-full text-sm font-semibold text-label">
                {notice.action === "remove"
                  ? `Is ${unit} removed from the policy?`
                  : `Is ${unit} added to the policy?`}
              </legend>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {options.map((option) => {
                  const on = field.value === option.value;
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center justify-center rounded-full border px-4 text-sm font-medium transition-colors has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 md:min-h-10",
                        on
                          ? "border-primary bg-primary/10 text-label"
                          : "border-line bg-surface text-label-secondary hover:bg-surface-secondary",
                      )}
                    >
                      <input
                        type="radio"
                        name={field.name}
                        value={option.value}
                        checked={on}
                        disabled={busy}
                        onChange={() => {
                          field.onChange(option.value);
                          setProblem(null);
                        }}
                        onBlur={field.onBlur}
                        className="sr-only"
                      />
                      {option.label}
                    </label>
                  );
                })}
              </div>
              <FieldError id={ids.choiceError} message={errors.decision?.message} />
            </fieldset>
          )}
        />

        {declining ? null : (
          <Field
            label="Effective date"
            htmlFor={ids.effective}
            error={errors.effective_on?.message}
            errorId={ids.effectiveError}
            optional
            hint={
              notice.action === "remove"
                ? "The day the unit came off the policy."
                : "The day the unit's coverage starts."
            }
          >
            <Controller
              control={control}
              name="effective_on"
              render={({ field }) => (
                <DateField
                  id={ids.effective}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={busy}
                  min="2000-01-01"
                  max="2100-12-31"
                  iconPosition="end"
                  aria-invalid={Boolean(errors.effective_on) || undefined}
                  aria-describedby={errors.effective_on ? ids.effectiveError : undefined}
                  className={FIELD_CLASS}
                />
              )}
            />
          </Field>
        )}

        <Field
          label={declining ? "Why you are declining" : "Note to the carrier"}
          htmlFor={ids.note}
          error={errors.note?.message}
          errorId={ids.noteError}
          optional
          hint={`${carrier} sees this.`}
        >
          <Textarea
            id={ids.note}
            rows={3}
            maxLength={2000}
            disabled={busy}
            aria-invalid={Boolean(errors.note) || undefined}
            aria-describedby={errors.note ? ids.noteError : undefined}
            {...register("note")}
            className={TEXTAREA_CLASS}
          />
        </Field>

        <FieldError message={problem ?? undefined} />

        <div className="flex justify-end">
          <Button
            type="submit"
            variant={declining ? "destructive" : "default"}
            disabled={busy}
            aria-busy={busy || undefined}
            className="h-12 w-full rounded-full px-6 text-base font-semibold shadow-none sm:w-auto"
          >
            {submitLabel(decision)}
          </Button>
        </div>
      </PublicCard>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={confirmTitle(pending?.decision, unit)}
        description={
          pending?.decision === "declined"
            ? `${carrier} will be told you declined. To change your answer later, contact ${carrier}.`
            : `${carrier} will be told the policy is updated. To change your answer later, contact ${carrier}.`
        }
        confirmLabel={pending?.decision === "declined" ? "Decline" : "Send answer"}
        pendingLabel="Sending…"
        variant={pending?.decision === "declined" ? "destructive" : "default"}
        isPending={busy}
        onConfirm={send}
      />
    </form>
  );
}

/** The red line under a field (role=alert so it is read out when it appears). */
function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-accent-red">
      {message}
    </p>
  );
}

/** A label above a control, with the error and the hint under it. */
function Field({
  label,
  htmlFor,
  hint,
  error,
  errorId,
  optional,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  errorId?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-label-secondary">
        {label}
        {optional ? <span className="text-label-tertiary"> (optional)</span> : null}
      </label>
      {children}
      <FieldError id={errorId} message={error} />
      {hint ? <p className="text-xs font-medium text-label-tertiary">{hint}</p> : null}
    </div>
  );
}
