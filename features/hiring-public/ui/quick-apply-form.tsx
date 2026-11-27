"use client";

import { type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";

import { getApiErrorMessage } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import type { PublicLandingRead } from "@/shared/api/generated/models";
import { cdlEndorsementLabel } from "@/shared/schemas";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { PhoneField } from "@/shared/ui/components/phone-field";
import { PublicCard } from "@/shared/ui/public-page";
import { Spinner } from "@/shared/ui/components/spinner";

import { useStartApplicationMutation } from "../hooks/use-quick-apply";
import {
  PRIVACY_NOTICE_FALLBACK_TITLE,
  quickApplyPrivacyNoticeHref,
} from "../model/privacy-notice";
import {
  QUICK_APPLY_CDL_OPTIONS,
  QUICK_APPLY_POSITION_FALLBACK,
  QUICK_APPLY_YEARS_OPTIONS,
  hasNoCdl,
  offeredEndorsements,
  quickApplyDefaultValues,
  quickApplyFormSchema,
  toApplyCreate,
  type QuickApplyFormValues,
} from "../model/quick-apply-form";
import { ConsentCheckRow } from "./consent-check-row";

/**
 * "Apply in about a minute" — name, mobile, email/ZIP/CDL/years/endorsements
 * optional, the job wanted, and the calls-and-texts box (not a condition of
 * applying). Endorsements are not asked with "No CDL yet".
 * `POST`s to `/public/hiring/apply/{company_uuid}` and hands the backend's own
 * thank-you message up to the page.
 */
export function QuickApplyForm({
  companyUuid,
  src,
  referralCode,
  presetPosition,
  landing,
  onSent,
}: {
  companyUuid: string;
  src?: string | null;
  referralCode?: string | null;
  presetPosition?: string | null;
  landing: PublicLandingRead;
  onSent: (message: string) => void;
}) {
  const start = useStartApplicationMutation(companyUuid, { src, ref: referralCode });
  const form = useForm<QuickApplyFormValues>({
    resolver: zodResolver(quickApplyFormSchema),
    defaultValues: quickApplyDefaultValues(presetPosition),
  });
  const { errors } = form.formState;
  const cdlClass = useWatch({ control: form.control, name: "cdlClass" });
  const endorsementOptions = offeredEndorsements(landing).map((letter) => ({
    value: letter,
    label: cdlEndorsementLabel(letter),
  }));
  const askEndorsements = endorsementOptions.length > 0 && !hasNoCdl(cdlClass);

  const positions =
    landing.positions && landing.positions.length > 0
      ? landing.positions
      : QUICK_APPLY_POSITION_FALLBACK;

  const submit = form.handleSubmit((values) => {
    start.mutate(toApplyCreate(values, landing), {
      onSuccess: (read) => onSent(read.message ?? "Thanks! A recruiter will contact you soon."),
    });
  });

  return (
    <PublicCard className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h1 className="text-xl leading-6.5 font-semibold text-label md:text-2xl">
          Apply in about a minute
        </h1>
        {landing.referrer_first_name ? (
          <p className="text-sm font-medium text-label-tertiary">
            {landing.referrer_first_name} at {landing.carrier_name} invited you to apply
          </p>
        ) : landing.link_label ? (
          <p className="text-sm font-medium text-label-tertiary">
            {landing.carrier_name} · {landing.link_label}
          </p>
        ) : (
          <p className="text-sm font-medium text-label-tertiary">{landing.carrier_name}</p>
        )}
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldGroup label="First name" error={errors.firstName?.message}>
            <Input
              autoComplete="given-name"
              disabled={start.isPending}
              aria-invalid={Boolean(errors.firstName) || undefined}
              {...form.register("firstName")}
            />
          </FieldGroup>
          <FieldGroup label="Last name" error={errors.lastName?.message}>
            <Input
              autoComplete="family-name"
              disabled={start.isPending}
              aria-invalid={Boolean(errors.lastName) || undefined}
              {...form.register("lastName")}
            />
          </FieldGroup>
        </div>

        <FieldGroup label="Mobile number" error={errors.phone?.message}>
          <PhoneField
            disabled={start.isPending}
            aria-invalid={Boolean(errors.phone) || undefined}
            {...form.register("phone")}
          />
        </FieldGroup>

        <FieldGroup label="Email" hint="Optional" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            disabled={start.isPending}
            aria-invalid={Boolean(errors.email) || undefined}
            {...form.register("email")}
          />
        </FieldGroup>

        <FieldGroup label="Home ZIP code" hint="Optional" error={errors.homeZip?.message}>
          <Input
            inputMode="numeric"
            autoComplete="postal-code"
            className="max-w-40"
            disabled={start.isPending}
            aria-invalid={Boolean(errors.homeZip) || undefined}
            {...form.register("homeZip")}
          />
        </FieldGroup>

        <Controller
          control={form.control}
          name="position"
          render={({ field }) => (
            <FieldGroup label="The job you want">
              <PillRow
                label="The job you want"
                options={positions}
                value={field.value}
                disabled={start.isPending}
                onPick={field.onChange}
              />
            </FieldGroup>
          )}
        />

        <Controller
          control={form.control}
          name="cdlClass"
          render={({ field }) => (
            <FieldGroup label="Your CDL" hint="Optional">
              <PillRow
                label="Your CDL"
                options={QUICK_APPLY_CDL_OPTIONS}
                value={field.value}
                disabled={start.isPending}
                onPick={field.onChange}
              />
            </FieldGroup>
          )}
        />

        {askEndorsements ? (
          <Controller
            control={form.control}
            name="endorsements"
            render={({ field }) => (
              <FieldGroup
                label="CDL endorsements"
                hint="Optional"
                error={errors.endorsements?.message}
              >
                <MultiPillRow
                  label="CDL endorsements"
                  options={endorsementOptions}
                  value={field.value}
                  disabled={start.isPending}
                  onChange={field.onChange}
                />
              </FieldGroup>
            )}
          />
        ) : null}

        <Controller
          control={form.control}
          name="yearsDriving"
          render={({ field }) => (
            <FieldGroup label="Years driving with a CDL" hint="Optional">
              <PillRow
                label="Years driving with a CDL"
                options={QUICK_APPLY_YEARS_OPTIONS}
                value={field.value}
                disabled={start.isPending}
                onPick={field.onChange}
              />
            </FieldGroup>
          )}
        />

        <Controller
          control={form.control}
          name="consent"
          render={({ field }) => (
            <ConsentCheckRow
              checked={field.value}
              disabled={start.isPending}
              onCheckedChange={field.onChange}
              className="rounded-xl"
            >
              {landing.consent_words}
            </ConsentCheckRow>
          )}
        />

        {start.isError ? (
          <p role="alert" className="text-sm font-medium text-accent-red">
            {getApiErrorMessage(
              start.error,
              "Couldn't send that. Check your answers and try again.",
            )}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={start.isPending}
          className="h-12 w-full rounded-full px-6 text-base font-semibold shadow-none"
        >
          {start.isPending ? <Spinner className="size-4" /> : null}
          Send
        </Button>

        <p className="text-center text-xs font-medium text-label-tertiary">
          We use this to contact you about this job and start your application.
          {landing.privacy_notice ? (
            <>
              {" "}
              {/* `privacy_notice.path` is the JSON API, not a page: link our own page, in a
                  new tab so the typed answers stay. */}
              <a
                href={quickApplyPrivacyNoticeHref(companyUuid)}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-primary underline underline-offset-2"
              >
                {landing.privacy_notice.title.trim() || PRIVACY_NOTICE_FALLBACK_TITLE}
              </a>
            </>
          ) : null}
        </p>
      </form>
    </PublicCard>
  );
}

function FieldGroup({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-label-secondary">
        {label}
        {hint ? <span className="text-label-tertiary"> · {hint}</span> : null}
      </span>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-accent-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Single-choice pills, the application form's choice style (44px tap targets). */
function PillRow({
  label,
  options,
  value,
  disabled,
  onPick,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string | undefined;
  disabled?: boolean;
  onPick: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onPick(option.value)}
            className={cn(
              "min-h-11 max-w-full truncate rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-60 md:min-h-10",
              on
                ? "border-primary bg-primary/10 text-label"
                : "border-line bg-surface text-label-secondary hover:bg-surface-secondary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Multi-choice pills in the same style: each toggles on its own (`aria-pressed`). */
function MultiPillRow({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string[];
  disabled?: boolean;
  onChange: (value: string[]) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() =>
              onChange(
                on
                  ? value.filter((item) => item !== option.value)
                  : options
                      .map((item) => item.value)
                      .filter((item) => item === option.value || value.includes(item)),
              )
            }
            className={cn(
              "min-h-11 max-w-full truncate rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-60 md:min-h-10",
              on
                ? "border-primary bg-primary/10 text-label"
                : "border-line bg-surface text-label-secondary hover:bg-surface-secondary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
