"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { CompanyHiringSettings } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  AI_CALL_NOT_INTERESTED,
  AI_CALL_VOICEMAIL,
  aiCallSettingsFormSchema,
  type AiCallSettingsFormValues,
} from "@/shared/schemas";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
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
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsSaveBar,
  SettingsNumberInput,
  SettingsPillInput,
  SettingsSection,
} from "@/shared/ui/settings-page";

import {
  useCompanyHiringSettingsQuery,
  useSaveCompanyHiringSettingsMutation,
} from "../../hooks/use-company-hiring-settings";
import {
  aiCallSettingsChanges,
  aiCallSettingsFormPath,
  aiCallSettingsToForm,
  aiCallTriggerRows,
  type AiCallTriggerRow,
} from "../../lib/ai-call-settings";
import { readSettingsSaveFailure } from "../../lib/server-errors";

type Values = AiCallSettingsFormValues;

const NOT_INTERESTED_LABEL: Record<(typeof AI_CALL_NOT_INTERESTED)[number], string> = {
  flag: "Flag it for a person",
  archive: "Archive the case",
};

const VOICEMAIL_LABEL: Record<(typeof AI_CALL_VOICEMAIL)[number], string> = {
  last_try: "On the last try",
  every_try: "On every try",
  hang_up: "Never, hang up",
};

function NumberRow({
  name,
  label,
  description,
  suffix,
  control,
}: {
  name: "ai_call_max_attempts" | "ai_call_min_gap_hours";
  label: string;
  description: string;
  suffix: string;
  control: Control<Values>;
}) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SettingRow
          label={label}
          description={description}
          htmlFor={id}
          error={fieldState.error?.message}
          control={
            <SettingsNumberInput
              id={id}
              ref={field.ref}
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              suffix={suffix}
              invalid={Boolean(fieldState.error)}
            />
          }
        />
      )}
    />
  );
}

function SelectRow<N extends "ai_call_not_interested" | "ai_call_voicemail">({
  name,
  label,
  description,
  options,
  control,
}: {
  name: N;
  label: string;
  description: string;
  options: Record<Values[N], string>;
  control: Control<Values>;
}) {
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
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger ref={field.ref} className="h-8 w-48" aria-label={label}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.entries(options) as [string, string][]).map(([value, text]) => (
                  <SelectItem key={value} value={value}>
                    {text}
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

/**
 * One item of When to call (`ai_call_triggers.<item>`): the switch on = call
 * this many hours after the item started waiting; off = `null`, never. Turning
 * it back on restores the last number.
 */
function TriggerRow({ row, control }: { row: AiCallTriggerRow; control: Control<Values> }) {
  const switchId = useId();
  const lastHours = useRef<number | null>(null);
  return (
    <Controller
      control={control}
      name={`ai_call_triggers.${row.item}`}
      render={({ field, fieldState }) => {
        const on = field.value !== null;
        if (on && Number.isFinite(field.value)) lastHours.current = field.value;
        return (
          <SettingRow
            label={row.label}
            htmlFor={switchId}
            error={fieldState.error?.message}
            control={
              <div className="flex shrink-0 items-center gap-3 text-sm text-label-secondary">
                {on ? (
                  <SettingsNumberInput
                    ref={field.ref}
                    value={field.value ?? Number.NaN}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    prefix="after"
                    suffix="hours"
                    invalid={Boolean(fieldState.error)}
                    aria-label={`${row.label}: hours before the AI call`}
                  />
                ) : (
                  <span className="text-label-tertiary">Never</span>
                )}
                <Switch
                  id={switchId}
                  checked={on}
                  aria-label={`AI call for ${row.label}`}
                  onCheckedChange={(next) =>
                    field.onChange(next ? (lastHours.current ?? row.defaultHours) : null)
                  }
                />
              </div>
            }
          />
        );
      }}
    />
  );
}

function AiCallSettingsForm({ settings }: { settings: CompanyHiringSettings }) {
  const formId = useId();
  const gapsId = useId();
  const goodFitId = useId();
  const canEdit = useCan(PERMISSIONS.HIRING_SETTINGS_UPDATE);
  const triggerRows = useMemo(
    () => aiCallTriggerRows(Object.keys(settings.ai_call_triggers ?? {})),
    [settings.ai_call_triggers],
  );
  const save = useSaveCompanyHiringSettingsMutation();
  const form = useForm<Values>({
    resolver: zodResolver(aiCallSettingsFormSchema),
    defaultValues: aiCallSettingsToForm(settings),
    mode: "onTouched",
  });
  const { isDirty } = form.formState;

  // A refetch (a teammate's save, the hiring rules card's save) re-seeds a clean form only.
  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(aiCallSettingsToForm(settings));
  }, [settings, isDirty, form]);

  const isSaving = save.isPending;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const body = aiCallSettingsChanges(aiCallSettingsToForm(loaded.current), values);
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(aiCallSettingsToForm(read));
        showSuccessToast("AI call settings saved.");
      } catch (error) {
        const failure = readSettingsSaveFailure(error);
        if (failure?.kind === "validation") {
          const placed = new Set<string>();
          for (const problem of failure.errors) {
            const path = aiCallSettingsFormPath(problem.field, form.getValues());
            if (!path || placed.has(path)) continue;
            form.setError(
              path,
              { type: "server", message: problem.message },
              { shouldFocus: placed.size === 0 },
            );
            placed.add(path);
          }
          showApiErrorToast(error, failure.message);
          return;
        }
        showApiErrorToast(error, "Could not save the AI call settings.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  return (
    <>
      <SettingsFormLock locked={!canEdit || isSaving}>
        <form id={formId} onSubmit={(event) => void onSubmit(event)} noValidate>
          <FormFieldset>
            <SettingsSection
              id="hiring-ai-calls"
              title="How calls go"
              description="Tries, voicemail, what the call's answer changes, and when automatic calls start. Automatic calls go out only while the switch above is on."
            >
              <NumberRow
                name="ai_call_max_attempts"
                label="Tries"
                description="How many times the AI tries when nobody answers or voicemail picks up."
                suffix="tries"
                control={form.control}
              />
              <Controller
                control={form.control}
                name="ai_call_retry_gaps_hours"
                render={({ field, fieldState }) => (
                  <SettingRow
                    label="Hours between tries"
                    description="One number per gap, separated by commas. The last one repeats. Tries are moved to 8 AM–8 PM in the driver's time zone."
                    htmlFor={gapsId}
                    error={fieldState.error?.message}
                    control={
                      <SettingsPillInput
                        id={gapsId}
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        sanitize={(raw) => raw.replace(/[^\d,\s]/g, "")}
                        suffix="hours"
                        invalid={Boolean(fieldState.error)}
                        inputClassName="w-28"
                      />
                    }
                  />
                )}
              />
              <SelectRow
                name="ai_call_voicemail"
                label="Leave a voicemail"
                description="When voicemail picks up: leave one message on the last try, on every try, or hang up."
                options={VOICEMAIL_LABEL}
                control={form.control}
              />
              <SelectRow
                name="ai_call_not_interested"
                label="When the driver is not interested"
                description="Flag it on the card for a person to look at, or archive the case as Withdrew · Other."
                options={NOT_INTERESTED_LABEL}
                control={form.control}
              />
              <Controller
                control={form.control}
                name="ai_call_good_fit_moves_stage"
                render={({ field }) => (
                  <SettingRow
                    label="Move good fits to Applicant"
                    description="When a screening call finds the driver qualified (has a CDL, still interested), the case moves from Lead to Applicant."
                    htmlFor={goodFitId}
                    control={
                      <Switch
                        id={goodFitId}
                        ref={field.ref}
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    }
                  />
                )}
              />
              <NumberRow
                name="ai_call_min_gap_hours"
                label="Time between calls to one driver"
                description="The least time between two automatic AI calls to the same driver."
                suffix="hours"
                control={form.control}
              />

              {triggerRows.length > 0 ? (
                <>
                  <div className="flex flex-col gap-0.5 px-3 pt-4 pb-1">
                    <h3 className="text-sm leading-5 font-semibold text-label">When to call</h3>
                    <p className="text-xs leading-[18px] text-label-secondary">
                      An automatic AI call goes out this many hours after the item started waiting.
                      Items waiting more than 2 days are never called, so turning one on
                      doesn&apos;t call the backlog.
                    </p>
                  </div>
                  {triggerRows.map((row) => (
                    <TriggerRow key={row.item} row={row} control={form.control} />
                  ))}
                </>
              ) : null}
            </SettingsSection>
          </FormFieldset>
        </form>
      </SettingsFormLock>
      {/* The page's sticky Discard / Save band, like Hiring pipeline's: this card is the page's only form. */}
      {canEdit ? (
        <SettingsSaveBar
          formId={formId}
          isDirty={isDirty}
          isSaving={isSaving}
          onDiscard={() => form.reset()}
        />
      ) : null}
    </>
  );
}

/**
 * The company's AI call settings (the `ai_call_*` keys of `GET/PUT
 * /hr/hiring/settings/company`) on the Hiring pipeline page, next to the
 * hiring rules card and sharing its query: how many tries and how far apart,
 * voicemail, what a "not interested" or a good fit does, the least gap between
 * calls to one driver, and per waiting item when an automatic call goes out.
 * Automatic calls run only while the Quick apply `ai_screening_call` switch is
 * on. Save sends only what changed (of the triggers, only the changed items);
 * a 422 lands on its field. `hiring_settings:read` / `:update`.
 */
export function AiCallSettingsCard() {
  const query = useCompanyHiringSettingsQuery();
  if (query.isPending) return <Skeleton className="h-48 rounded-2xl" />;
  if (query.isError || !query.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load the AI call settings."
        onRetry={() => void query.refetch()}
      />
    );
  }
  return <AiCallSettingsForm settings={query.data} />;
}
