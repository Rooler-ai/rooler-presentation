"use client";

import { useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";

import { getApiErrorMessage } from "@/shared/lib";
import { ConfirmDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  isInlineDecisionError,
  useDecideInsuranceNoticeMutation,
} from "../hooks/use-insurance-notice";
import {
  emptyInsuranceDecision,
  insuranceDecisionSchema,
  toInsuranceDecisionBody,
  type InsuranceDecision,
  type InsuranceDecisionBody,
  type InsuranceDecisionValues,
  type InsuranceNotice,
} from "../model/insurance-notice";
import { INPUT_CLASS } from "./application-field";
import { PevChoiceField, PevField, PevFieldError } from "./pev-employer-fields";
import { PublicCard } from "@/shared/ui/public-page";

const TEXTAREA_CLASS =
  "rounded-xl border-line bg-surface text-base text-label shadow-none md:text-sm";

const DECISION_OPTIONS: { value: InsuranceDecision; label: string }[] = [
  { value: "approved", label: "Approve" },
  { value: "declined", label: "Decline" },
];

/**
 * Approve or decline the driver (`POST …/{token}/decision`): who is deciding,
 * a reason to decline, an optional note — then a confirm, since the decision
 * can only be changed through the carrier. `onDecided` gets what was sent (the
 * response carries no reason, so the outcome card shows it from here).
 */
export function InsuranceDecisionForm({
  token,
  notice,
  onDecided,
}: {
  token: string;
  notice: InsuranceNotice;
  onDecided: (body: InsuranceDecisionBody) => void;
}) {
  const form = useForm<InsuranceDecisionValues>({
    resolver: zodResolver(insuranceDecisionSchema),
    defaultValues: emptyInsuranceDecision("approved"),
  });
  const { control, register, formState } = form;
  const errors = formState.errors;
  const decision = useWatch({ control, name: "decision" });
  const decideMutation = useDecideInsuranceNoticeMutation(token, onDecided);
  const [pending, setPending] = useState<InsuranceDecisionBody | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const busy = decideMutation.isPending;
  const ids = { name: useId(), title: useId(), reason: useId(), note: useId() };

  const driverName = notice.driver.driverName ?? "this driver";
  const declining = decision === "declined";

  const review = form.handleSubmit((values) => {
    setProblem(null);
    setPending(toInsuranceDecisionBody(values));
  });

  const send = () => {
    if (!pending) return;
    const body = pending;
    decideMutation.mutate(body, {
      onSuccess: () => setPending(null),
      onError: (error) => {
        setPending(null);
        if (isInlineDecisionError(error)) {
          setProblem(getApiErrorMessage(error, "Could not send your decision."));
        }
      },
    });
  };

  return (
    <form onSubmit={review} noValidate>
      <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg leading-6 font-semibold text-label">Your decision</h2>
          <p className="text-sm font-medium text-label-tertiary">
            {notice.company_name} is waiting for your decision on {driverName}. You can decide once;
            to change it later, contact {notice.company_name}.
          </p>
        </div>

        <Controller
          control={control}
          name="decision"
          render={({ field }) => (
            <PevChoiceField
              label={`Do you approve ${driverName} for the policy?`}
              options={DECISION_OPTIONS}
              value={field.value}
              onChange={(value) => {
                field.onChange(value);
                form.clearErrors("reason");
              }}
              disabled={busy}
            />
          )}
        />

        {declining ? (
          <PevField
            label="Reason for declining"
            htmlFor={ids.reason}
            error={errors.reason?.message}
            hint="The carrier sees this."
          >
            <Textarea
              id={ids.reason}
              rows={3}
              maxLength={2000}
              disabled={busy}
              aria-invalid={Boolean(errors.reason) || undefined}
              {...register("reason")}
              className={TEXTAREA_CLASS}
            />
          </PevField>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <PevField label="Your name" htmlFor={ids.name} error={errors.name?.message}>
            <Input
              id={ids.name}
              autoComplete="name"
              maxLength={255}
              disabled={busy}
              aria-invalid={Boolean(errors.name) || undefined}
              {...register("name")}
              className={INPUT_CLASS}
            />
          </PevField>
          <PevField label="Your title" htmlFor={ids.title} error={errors.title?.message} optional>
            <Input
              id={ids.title}
              autoComplete="organization-title"
              maxLength={255}
              disabled={busy}
              {...register("title")}
              className={INPUT_CLASS}
            />
          </PevField>
        </div>

        <PevField
          label="Note to the carrier"
          htmlFor={ids.note}
          error={errors.note?.message}
          optional
        >
          <Textarea
            id={ids.note}
            rows={3}
            maxLength={2000}
            disabled={busy}
            {...register("note")}
            className={TEXTAREA_CLASS}
          />
        </PevField>

        <PevFieldError message={problem ?? undefined} />

        <div className="flex justify-end">
          <Button
            type="submit"
            variant={declining ? "destructive" : "default"}
            disabled={busy}
            className="h-12 w-full rounded-full px-6 text-base font-semibold shadow-none sm:w-auto"
          >
            {declining ? "Decline driver" : "Approve driver"}
          </Button>
        </div>
      </PublicCard>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending?.decision === "declined" ? `Decline ${driverName}?` : `Approve ${driverName}?`
        }
        description={
          pending?.decision === "declined"
            ? `${notice.company_name} will be told you declined the driver, with your reason. To change the decision later, contact ${notice.company_name}.`
            : `${notice.company_name} will be told you approved the driver for the policy. To change the decision later, contact ${notice.company_name}.`
        }
        confirmLabel={pending?.decision === "declined" ? "Decline driver" : "Approve driver"}
        pendingLabel="Sending…"
        variant={pending?.decision === "declined" ? "destructive" : "default"}
        isPending={busy}
        onConfirm={send}
      />
    </form>
  );
}
