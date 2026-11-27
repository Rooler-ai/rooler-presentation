"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { Controller, FormProvider, useForm, useWatch, type Path } from "react-hook-form";

import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconInfoCircle } from "@/shared/ui/icons";

import { useSubmitPevAnswerMutation, type PevSession } from "../hooks/use-pev-employer";
import {
  PEV_DA_KEYS,
  accidentsAsked,
  answerAccidentWindow,
  daAsked,
  emptyPevAnswer,
  pevAnswerContext,
  pevAnswerSchema,
  pevFieldPath,
  toPevSubmitBody,
  type PevAnswerValues,
  type PevDaKey,
  type PevEmployerPage,
  type PevEmployerSummary,
} from "../model/pev-employer";
import { INPUT_CLASS } from "./application-field";
import { ApplicationMonthField } from "./application-month-field";
import { ConsentCheckRow } from "./consent-check-row";
import { PevEmployerAccidents } from "./pev-employer-accidents";
import { PevEmployerCodeCard } from "./pev-employer-code-card";
import { claimDatesText } from "./pev-employer-summary-card";
import {
  PevChoiceField,
  PevField,
  PevFieldError,
  PevFileField,
  YES_NO_OPTIONS,
} from "./pev-employer-fields";
import { PublicCard } from "@/shared/ui/public-page";

const TEXTAREA_CLASS =
  "rounded-xl border-line bg-surface text-base text-label shadow-none md:text-sm";

/** Top-level form keys (an accident's `accidents.N.key` roots at `accidents`). */
const FORM_FIELDS = new Set<string>(Object.keys(emptyPevAnswer()));

/** A 422's `{detail: {message, field}}` — the field to mark, if the page shows it. */
function fieldErrorOf(error: unknown): { field: string; message: string } | null {
  if (!isAxiosError(error) || error.response?.status !== 422) return null;
  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null) return null;
  const { field, message } = detail as Record<string, unknown>;
  return typeof field === "string" && typeof message === "string"
    ? { field: pevFieldPath(field), message }
    : null;
}

/**
 * The answer (`POST /public/pev-response/{token}`, multipart, single submit):
 * on this page, or by uploading the employer's own completed form. The
 * questions appear as the backend asks them — accidents for a DOT job the
 * driver worked, the 40.25 drug and alcohol questions only for another DOT
 * agency inside the 2-year window (FMCSA jobs: the Clearinghouse note) — then
 * who is answering, the authorization and the typed signature.
 */
export function PevEmployerAnswerForm({
  token,
  page,
  summary,
  session,
  onSession,
  onSessionEnded,
}: {
  token: string;
  page: PevEmployerPage;
  summary: PevEmployerSummary;
  session: string | null;
  onSession: (value: PevSession) => void;
  onSessionEnded: () => void;
}) {
  const ctx = useMemo(() => pevAnswerContext(summary), [summary]);
  const daLabels = useMemo(() => {
    const labels: Partial<Record<PevDaKey, string>> = {};
    for (const item of summary.da_questions ?? []) {
      const key = item.key as PevDaKey;
      if (PEV_DA_KEYS.includes(key) && typeof item.label === "string") labels[key] = item.label;
    }
    return labels;
  }, [summary.da_questions]);
  const schema = useMemo(() => pevAnswerSchema(ctx, daLabels), [ctx, daLabels]);
  const maxMb = summary.max_upload_mb ?? 20;
  const caption = `PDF, JPG or PNG, up to ${maxMb} MB`;

  const form = useForm<PevAnswerValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyPevAnswer(),
  });
  const { control, register, formState, setError } = form;
  const errors = formState.errors;
  const submitMutation = useSubmitPevAnswerMutation(token);
  const [formProblem, setFormProblem] = useState<string | null>(null);
  const [retryAfterCode, setRetryAfterCode] = useState(false);
  const reverifyRef = useRef<HTMLDivElement>(null);
  const ids = {
    position: useId(),
    name: useId(),
    title: useId(),
    contact: useId(),
    sig: useId(),
    note: useId(),
    from: useId(),
    to: useId(),
  };

  const values = useWatch({ control }) as PevAnswerValues;
  const showAccidents = accidentsAsked(values);
  const showDa = daAsked(values, ctx);
  const anyDaYes = showDa && PEV_DA_KEYS.some((key) => values[key] === "yes");
  const window = answerAccidentWindow(values, ctx);
  const sessionEnded = session === null;
  const busy = submitMutation.isPending;
  const datesText = claimDatesText(summary);

  const send = (data: PevAnswerValues) => {
    if (!session) {
      setRetryAfterCode(true);
      return;
    }
    setFormProblem(null);
    submitMutation.mutate(
      { session, body: toPevSubmitBody(data, ctx) },
      {
        onError: (error) => {
          const status = httpStatusOf(error);
          if (status === 401) {
            // The 30 minutes ran out: keep every answer, ask for a new code, resend after it.
            setRetryAfterCode(true);
            onSessionEnded();
            return;
          }
          const fieldError = fieldErrorOf(error);
          const root = fieldError?.field.split(".")[0];
          if (fieldError && root && FORM_FIELDS.has(root)) {
            setError(
              fieldError.field as Path<PevAnswerValues>,
              { message: fieldError.message },
              { shouldFocus: true },
            );
            return;
          }
          if (status === 422 || status === 429 || status === 409) {
            setFormProblem(getApiErrorMessage(error, "Could not send your answer."));
          }
        },
      },
    );
  };
  const submit = form.handleSubmit(send);

  // Back from a new code: send what was waiting.
  const sendRef = useRef(submit);
  useEffect(() => {
    sendRef.current = submit;
  });
  useEffect(() => {
    if (session && retryAfterCode) {
      setRetryAfterCode(false);
      void sendRef.current();
    }
  }, [session, retryAfterCode]);
  useEffect(() => {
    if (sessionEnded) reverifyRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [sessionEnded]);

  const firstName = summary.driver.name.split(/\s+/)[0] || "the driver";

  return (
    <FormProvider {...form}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-1.5 md:gap-2">
        <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg leading-6 font-semibold text-label">Your answer</h2>
            <p className="text-sm font-medium text-label-tertiary">
              Answer from your records for {summary.employer_name}. You can submit once.
            </p>
          </div>

          <Controller
            control={control}
            name="mode"
            render={({ field }) => (
              <PevChoiceField
                label="How do you want to answer?"
                options={[
                  { value: "form", label: "On this page" },
                  { value: "upload", label: "Upload our own completed form" },
                ]}
                value={field.value}
                onChange={field.onChange}
                disabled={busy}
              />
            )}
          />

          {values.mode === "upload" ? (
            <Controller
              control={control}
              name="employer_form"
              render={({ field, fieldState }) => (
                <PevFileField
                  label="Upload your completed form"
                  caption={caption}
                  maxMb={maxMb}
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                  disabled={busy}
                />
              )}
            />
          ) : (
            <>
              <Controller
                control={control}
                name="worked"
                render={({ field, fieldState }) => (
                  <PevChoiceField
                    label={`Did ${summary.driver.name} work for ${summary.employer_name}?`}
                    options={[
                      { value: "yes", label: "Yes" },
                      { value: "no_record", label: "No, we have no record" },
                    ]}
                    value={field.value}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                    disabled={busy}
                  />
                )}
              />

              {values.worked === "yes" ? (
                <>
                  <Controller
                    control={control}
                    name="dates_correct"
                    render={({ field, fieldState }) => (
                      <PevChoiceField
                        label="Are these dates right?"
                        description={`${firstName} listed: ${datesText ?? "no dates"}`}
                        options={YES_NO_OPTIONS}
                        value={field.value}
                        onChange={field.onChange}
                        error={fieldState.error?.message}
                        disabled={busy}
                      />
                    )}
                  />
                  {values.dates_correct === "no" ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <PevField
                        label="Started"
                        htmlFor={ids.from}
                        error={errors.employed_from?.message}
                      >
                        <Controller
                          control={control}
                          name="employed_from"
                          render={({ field, fieldState }) => (
                            <ApplicationMonthField
                              id={ids.from}
                              value={field.value}
                              onChange={field.onChange}
                              invalid={fieldState.invalid}
                            />
                          )}
                        />
                      </PevField>
                      <PevField
                        label="Left"
                        htmlFor={ids.to}
                        error={errors.employed_to?.message}
                        hint={
                          values.employed_to ? (
                            <button
                              type="button"
                              onClick={() => form.setValue("employed_to", "")}
                              className="font-semibold text-primary hover:underline"
                            >
                              Clear — still employed
                            </button>
                          ) : (
                            "Leave empty if the driver still works for you."
                          )
                        }
                      >
                        <Controller
                          control={control}
                          name="employed_to"
                          render={({ field, fieldState }) => (
                            <ApplicationMonthField
                              id={ids.to}
                              value={field.value}
                              onChange={field.onChange}
                              invalid={fieldState.invalid}
                            />
                          )}
                        />
                      </PevField>
                    </div>
                  ) : null}

                  <Controller
                    control={control}
                    name="position_correct"
                    render={({ field, fieldState }) => (
                      <PevChoiceField
                        label="Is the position right?"
                        description={`${firstName} listed: ${summary.claim.position || "no position"}`}
                        options={YES_NO_OPTIONS}
                        value={field.value}
                        onChange={field.onChange}
                        error={fieldState.error?.message}
                        disabled={busy}
                      />
                    )}
                  />
                  {values.position_correct === "no" ? (
                    <PevField
                      label="Position"
                      htmlFor={ids.position}
                      error={errors.position?.message}
                    >
                      <Input
                        id={ids.position}
                        maxLength={120}
                        disabled={busy}
                        aria-invalid={Boolean(errors.position) || undefined}
                        {...register("position")}
                        className={INPUT_CLASS}
                      />
                    </PevField>
                  ) : null}

                  <Controller
                    control={control}
                    name="dot_agency"
                    render={({ field, fieldState }) => (
                      <PevChoiceField
                        label="Was it a DOT-regulated driving job?"
                        options={[
                          { value: "fmcsa", label: "Yes, under FMCSA" },
                          { value: "other_dot", label: "Yes, under another DOT agency" },
                          { value: "none", label: "No" },
                        ]}
                        value={field.value}
                        onChange={field.onChange}
                        error={fieldState.error?.message}
                        disabled={busy}
                      />
                    )}
                  />
                  {values.dot_agency === "other_dot" ? (
                    <Controller
                      control={control}
                      name="other_agency"
                      render={({ field, fieldState }) => (
                        <PevChoiceField
                          label="Which agency?"
                          options={(summary.agencies ?? []).map((agency) => ({
                            value: String(agency.key),
                            label: String(agency.label),
                          }))}
                          value={field.value}
                          onChange={field.onChange}
                          error={fieldState.error?.message}
                          disabled={busy}
                        />
                      )}
                    />
                  ) : null}

                  {showAccidents ? <PevEmployerAccidents window={window} disabled={busy} /> : null}

                  {values.dot_agency === "fmcsa" ? (
                    <p className="flex items-start gap-2 rounded-2xl border border-line bg-surface-card p-3 text-sm font-medium text-label-secondary">
                      <IconInfoCircle className="mt-0.5 size-5 shrink-0 text-label-tertiary" />
                      {summary.fmcsa_da_note}
                    </p>
                  ) : null}

                  {showDa ? (
                    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-card p-3">
                      <div className="flex flex-col gap-0.5">
                        <h3 className="text-sm font-semibold text-label">
                          Drug and alcohol history
                        </h3>
                        <p className="text-sm font-medium text-label-tertiary">
                          49 CFR 40.25: in the 2 years before the driver applied
                          {summary.da_window.text ? ` (${summary.da_window.text})` : ""}, did the
                          driver have…
                        </p>
                      </div>
                      {PEV_DA_KEYS.map((key) => (
                        <Controller
                          key={key}
                          control={control}
                          name={key}
                          render={({ field, fieldState }) => (
                            <PevChoiceField
                              label={daLabels[key] ?? key}
                              options={YES_NO_OPTIONS}
                              value={field.value}
                              onChange={field.onChange}
                              error={fieldState.error?.message}
                              disabled={busy}
                            />
                          )}
                        />
                      ))}
                      {anyDaYes ? (
                        <Controller
                          control={control}
                          name="return_to_duty_file"
                          render={({ field, fieldState }) => (
                            <PevFileField
                              label="Upload the return-to-duty documents"
                              caption={caption}
                              maxMb={maxMb}
                              value={field.value}
                              onChange={field.onChange}
                              error={fieldState.error?.message}
                              disabled={busy}
                            />
                          )}
                        />
                      ) : null}
                    </section>
                  ) : null}
                </>
              ) : null}
            </>
          )}

          <PevField label="Attach a file" optional>
            <Controller
              control={control}
              name="attachment"
              render={({ field, fieldState }) => (
                <PevFileField
                  label="Upload a file"
                  caption={caption}
                  maxMb={maxMb}
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                  disabled={busy}
                />
              )}
            />
          </PevField>
          <PevField
            label="Anything to add"
            htmlFor={ids.note}
            optional
            error={errors.note?.message}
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
        </PublicCard>

        <PublicCard className="flex flex-col gap-4 p-4 md:p-6">
          <h2 className="text-lg leading-6 font-semibold text-label">Who is answering</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <PevField label="Your name" htmlFor={ids.name} error={errors.responder_name?.message}>
              <Input
                id={ids.name}
                autoComplete="name"
                maxLength={120}
                disabled={busy}
                aria-invalid={Boolean(errors.responder_name) || undefined}
                {...register("responder_name")}
                className={INPUT_CLASS}
              />
            </PevField>
            <PevField
              label="Your title"
              htmlFor={ids.title}
              error={errors.responder_title?.message}
            >
              <Input
                id={ids.title}
                autoComplete="organization-title"
                maxLength={120}
                disabled={busy}
                aria-invalid={Boolean(errors.responder_title) || undefined}
                {...register("responder_title")}
                className={INPUT_CLASS}
              />
            </PevField>
            <PevField
              label="Phone or email"
              htmlFor={ids.contact}
              optional
              error={errors.responder_contact?.message}
              hint={
                page.masked_email
                  ? `Where we can reach you. Leave empty to use ${page.masked_email}.`
                  : "Where we can reach you."
              }
              className="sm:col-span-2"
            >
              <Input
                id={ids.contact}
                maxLength={255}
                disabled={busy}
                aria-invalid={Boolean(errors.responder_contact) || undefined}
                {...register("responder_contact")}
                className={INPUT_CLASS}
              />
            </PevField>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="overflow-hidden rounded-2xl border border-line">
              <Controller
                control={control}
                name="authorized"
                render={({ field }) => (
                  <ConsentCheckRow
                    checked={field.value}
                    disabled={busy}
                    onCheckedChange={field.onChange}
                  >
                    I&apos;m authorized to answer for {summary.employer_name}.
                  </ConsentCheckRow>
                )}
              />
            </div>
            <PevFieldError message={errors.authorized?.message} />
          </div>

          <PevField
            label="Type your name to sign"
            htmlFor={ids.sig}
            error={errors.signature?.message}
            hint="It must match your name as typed above."
          >
            <Input
              id={ids.sig}
              maxLength={120}
              disabled={busy}
              aria-invalid={Boolean(errors.signature) || undefined}
              {...register("signature")}
              className={INPUT_CLASS}
            />
          </PevField>

          {formProblem ? (
            <p
              role="alert"
              className="rounded-2xl border border-accent-red/30 bg-accent-red/5 p-3 text-sm font-medium text-label"
            >
              {formProblem}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className="text-sm font-medium text-label-tertiary">
              {sessionEnded ? "Enter a new code below — your answer is sent right after." : null}
            </p>
            <Button
              type="submit"
              disabled={busy || sessionEnded}
              className="h-12 w-full rounded-full px-6 text-base font-semibold shadow-none sm:w-auto"
            >
              {busy ? <Spinner className="size-4" /> : null}
              Sign and submit
            </Button>
          </div>
        </PublicCard>
      </form>
      {/* Outside the answer's <form>: the code check is a form of its own. */}
      {sessionEnded ? (
        <div ref={reverifyRef}>
          <PevEmployerCodeCard token={token} page={page} onSession={onSession} inline />
        </div>
      ) : null}
    </FormProvider>
  );
}
