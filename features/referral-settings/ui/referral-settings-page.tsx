"use client";

import { useEffect, useId, useRef } from "react";
import { Controller, useForm, useFormContext, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { HRSettingsRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useOrg } from "@/shared/tenancy";
import {
  EditTextareaField,
  ReportingBoundary,
  ScopedLink,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Switch } from "@/shared/ui/components/switch";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconInfoCircle } from "@/shared/ui/icons";
import {
  decimalOnly,
  digitsOnly,
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsPageHeader,
  SettingsPillInput,
  SettingsSaveBar,
  SettingsSection,
  SettingsSectionNotice,
} from "@/shared/ui/settings-page";

import { useHrSettingsQuery } from "../hooks/use-hr-settings-query";
import { useUpdateHrSettingsMutation } from "../hooks/use-hr-settings-mutation";
import {
  PAYOUT_ELIGIBILITY_LABELS,
  PAYOUT_ELIGIBILITY_VALUES,
  PAYOUT_TRIGGER_LABELS,
  PAYOUT_TRIGGER_VALUES,
  hrSettingsToFormValues,
  referralSettingsFormSchema,
  referralSettingsFormValuesToPayload,
  type ReferralSettingsFormValues,
} from "../lib/referral-settings-form.schema";
import { fillReferralSteps } from "../lib/referral-steps";

type Values = ReferralSettingsFormValues;

function SwitchRow({
  name,
  label,
  description,
}: {
  name: "is_enabled";
  label: string;
  description: string;
}) {
  const { control } = useFormContext<Values>();
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <SettingRow
          label={label}
          description={description}
          htmlFor={id}
          control={
            <Switch
              id={id}
              ref={field.ref}
              size="lg"
              checked={Boolean(field.value)}
              onCheckedChange={(next) => field.onChange(Boolean(next))}
              onBlur={field.onBlur}
            />
          }
        />
      )}
    />
  );
}

function PillRow({
  name,
  label,
  description,
  decimal,
  prefix,
  suffix,
  placeholder,
}: {
  name: "bonus_amount" | "payout_threshold";
  label: string;
  description: string;
  decimal?: boolean;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
}) {
  const { control } = useFormContext<Values>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SettingRow
          label={label}
          description={description}
          error={fieldState.error?.message}
          control={
            <SettingsPillInput
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              sanitize={decimal ? decimalOnly : digitsOnly}
              inputMode={decimal ? "decimal" : "numeric"}
              prefix={prefix}
              suffix={suffix}
              placeholder={placeholder}
              invalid={Boolean(fieldState.error)}
              inputClassName="w-20"
              aria-label={label}
            />
          }
        />
      )}
    />
  );
}

function SelectRow<N extends "payout_eligibility" | "payout_trigger">({
  name,
  label,
  description,
  values,
  labels,
}: {
  name: N;
  label: string;
  description: string;
  values: readonly Values[N][];
  labels: Record<Values[N], string>;
}) {
  const { control } = useFormContext<Values>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <SettingRow
          label={label}
          description={description}
          control={
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger ref={field.ref} className="h-8 w-44" aria-label={label}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {values.map((value) => (
                  <SelectItem key={value} value={value}>
                    {labels[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        />
      )}
    />
  );
}

function ProgramSection({ organizationName }: { organizationName: string }) {
  return (
    <SettingsSection
      id="referral-program"
      title="Program"
      description={`One referral program for every company in ${organizationName}.`}
      notice={
        <SettingsSectionNotice icon={<IconInfoCircle aria-hidden />}>
          A referral link opens your company&apos;s{" "}
          <ScopedLink
            href="/company-settings/hiring-forms#hiring-quick-apply"
            className="text-primary hover:underline"
          >
            Quick apply form
          </ScopedLink>{" "}
          with the source set to Referral.
        </SettingsSectionNotice>
      }
    >
      <FormFieldset>
        <SwitchRow
          name="is_enabled"
          label="Referral program enabled"
          description={`Turn the referral program on or off for every company in ${organizationName}.`}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

const THRESHOLD_SUFFIX: Partial<Record<Values["payout_trigger"], string>> = {
  after_n_loads: "loads",
  after_n_days: "days",
};

function PayoutSection() {
  const { control } = useFormContext<Values>();
  const trigger = useWatch({ control, name: "payout_trigger" });
  return (
    <SettingsSection
      id="referral-payout"
      title="Payout"
      description="What a referral pays, who can earn it and when it is paid."
    >
      <FormFieldset>
        <PillRow
          name="bonus_amount"
          label="Bonus amount"
          description="Paid for each successful referral."
          decimal
          prefix="$"
          placeholder="500"
        />
        <SelectRow
          name="payout_eligibility"
          label="Payout eligibility"
          description="Who can earn the bonus."
          values={PAYOUT_ELIGIBILITY_VALUES}
          labels={PAYOUT_ELIGIBILITY_LABELS}
        />
        <SelectRow
          name="payout_trigger"
          label="Payout trigger"
          description="When the bonus is paid."
          values={PAYOUT_TRIGGER_VALUES}
          labels={PAYOUT_TRIGGER_LABELS}
        />
        <PillRow
          name="payout_threshold"
          label="Payout threshold"
          description="The N of “After N loads” or “After N days”."
          suffix={THRESHOLD_SUFFIX[trigger]}
          placeholder="0"
        />
      </FormFieldset>
    </SettingsSection>
  );
}

function TermsSection() {
  const { control } = useFormContext<Values>();
  return (
    <SettingsSection
      id="referral-terms"
      title="Terms"
      description="The program's terms, shown to the people who refer."
    >
      <FormFieldset>
        <div className="px-3 py-2.5">
          <EditTextareaField
            control={control}
            name="terms"
            label="Terms"
            placeholder="Referral program terms…"
            className="h-[120px]"
          />
        </div>
      </FormFieldset>
    </SettingsSection>
  );
}

/**
 * The steps referrers see. The backend derives them from the SAVED payout settings
 * (`steps` is read-only), so they follow an edit only once it is saved.
 */
function StepsSection({ settings }: { settings: HRSettingsRead }) {
  const { isDirty } = useFormContext<Values>().formState;
  const steps = fillReferralSteps(settings.steps, settings.bonus_amount);

  return (
    <SettingsSection
      id="referral-steps"
      title="Steps"
      description="How a referral works, as referrers see it. Set by the payout settings."
      action={
        isDirty ? (
          <span className="text-xs leading-[18px] text-label-tertiary">Updates after you save</span>
        ) : null
      }
    >
      {steps.length === 0 ? (
        <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">No steps yet.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-line">
          {steps.map((step, index) => (
            <li key={`${index}-${step.title}`} className="flex gap-3 px-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-sm leading-[19px] font-semibold text-label tabular-nums">
                {index + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 self-center">
                <p className="text-sm leading-5 font-medium break-words text-label">{step.title}</p>
                <p className="text-xs leading-[18px] break-words whitespace-pre-wrap text-label-secondary">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </SettingsSection>
  );
}

const SECTIONS = [
  { name: "referral-settings-payout", Section: PayoutSection },
  { name: "referral-settings-terms", Section: TermsSection },
] as const;

function ReferralSettingsForm({
  settings,
  organizationName,
}: {
  settings: HRSettingsRead;
  organizationName: string;
}) {
  const formId = useId();
  const canUpdate = useCan(PERMISSIONS.REFERRAL_SETTINGS_UPDATE);
  const save = useUpdateHrSettingsMutation();
  const isSaving = save.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(referralSettingsFormSchema),
    defaultValues: hrSettingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(hrSettingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const onSubmit = form.handleSubmit(
    async (values) => {
      try {
        const updated = await save.mutateAsync(referralSettingsFormValuesToPayload(values));
        loaded.current = updated;
        form.reset(hrSettingsToFormValues(updated));
        showSuccessToast("Referral settings saved.");
      } catch (error) {
        showApiErrorToast(error, "Could not save the referral settings.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  return (
    <SettingsFormLock locked={!canUpdate || isSaving}>
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3 pb-3">
          <ReportingBoundary name="referral-settings-program" variant="compact">
            <ProgramSection organizationName={organizationName} />
          </ReportingBoundary>
          {SECTIONS.map(({ name, Section }) => (
            <ReportingBoundary key={name} name={name} variant="compact">
              <Section />
            </ReportingBoundary>
          ))}
          <ReportingBoundary name="referral-settings-steps" variant="compact">
            <StepsSection settings={settings} />
          </ReportingBoundary>
        </form>
        {canUpdate ? (
          <SettingsSaveBar
            formId={formId}
            isDirty={isDirty}
            isSaving={isSaving}
            onDiscard={() => form.reset()}
          />
        ) : null}
      </Form>
    </SettingsFormLock>
  );
}

/**
 * Administration › HR › Referral settings. The referral program is the
 * ORGANIZATION's (doc 12 §2.15 "not per company"): one set of settings for every
 * company, whatever `?company=` says — the copy names the organization so nobody
 * reads a toggle as applying to the selected company only. One form (program,
 * payout, terms) saved with the sticky Discard / Save bar; read-only without
 * `referral_settings:update`. The steps below it are derived by the backend from the
 * saved settings and only shown. A referral link opens the company's Quick apply form.
 */
export function ReferralSettingsPage() {
  const organizationName = useOrg().name.trim() || "your organization";
  const query = useHrSettingsQuery();

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Referral settings"
        description={`The referral program of ${organizationName} — applies to every company in it.`}
      />
      {query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the referral settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ReferralSettingsForm settings={query.data} organizationName={organizationName} />
      )}
    </div>
  );
}
