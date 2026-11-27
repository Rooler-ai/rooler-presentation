"use client";

import { useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconMail02 } from "@/shared/ui/icons";

import {
  isInlineError,
  useSendPevCodeMutation,
  useVerifyPevCodeMutation,
  type PevSession,
} from "../hooks/use-pev-employer";
import { PEV_CODE_LENGTH, codeCooldownLeftMs, type PevEmployerPage } from "../model/pev-employer";
import { INPUT_CLASS } from "./application-field";
import { PevFieldError } from "./pev-employer-fields";
import { PublicCard } from "@/shared/ui/public-page";

const codeSchema = z.object({
  code: z
    .string()
    .transform((value) => value.replace(/\D/g, ""))
    .refine((value) => value.length === PEV_CODE_LENGTH, "Enter the 6-digit code from the email."),
});
type CodeInput = z.input<typeof codeSchema>;
type CodeValues = z.output<typeof codeSchema>;

/** `Date.now()` re-read every second while `active` (the resend countdown). */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

/**
 * The code check. A forwarded link alone shows only the masked email: the
 * 6-digit code goes to the request's contact email (15 minutes; a new one once
 * a minute, five a day), and five wrong codes lock the link. `inline` is the
 * same check inside the answer form, once the 30-minute session has ended —
 * the answers stay where they are.
 */
export function PevEmployerCodeCard({
  token,
  page,
  onSession,
  inline,
}: {
  token: string;
  page: PevEmployerPage;
  onSession: (value: PevSession) => void;
  inline?: boolean;
}) {
  const send = useSendPevCodeMutation(token);
  const verify = useVerifyPevCodeMutation(token, onSession);
  const codeId = useId();

  const expiresAt = page.code_expires_at ? new Date(page.code_expires_at).getTime() : 0;
  const hasCode = page.state === "code_sent" || expiresAt > 0;
  const now = useNow(hasCode);
  const cooldown = Math.ceil(codeCooldownLeftMs(page.code_expires_at, now) / 1000);

  const form = useForm<CodeInput, unknown, CodeValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: "" },
  });
  const codeError = form.formState.errors.code?.message;

  const submit = form.handleSubmit(({ code }) =>
    verify.mutate(code, {
      onError: (error) => {
        // A wrong code says how many tries are left; it belongs under the field.
        if (httpStatusOf(error) === 422) {
          form.setError("code", { message: getApiErrorMessage(error, "That code isn't right.") });
        }
        form.setValue("code", "");
      },
    }),
  );

  const sendError =
    send.isError && isInlineError(send.error)
      ? getApiErrorMessage(send.error, "Could not send the code.")
      : null;
  const verifyError =
    verify.isError && isInlineError(verify.error) && httpStatusOf(verify.error) !== 422
      ? getApiErrorMessage(verify.error, "Could not check the code.")
      : null;
  const problem = sendError ?? verifyError;
  const email = page.masked_email ?? "the email address on the request";

  const sendCode = () => {
    form.clearErrors();
    verify.reset();
    send.mutate();
  };

  return (
    <PublicCard
      className={cn("flex flex-col gap-4 p-4 md:p-6", inline && "border border-accent-orange")}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label-secondary">
          <IconMail02 className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-xl leading-6.5 font-semibold text-label">
            {inline ? "Your session ended" : "Answer a previous employment request"}
          </h1>
          <p className="text-sm font-medium text-label-tertiary">
            {inline
              ? `Your answers are still here. Enter a new code to continue — we'll email it to ${email}.`
              : `${page.company_name ?? "A company"} asks you to verify a driver's previous employment${
                  page.reference ? ` (${page.reference})` : ""
                }. To protect the driver's information, we'll email a 6-digit code to ${email}.`}
          </p>
        </div>
      </div>

      {hasCode ? (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={codeId} className="text-sm font-medium text-label-secondary">
              Code from the email
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id={codeId}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={12}
                placeholder="123456"
                aria-invalid={Boolean(codeError) || undefined}
                disabled={verify.isPending}
                {...form.register("code")}
                className={cn(INPUT_CLASS, "tracking-[0.3em] sm:max-w-48")}
              />
              <Button
                type="submit"
                disabled={verify.isPending}
                className="h-11 rounded-xl px-4 shadow-none md:h-10"
              >
                {verify.isPending ? <Spinner className="size-4" /> : null}
                Continue
              </Button>
            </div>
            <PevFieldError message={codeError} />
            <p className="text-xs font-medium text-label-tertiary">
              The code works for 15 minutes. Check your spam folder if it hasn&apos;t arrived.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={send.isPending || cooldown > 0}
              onClick={sendCode}
              className="h-10 rounded-xl px-3 text-primary"
            >
              {send.isPending ? <Spinner className="size-4" /> : null}
              {cooldown > 0 ? `Send a new code in ${cooldown}s` : "Send a new code"}
            </Button>
          </div>
        </form>
      ) : (
        <div>
          <Button
            type="button"
            disabled={send.isPending}
            onClick={sendCode}
            className="h-11 w-full rounded-xl px-4 shadow-none sm:w-auto md:h-10"
          >
            {send.isPending ? <Spinner className="size-4" /> : null}
            Email me a code
          </Button>
        </div>
      )}

      {problem ? (
        <p
          role="alert"
          className="rounded-2xl border border-accent-red/30 bg-accent-red/5 p-3 text-sm font-medium text-label"
        >
          {problem}
        </p>
      ) : null}
    </PublicCard>
  );
}
