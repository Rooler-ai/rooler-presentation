"use client";

import { useEffect, useId, useRef } from "react";
import { Controller, useForm, useFormContext } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { PayrollSettingsRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary, showApiErrorToast, showSuccessToast } from "@/shared/ui";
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
import {
  digitsOnly,
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsPageHeader,
  SettingsPillInput,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { usePayrollSettingsQuery } from "../hooks/use-payroll-settings-query";
import { useSavePayrollSettingsMutation } from "../hooks/use-payroll-settings-mutations";
import {
  WEEK_DAY_LABELS,
  WEEK_DAY_VALUES,
  payrollSettingsFormSchema,
  payrollSettingsFormValuesToPayload,
  payrollSettingsToFormValues,
  type PayrollSettingsFormValues,
} from "../lib/payroll-settings-form.schema";

type Values = PayrollSettingsFormValues;

const AUTO_SEND_FIELDS = [
  {
    name: "auto_send_mobile",
    label: "Auto send mobile",
    description: "Automatically deliver settlements to the driver mobile app.",
  },
  {
    name: "auto_send_email",
    label: "Auto send email",
    description: "Automatically email settlements to drivers.",
  },
  {
    name: "auto_send_telegram",
    label: "Auto send Telegram",
    description: "Automatically send settlements over Telegram.",
  },
] as const;

function SwitchRow({
  name,
  label,
  description,
}: {
  name: (typeof AUTO_SEND_FIELDS)[number]["name"];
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

function PayPeriodSection() {
  const { control } = useFormContext<Values>();
  return (
    <SettingsSection
      id="payroll-pay-period"
      title="Pay period"
      description="When the payroll week starts and how long pay is held."
    >
      <FormFieldset>
        <Controller
          control={control}
          name="week_start_day"
          render={({ field, fieldState }) => (
            <SettingRow
              label="Week start day"
              description="The first day of the payroll week."
              error={fieldState.error?.message}
              control={
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger ref={field.ref} className="h-8 w-44" aria-label="Week start day">
                    <SelectValue placeholder="Select a day" />
                  </SelectTrigger>
                  <SelectContent>
                    {WEEK_DAY_VALUES.map((day) => (
                      <SelectItem key={day} value={day}>
                        {WEEK_DAY_LABELS[day]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          )}
        />
        <Controller
          control={control}
          name="default_hold_weeks"
          render={({ field, fieldState }) => (
            <SettingRow
              label="Default hold weeks"
              description="Weeks a settlement is held by default."
              error={fieldState.error?.message}
              control={
                <SettingsPillInput
                  ref={field.ref}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  sanitize={digitsOnly}
                  inputMode="numeric"
                  suffix="weeks"
                  placeholder="0"
                  invalid={Boolean(fieldState.error)}
                  aria-label="Default hold weeks"
                />
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

function AutoSendSection() {
  return (
    <SettingsSection
      id="payroll-auto-send"
      title="Auto send"
      description="Where settlements go once they are ready."
    >
      <FormFieldset>
        {AUTO_SEND_FIELDS.map((item) => (
          <SwitchRow key={item.name} {...item} />
        ))}
      </FormFieldset>
    </SettingsSection>
  );
}

/** Office employees are paid by the month — nothing to do with the drivers' payroll week above. */
function EmployeePaySection() {
  const { control } = useFormContext<Values>();
  return (
    <SettingsSection
      id="payroll-employee-pay"
      title="Office employees"
      description="When employees on a monthly contract are paid."
    >
      <FormFieldset>
        <Controller
          control={control}
          name="employee_pay_day"
          render={({ field, fieldState }) => (
            <SettingRow
              label="Pay day"
              description="The day of the month employees are paid for the month before: with 5, November is due on December 5. In a shorter month, 31 means its last day. Leave it empty for no due date."
              error={fieldState.error?.message}
              control={
                <SettingsPillInput
                  ref={field.ref}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  sanitize={digitsOnly}
                  inputMode="numeric"
                  suffix="day"
                  placeholder="—"
                  invalid={Boolean(fieldState.error)}
                  aria-label="Employees' pay day"
                />
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

const SECTIONS = [
  { name: "payroll-settings-pay-period", Section: PayPeriodSection },
  { name: "payroll-settings-auto-send", Section: AutoSendSection },
  { name: "payroll-settings-employee-pay", Section: EmployeePaySection },
] as const;

function PayrollSettingsForm({ settings }: { settings: PayrollSettingsRead | null }) {
  const formId = useId();
  const canUpdate = useCan(PERMISSIONS.PAYROLL_SETTINGS_UPDATE);
  const save = useSavePayrollSettingsMutation();
  const isSaving = save.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(payrollSettingsFormSchema),
    defaultValues: payrollSettingsToFormValues(settings),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(payrollSettingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync(payrollSettingsFormValuesToPayload(values));
      loaded.current = saved;
      form.reset(payrollSettingsToFormValues(saved));
      showSuccessToast("Payroll settings saved.");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not save payroll settings");
    }
  });

  return (
    <SettingsFormLock locked={!canUpdate || isSaving}>
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3 pb-3">
          {SECTIONS.map(({ name, Section }) => (
            <ReportingBoundary key={name} name={name} variant="compact">
              <Section />
            </ReportingBoundary>
          ))}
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
 * Administration › Payroll — the company's payroll defaults (a per-company
 * singleton under `RequireSingleCompany`). One form saved with the sticky
 * Discard / Save bar; read-only without `payroll_settings:update`. A company
 * that never saved its settings reads as `null` (the 404) and gets the
 * backend's defaults — that is data, not a failed read.
 */
export function PayrollSettingsPage() {
  const query = usePayrollSettingsQuery();

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Payroll settings"
        description="Company-level defaults applied when generating payroll."
      />
      {/* Data first (`null` included): a failed background refetch keeps the data
          and must not unmount a dirty form. */}
      {query.data !== undefined ? (
        <PayrollSettingsForm settings={query.data} />
      ) : query.isError ? (
        <CompactErrorFallback
          message="Couldn't load the payroll settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      )}
    </div>
  );
}
