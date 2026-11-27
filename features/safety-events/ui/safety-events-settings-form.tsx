"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Controller, FormProvider, useForm, useWatch, type Resolver } from "react-hook-form";

import type { SafetyEventSettingsRead } from "@/shared/api/generated/models";
import {
  SAFETY_COACHING_MAX_DUE_DAYS,
  SAFETY_COACHING_MIN_DUE_DAYS,
  SAFETY_DISCIPLINE_MAX_REVIEW_DAYS,
  SAFETY_DISCIPLINE_MIN_REVIEW_DAYS,
  SAFETY_SPEEDING_MAX_OVER_MPH,
  SAFETY_SPEEDING_MIN_OVER_MPH,
  SAFETY_TRAINING_REPEAT_MAX_DAYS,
  safetyEventSettingsFormSchema,
  type SafetyEventSettingsFormValues,
} from "@/shared/schemas";
import { EntitySelect, showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Switch } from "@/shared/ui/components/switch";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { useUpdateSafetyEventSettings } from "../hooks/use-safety-events";
import {
  defaultEventTypes,
  formValuesToPatch,
  readSettingsFieldErrors,
  settingsToFormValues,
  toggleEventType,
} from "../model/settings";

type Values = SafetyEventSettingsFormValues;

/** `driver_app_events` — what the driver app lists. */
const DRIVER_APP_EVENTS_OPTIONS: {
  value: Values["driverAppEvents"];
  label: string;
  description: string;
}[] = [
  {
    value: "coached",
    label: "Coached only",
    description: "Drivers see an event once safety has coached it, with the coaching note.",
  },
  {
    value: "all",
    label: "All events",
    description:
      "Drivers see every event as it comes in. Until it is coached it shows as Under review.",
  },
];

/**
 * "What goes to Telegram": the event types (from `options`), the speeding
 * margin and the status-line switch, then "Coaching" (days to coach, the
 * default coach) — one form, Save sends only what changed.
 * A background refetch re-seeds a clean form only. Read-only without
 * `safety_event:review` (no Save bar then). Renders into the page column:
 * the form, `children`, then the Save bar (it must be the column's last child).
 */
export function SafetyEventsSettingsForm({
  settings,
  canEdit,
  children,
}: {
  settings: SafetyEventSettingsRead;
  canEdit: boolean;
  /** Sections that save on their own, between the form and the sticky Save bar. */
  children?: ReactNode;
}) {
  const formId = useId();
  const save = useUpdateSafetyEventSettings();
  const form = useForm<Values>({
    resolver: zodResolver(safetyEventSettingsFormSchema) as unknown as Resolver<Values>,
    defaultValues: settingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;

  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(settingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const eventTypesDefault = useWatch({ control: form.control, name: "eventTypesDefault" });
  const eventTypes = useWatch({ control: form.control, name: "eventTypes" });
  const optionKeys = settings.options.map((o) => o.key);
  const recommended = defaultEventTypes(settings.options);
  const topicOptions = settings.topic_options ?? [];
  const locked = !canEdit || save.isPending;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const body = formValuesToPatch(values, loaded.current);
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(settingsToFormValues(read));
        showSuccessToast("Safety event settings saved.");
      } catch (error) {
        const fieldErrors = readSettingsFieldErrors(error);
        if (fieldErrors && fieldErrors.length > 0) {
          fieldErrors.forEach(({ field, message }, index) =>
            form.setError(
              field ?? "root.server",
              { type: "server", message },
              { shouldFocus: index === 0 },
            ),
          );
          return;
        }
        showApiErrorToast(error, "Couldn't save the settings.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  return (
    <SettingsFormLock locked={locked}>
      <FormProvider {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          {errors.root?.server?.message ? (
            <p role="alert" className="text-sm text-accent-red">
              {errors.root.server.message}
            </p>
          ) : null}
          <SettingsSection
            id="safety-events-telegram"
            title="What goes to Telegram"
            description={
              canEdit
                ? "Only events that arrive from now on are posted, once per safety group. The clip itself stays in Rooler."
                : "Only events that arrive from now on are posted, once per safety group. Changing this needs the Review safety events permission."
            }
            action={
              canEdit && !eventTypesDefault ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 px-3"
                  disabled={locked}
                  onClick={() => {
                    form.setValue("eventTypes", recommended, { shouldDirty: true });
                    form.setValue("eventTypesDefault", true, { shouldDirty: true });
                  }}
                >
                  Use the recommended set
                </Button>
              ) : null
            }
          >
            <FormFieldset>
              <SettingRow
                label="Event types"
                description={
                  eventTypesDefault
                    ? "The recommended set — it follows Rooler's defaults."
                    : "Your own choice."
                }
                error={errors.eventTypes?.message}
                warning={
                  eventTypes.length === 0
                    ? "No event type is chosen — nothing will be posted."
                    : undefined
                }
              >
                <Controller
                  control={form.control}
                  name="eventTypes"
                  render={({ field }) => (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-6 gap-y-2.5">
                      {settings.options.map((option) => {
                        const id = `${formId}-type-${option.key}`;
                        return (
                          <li key={option.key} className="flex items-center gap-2.5">
                            <Checkbox
                              id={id}
                              checked={field.value.includes(option.key)}
                              onCheckedChange={(checked) => {
                                field.onChange(
                                  toggleEventType(
                                    field.value,
                                    optionKeys,
                                    option.key,
                                    checked === true,
                                  ),
                                );
                                form.setValue("eventTypesDefault", false, { shouldDirty: true });
                              }}
                            />
                            <label htmlFor={id} className="text-sm text-label">
                              {option.label}
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                />
              </SettingRow>
              <SettingRow
                label="Post speeding from"
                description={`Miles per hour over the limit, ${SAFETY_SPEEDING_MIN_OVER_MPH}–${SAFETY_SPEEDING_MAX_OVER_MPH}. Slower speeding stays in Rooler only.`}
                htmlFor={`${formId}-speeding`}
                error={errors.speedingMinOverMph?.message}
                control={
                  <Controller
                    control={form.control}
                    name="speedingMinOverMph"
                    render={({ field, fieldState }) => (
                      <SettingsNumberInput
                        id={`${formId}-speeding`}
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        suffix="mph over"
                        invalid={Boolean(fieldState.error)}
                        disabled={locked}
                      />
                    )}
                  />
                }
              />
              <SettingRow
                label="Follow the review status"
                description="When someone reviews the event — here, in Telegram or in the driver app — the group message's status line is updated."
                htmlFor={`${formId}-status-updates`}
                control={
                  <Controller
                    control={form.control}
                    name="statusUpdates"
                    render={({ field }) => (
                      <Switch
                        id={`${formId}-status-updates`}
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                }
              />
              {topicOptions.length > 0 ? (
                <SettingRow
                  label="Split into topics by"
                  description="Only applies to groups with Topics turned on. Every message still names the driver and unit; only new messages follow a change."
                  error={errors.topicBy?.message}
                >
                  <Controller
                    control={form.control}
                    name="topicBy"
                    render={({ field }) => (
                      <RadioGroup
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={locked}
                        className="flex flex-wrap gap-x-6 gap-y-2.5"
                      >
                        {topicOptions.map((option) => {
                          const id = `${formId}-topic-${option.key}`;
                          return (
                            <div key={option.key} className="flex items-center gap-2.5">
                              <RadioGroupItem id={id} value={option.key} />
                              <label htmlFor={id} className="text-sm text-label">
                                {option.label}
                              </label>
                            </div>
                          );
                        })}
                      </RadioGroup>
                    )}
                  />
                </SettingRow>
              ) : null}
            </FormFieldset>
          </SettingsSection>
          <SettingsSection
            id="safety-events-coaching"
            title="Coaching"
            description="Marking an event needs coaching gives it to this person, due this many days later."
          >
            <FormFieldset>
              <SettingRow
                label="Days to coach"
                description={`${SAFETY_COACHING_MIN_DUE_DAYS}–${SAFETY_COACHING_MAX_DUE_DAYS} days after the coaching opens. Events that join an open coaching keep its due date.`}
                htmlFor={`${formId}-coaching-days`}
                error={errors.coachingDueDays?.message}
                control={
                  <Controller
                    control={form.control}
                    name="coachingDueDays"
                    render={({ field, fieldState }) => (
                      <SettingsNumberInput
                        id={`${formId}-coaching-days`}
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        suffix="days"
                        invalid={Boolean(fieldState.error)}
                        disabled={locked}
                      />
                    )}
                  />
                }
              />
              <SettingRow
                label="Default coach"
                description="Left empty, the first safety personnel member coaches, else whoever marks the event."
                htmlFor={`${formId}-coach`}
                error={errors.trainingOwnerUuid?.message}
                control={
                  <Controller
                    control={form.control}
                    name="trainingOwnerUuid"
                    render={({ field }) => (
                      <EntitySelect
                        entityType="user"
                        triggerId={`${formId}-coach`}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Safety personnel"
                        allowNone
                        disabled={locked}
                        className="w-60"
                      />
                    )}
                  />
                }
              />
              <SettingRow
                label="Repeat lessons"
                description={`A driver who passed the same lesson within this many days gets a coach call instead of the quiz again. Up to ${SAFETY_TRAINING_REPEAT_MAX_DAYS} days. 0 means never: a repeat gets the usual lesson.`}
                htmlFor={`${formId}-repeat-window`}
                error={errors.trainingRepeatWindowDays?.message}
                control={
                  <Controller
                    control={form.control}
                    name="trainingRepeatWindowDays"
                    render={({ field, fieldState }) => (
                      <SettingsNumberInput
                        id={`${formId}-repeat-window`}
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        suffix="days"
                        invalid={Boolean(fieldState.error)}
                        disabled={locked}
                      />
                    )}
                  />
                }
              />
              <SettingRow
                label="Show drivers their events"
                description="What drivers see in their app. Dismissed events never show to drivers."
                error={errors.driverAppEvents?.message}
              >
                <Controller
                  control={form.control}
                  name="driverAppEvents"
                  render={({ field }) => (
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={locked}
                      className="flex flex-col gap-2.5"
                    >
                      {DRIVER_APP_EVENTS_OPTIONS.map((option) => {
                        const id = `${formId}-driver-app-events-${option.value}`;
                        return (
                          <div key={option.value} className="flex items-start gap-2.5">
                            <RadioGroupItem id={id} value={option.value} className="mt-0.5" />
                            <label htmlFor={id} className="text-sm text-label">
                              {option.label}
                              <span className="block text-label-secondary">
                                {option.description}
                              </span>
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
            id="safety-events-warnings"
            title="Warnings and charges"
            description="A warning letter or charge waits until someone reviews its event. Nothing goes to the driver before that."
          >
            <FormFieldset>
              <SettingRow
                label="Days to review"
                description={`${SAFETY_DISCIPLINE_MIN_REVIEW_DAYS}–${SAFETY_DISCIPLINE_MAX_REVIEW_DAYS} days. After that, safety gets a task to review the event.`}
                htmlFor={`${formId}-review-days`}
                error={errors.disciplineReviewDays?.message}
                control={
                  <Controller
                    control={form.control}
                    name="disciplineReviewDays"
                    render={({ field, fieldState }) => (
                      <SettingsNumberInput
                        id={`${formId}-review-days`}
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        suffix="days"
                        invalid={Boolean(fieldState.error)}
                        disabled={locked}
                      />
                    )}
                  />
                }
              />
            </FormFieldset>
          </SettingsSection>
        </form>
        {children}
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
      </FormProvider>
    </SettingsFormLock>
  );
}
