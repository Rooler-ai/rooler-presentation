"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef } from "react";
import { Controller, useForm, type FieldPath, type Resolver } from "react-hook-form";

import type { CitationSettingsRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { citationSettingsFormSchema, type CitationSettingsFormValues } from "@/shared/schemas";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Switch } from "@/shared/ui/components/switch";
import { useSingleCompanyId } from "@/shared/tenancy";
import { EntitySelect } from "@/shared/ui/entity-select";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { useSaveTicketSettings } from "../hooks/use-ticket-settings";
import { ticketSettingsFormValuesToBody, ticketSettingsToFormValues } from "../model/settings";
import { ClosedDaysInput } from "./closed-days-input";
import { ReminderDaysInput } from "./reminder-days-input";
import { WeekdayToggles } from "./weekday-toggles";

type Values = CitationSettingsFormValues;

type NumberField = Extract<
  FieldPath<Values>,
  "courtDateMissingDays" | "resultReminderEveryDays" | "seriousSpeedMph" | "convictionNoticeDays"
>;

type SwitchField = Extract<FieldPath<Values>, "noticesForNonCdl" | "observeFederalHolidays">;

const LIKELY_ACTION_OPTIONS: { value: Values["likelyAction"]; label: string; help: string }[] = [
  {
    value: "hold",
    label: "Hold dispatch until reviewed",
    help: "A driver recorded as a CDL or CLP holder can't be dispatched until someone reviews the likely disqualification and releases the hold.",
  },
  {
    value: "warn",
    label: "Warn only",
    help: "Rooler shows the likely disqualification and makes the review card, but never holds dispatch.",
  },
];

/**
 * "Tickets" settings (handoff safety 14 §1): the court / plead-by reminder
 * days, when a court date counts as missing, how often "Record the court
 * result" repeats, the 383.51 speed line and what a likely disqualification
 * does (the window itself is fixed: read-only sentence), the 383.31 notices,
 * the business days behind the 383.33 deadline and the default ticket owner. One form, Save sends only what changed. Read-only
 * without `citation:settings` (no Save bar then). The Save bar must be the
 * page column's last child.
 */
export function TicketSettingsForm({
  settings,
  canEdit,
}: {
  settings: CitationSettingsRead;
  canEdit: boolean;
}) {
  const formId = useId();
  const companyUuid = useSingleCompanyId();
  const save = useSaveTicketSettings();
  const form = useForm<Values>({
    resolver: zodResolver(citationSettingsFormSchema) as unknown as Resolver<Values>,
    defaultValues: ticketSettingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;

  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(ticketSettingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const locked = !canEdit || save.isPending;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const body = ticketSettingsFormValuesToBody(values, loaded.current);
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(ticketSettingsToFormValues(read));
        showSuccessToast("Ticket settings saved.");
      } catch (error) {
        if (httpStatusOf(error) === 422) {
          // "Pick the owner from this company's people." / a reminder-day message: shown on the form.
          form.setError("root.server", {
            type: "server",
            message: getApiErrorMessage(error, "Check the highlighted settings."),
          });
          return;
        }
        showApiErrorToast(error, "Couldn't save the ticket settings.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  const numberRow = (name: NumberField, label: string, description: string, suffix?: string) => (
    <SettingRow
      label={label}
      description={description}
      htmlFor={`${formId}-${name}`}
      error={errors[name]?.message}
      control={
        <Controller
          control={form.control}
          name={name}
          render={({ field, fieldState }) => (
            <SettingsNumberInput
              id={`${formId}-${name}`}
              ref={field.ref}
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              suffix={suffix}
              invalid={Boolean(fieldState.error)}
              disabled={locked}
            />
          )}
        />
      }
    />
  );

  const switchRow = (name: SwitchField, label: string, description: string) => (
    <SettingRow
      label={label}
      description={description}
      htmlFor={`${formId}-${name}`}
      error={errors[name]?.message}
      control={
        <Controller
          control={form.control}
          name={name}
          render={({ field }) => (
            <Switch
              id={`${formId}-${name}`}
              checked={field.value}
              onCheckedChange={field.onChange}
              disabled={locked}
            />
          )}
        />
      }
    />
  );

  return (
    <SettingsFormLock locked={locked}>
      <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
        {errors.root?.server?.message ? (
          <p role="alert" className="text-sm text-accent-red">
            {errors.root.server.message}
          </p>
        ) : null}

        <SettingsSection
          id="tickets-reminders"
          title="Reminders"
          description="Rooler sends these as task cards to the ticket's owner, else the default owner below."
          action={
            settings.is_default ? (
              <span className="text-xs text-label-tertiary">Using the defaults</span>
            ) : null
          }
        >
          <FormFieldset>
            <SettingRow
              label="Before the court date"
              description="Days before court to remind (up to 6, from 1 to 120)."
              error={errors.courtReminderDays?.message ?? errors.courtReminderDays?.root?.message}
            >
              <Controller
                control={form.control}
                name="courtReminderDays"
                render={({ field, fieldState }) => (
                  <ReminderDaysInputField
                    value={field.value}
                    onChange={field.onChange}
                    disabled={locked}
                    invalid={Boolean(fieldState.error)}
                    label="Days before the court date"
                  />
                )}
              />
            </SettingRow>
            <SettingRow
              label="Before the plead-by date"
              description="Days before the plead-by date to remind (up to 6, from 1 to 120)."
              error={
                errors.pleadByReminderDays?.message ?? errors.pleadByReminderDays?.root?.message
              }
            >
              <Controller
                control={form.control}
                name="pleadByReminderDays"
                render={({ field, fieldState }) => (
                  <ReminderDaysInputField
                    value={field.value}
                    onChange={field.onChange}
                    disabled={locked}
                    invalid={Boolean(fieldState.error)}
                    label="Days before the plead-by date"
                  />
                )}
              />
            </SettingRow>
            {numberRow(
              "courtDateMissingDays",
              "Court date missing",
              "A fought ticket with no court date this many days after the ticket date shows “Court date missing”.",
              "days",
            )}
            {numberRow(
              "resultReminderEveryDays",
              "Record the court result",
              "After court, the “Record the court result” card repeats this often.",
              "days",
            )}
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="tickets-disqualification"
          title="Serious violations (383.51)"
          description="Two serious convictions from separate incidents inside the window mean a likely 60-day CDL disqualification; three or more mean 120."
        >
          <FormFieldset>
            {settings.window ? <SettingRow label="Window" description={settings.window} /> : null}
            {numberRow(
              "seriousSpeedMph",
              "Serious speeding",
              "Speeding counts as serious at this many mph over the limit or more (federal: 15; you can only go lower).",
              "mph",
            )}
            <SettingRow
              label="On a likely disqualification"
              description="What Rooler does while a likely CDL disqualification waits for review."
              error={errors.likelyAction?.message}
            >
              <Controller
                control={form.control}
                name="likelyAction"
                render={({ field }) => (
                  <RadioGroup
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={locked}
                    aria-label="On a likely disqualification"
                    className="flex flex-col gap-3"
                  >
                    {LIKELY_ACTION_OPTIONS.map((option) => {
                      const id = `${formId}-likely-${option.value}`;
                      return (
                        <div key={option.value} className="flex items-start gap-2.5">
                          <RadioGroupItem id={id} value={option.value} className="mt-0.5" />
                          <label htmlFor={id} className="flex flex-col gap-0.5">
                            <span className="text-sm text-label">{option.label}</span>
                            <span className="text-xs text-label-secondary">{option.help}</span>
                          </label>
                        </div>
                      );
                    })}
                  </RadioGroup>
                )}
              />
            </SettingRow>
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="tickets-notices"
          title="Conviction notices (383.31)"
          description="When a ticket becomes a conviction, the driver owes the company a signed written notice."
        >
          <FormFieldset>
            {numberRow(
              "convictionNoticeDays",
              "Notice due",
              "The driver's notice is due this many days after the conviction (federal: 30).",
              "days",
            )}
            {switchRow(
              "noticesForNonCdl",
              "Drivers without a CDL too",
              "The rule covers CDL and CLP holders only. Turn this on to ask every driver for a notice.",
            )}
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="tickets-business-days"
          title="Business days (383.33)"
          description="A license suspension or disqualification notice is due by 11:59 PM of the next business day, home terminal time. These are the days that count."
        >
          <FormFieldset>
            <SettingRow
              label="Open on"
              description="Pick at least one day."
              error={errors.businessWeekdays?.message ?? errors.businessWeekdays?.root?.message}
            >
              <Controller
                control={form.control}
                name="businessWeekdays"
                render={({ field }) => (
                  <WeekdayToggles
                    value={field.value}
                    onChange={field.onChange}
                    disabled={locked}
                    aria-label="Business days"
                  />
                )}
              />
            </SettingRow>
            {switchRow(
              "observeFederalHolidays",
              "Closed on federal holidays",
              "Federal holidays don't count as business days.",
            )}
            <SettingRow
              label="Other closed days"
              description="Extra days the office is closed."
              error={errors.closedDays?.message ?? errors.closedDays?.root?.message}
            >
              <Controller
                control={form.control}
                name="closedDays"
                render={({ field }) => (
                  <ClosedDaysInput
                    value={field.value}
                    onChange={field.onChange}
                    disabled={locked}
                  />
                )}
              />
            </SettingRow>
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="tickets-owner"
          title="Default owner"
          description="Who gets a ticket's reminders when the ticket has no owner. With none, everyone who can manage tickets gets them until someone takes it."
        >
          <FormFieldset>
            <SettingRow
              label="Ticket owner"
              error={errors.defaultOwnerUserUuid?.message}
              control={
                <Controller
                  control={form.control}
                  name="defaultOwnerUserUuid"
                  render={({ field }) => (
                    <EntitySelect
                      entityType="user"
                      // The owner must be one of this company's people (the backend 422s otherwise).
                      params={companyUuid ? { companyUuid } : undefined}
                      value={field.value}
                      onChange={(next) => field.onChange(next ?? null)}
                      allowNone
                      placeholder="No default owner"
                      disabled={locked}
                      className="w-64"
                    />
                  )}
                />
              }
            />
          </FormFieldset>
        </SettingsSection>
      </form>
      {canEdit ? (
        <SettingsSaveBar
          formId={formId}
          isDirty={isDirty}
          isSaving={save.isPending}
          onDiscard={() => {
            form.reset();
            form.clearErrors();
          }}
        />
      ) : null}
    </SettingsFormLock>
  );
}

/** `ReminderDaysInput` bound to a row (the label doubles as its accessible name). */
function ReminderDaysInputField({
  value,
  onChange,
  disabled,
  invalid,
  label,
}: {
  value: number[];
  onChange: (days: number[]) => void;
  disabled: boolean;
  invalid: boolean;
  label: string;
}) {
  return (
    <div className="mt-2">
      <ReminderDaysInput
        value={value}
        onChange={onChange}
        disabled={disabled}
        invalid={invalid}
        aria-label={label}
      />
    </div>
  );
}
