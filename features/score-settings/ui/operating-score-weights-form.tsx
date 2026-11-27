"use client";

import { useEffect, useId, useRef } from "react";
import {
  Controller,
  useForm,
  useFormState,
  useWatch,
  type Control,
  type FieldPath,
  type Resolver,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ScoreSettingsRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";
import { Switch } from "@/shared/ui/components/switch";
import { IconClock, IconInfoCircle } from "@/shared/ui/icons";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsSaveBar,
  SettingsSection,
  SettingsSectionNotice,
} from "@/shared/ui/settings-page";

import { useSaveScoreSettingsMutation } from "../hooks/use-score-settings";
import {
  DRIVER_APP_ROWS,
  OPERATING_WEIGHT_ROWS,
  formValuesToScoreSettingsUpdate,
  operatingWeightsFormSchema,
  scoreSettingsToFormValues,
  sumWeights,
  weightsTotalError,
  type OperatingScoreKind,
  type OperatingWeightsFormValues,
} from "../model/weights";

type Values = OperatingWeightsFormValues;

const SAVE_FALLBACK = "Could not save the score settings.";

type GroupDef = {
  kind: OperatingScoreKind;
  title: string;
  description: string;
};

const GROUPS: readonly GroupDef[] = [
  {
    kind: "behavioral",
    title: "Behavioral score",
    description:
      "Rates each driver on how they work with you: on time at stops, pre-trip inspections, communication and reviews from your team.",
  },
  {
    kind: "truck_health",
    title: "Truck health score",
    description:
      "Rates each truck's condition from its repairs, maintenance, fault codes, inspections and fuel economy.",
  },
];

const UNIT_SCORE_OFF_NOTE =
  "The unit score is off for this company. These weights take effect once it's turned on.";

const BetaBadge = () => (
  <Badge
    variant="outline"
    className="h-[18px] border-accent-violet/30 bg-accent-violet/10 px-1.5 text-[10px] leading-none font-semibold tracking-wider text-accent-violet uppercase"
  >
    Beta
  </Badge>
);

const GroupTotal = ({ control, kind }: { control: Control<Values>; kind: OperatingScoreKind }) => {
  const weights = useWatch({ control, name: kind });
  const total = sumWeights(weights);
  const hidden = weights?.hos;
  const error = weightsTotalError(total);
  return (
    <div className="flex flex-col gap-1 px-3 py-2.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm leading-5 font-medium text-label-secondary">Total</span>
        <span
          className={cn("text-sm leading-5 font-medium", error ? "text-accent-red" : "text-label")}
          aria-live="polite"
        >
          {total}%
        </span>
      </div>
      {typeof hidden === "number" && hidden > 0 ? (
        <p className="text-xs leading-[18px] text-label-tertiary">
          Includes {hidden}% set aside for hours of service, which isn&apos;t scored yet.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs leading-[18px] text-accent-red">
          {error}
        </p>
      ) : null}
    </div>
  );
};

/** One score's weight rows and their total — each row a `SettingRow` with a % box. */
const WeightRows = ({ control, kind }: { control: Control<Values>; kind: OperatingScoreKind }) => (
  <>
    {OPERATING_WEIGHT_ROWS[kind].map((row) => {
      const name = `${kind}.${row.key}` as FieldPath<Values>;
      const inputId = `operating-weight-${kind}-${row.key}`;
      return (
        <Controller
          key={row.key}
          control={control}
          name={name}
          render={({ field, fieldState }) => (
            <SettingRow
              label={row.label}
              description={row.description}
              htmlFor={inputId}
              error={fieldState.error?.message}
              control={
                <SettingsNumberInput
                  id={inputId}
                  name={field.name}
                  ref={field.ref}
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  prefix="%:"
                  invalid={Boolean(fieldState.error)}
                />
              }
            />
          )}
        />
      );
    })}
    <GroupTotal control={control} kind={kind} />
  </>
);

const WeightGroup = ({ control, group }: { control: Control<Values>; group: GroupDef }) => (
  <div className="flex min-w-0 flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
    <div className="flex flex-col gap-0.5 p-3">
      <h3 className="text-base leading-6 font-medium text-label">{group.title}</h3>
      <p className="text-sm leading-5 text-label-secondary">{group.description}</p>
    </div>
    <WeightRows control={control} kind={group.kind} />
  </div>
);

/**
 * The unit score (beta) in its own section under the operating scores: it blends
 * the other scores rather than rating one thing, and sits behind the `unit-score`
 * feature. It always shows so its weights can be prepared; while the feature is
 * off for the company, the notice says they take effect once it is turned on.
 * Same form and Save bar as the rest of the tab.
 */
const UnitScoreSection = ({
  control,
  unitScoreOn,
}: {
  control: Control<Values>;
  unitScoreOn: boolean;
}) => (
  <SettingsSection
    id="unit-score"
    title={
      <span className="flex flex-wrap items-center gap-2">
        Unit score
        <BetaBadge />
      </span>
    }
    description="Combines a truck's health with the safety and behavioral scores of the driver currently in it. The weights must add up to 100."
    notice={
      unitScoreOn ? null : (
        <SettingsSectionNotice icon={<IconInfoCircle aria-hidden />}>
          {UNIT_SCORE_OFF_NOTE}
        </SettingsSectionNotice>
      )
    }
  >
    <FormFieldset>
      <WeightRows control={control} kind="unit" />
    </FormFieldset>
  </SettingsSection>
);

/**
 * Which scores drivers see in the Rooler driver app (`driver_app`). Part of this
 * form: Save sends only the switch that changed (`{driver_app: {safety: true}}`).
 */
const DriverAppSection = ({ control }: { control: Control<Values> }) => (
  <SettingsSection
    id="driver-app-scores"
    title="Driver app"
    description="Which scores drivers see in the Rooler driver app. Both are off until you turn them on."
  >
    <FormFieldset>
      {DRIVER_APP_ROWS.map((row) => (
        <Controller
          key={row.key}
          control={control}
          name={`driver_app.${row.key}`}
          render={({ field }) => (
            <SettingRow
              label={row.label}
              description={row.description}
              control={
                <Switch
                  ref={field.ref}
                  size="lg"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  aria-label={`Show the ${row.label.toLowerCase()} in the driver app`}
                />
              }
            />
          )}
        />
      ))}
    </FormFieldset>
  </SettingsSection>
);

export type OperatingScoreWeightsFormProps = {
  settings: ScoreSettingsRead;
  canEdit: boolean;
  /**
   * `useFeature('unit-score')`. The Unit score section always shows (marked Beta) so
   * its weights can be prepared; while the feature is off, its notice says they take
   * effect once the unit score is turned on.
   */
  unitScoreOn: boolean;
  onDirtyChange?: (dirty: boolean) => void;
};

/**
 * Administration › Scoring › Operating scores: the company's weights for the
 * behavioral, truck health and (beta) unit scores, and which scores drivers see in
 * the driver app — `PUT /scores/settings` with only the scores that changed, each
 * sent whole, and only the driver app switches that changed (handoff "Score
 * settings"). Whole numbers adding up to 100 per score, checked before sending; a
 * 422's message is shown above the groups. New weights apply from the next nightly
 * run. Read-only without `company_config:update`.
 */
export function OperatingScoreWeightsForm({
  settings,
  canEdit,
  unitScoreOn,
  onDirtyChange,
}: OperatingScoreWeightsFormProps) {
  const formId = useId();
  const save = useSaveScoreSettingsMutation();
  const form = useForm<Values>({
    resolver: zodResolver(operatingWeightsFormSchema) as unknown as Resolver<Values>,
    defaultValues: scoreSettingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty, dirtyFields } = form.formState;
  const { errors } = useFormState({ control: form.control });

  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(scoreSettingsToFormValues(settings));
  }, [settings, isDirty, form]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = form.handleSubmit(
    async (values) => {
      form.clearErrors("root.server");
      const body = formValuesToScoreSettingsUpdate(values, dirtyFields);
      if (!body) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(scoreSettingsToFormValues(read));
        showSuccessToast(
          body.weights
            ? "Score settings saved. New weights apply from the next nightly update."
            : "Score settings saved.",
        );
      } catch (error) {
        if (httpStatusOf(error) === 422) {
          form.setError("root.server", {
            type: "server",
            message: getApiErrorMessage(error, SAVE_FALLBACK),
          });
        }
        showApiErrorToast(error, SAVE_FALLBACK);
      }
    },
    () => showErrorToast("Fix the highlighted weights before saving."),
  );

  const rootError = errors.root?.server?.message;

  return (
    <SettingsFormLock locked={!canEdit || save.isPending}>
      <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
        {rootError ? (
          <p role="alert" className="text-sm text-accent-red">
            {rootError}
          </p>
        ) : null}
        <SettingsSection
          id="operating-scores"
          title="Operating scores"
          description="How much each part counts in the scores of the drivers and trucks you run today. Each score's weights must add up to 100."
          notice={
            <SettingsSectionNotice icon={<IconClock aria-hidden />}>
              New weights apply from the next nightly update, so the scores won&apos;t change right
              away.
            </SettingsSectionNotice>
          }
          bodyClassName={cn(
            "grid items-start gap-2 divide-y-0 overflow-visible border-0 bg-transparent p-2 pt-0",
            "md:grid-cols-2",
          )}
        >
          <FormFieldset className="contents divide-y-0">
            {GROUPS.map((group) => (
              <WeightGroup key={group.kind} control={form.control} group={group} />
            ))}
          </FormFieldset>
        </SettingsSection>
        <UnitScoreSection control={form.control} unitScoreOn={unitScoreOn} />
        <DriverAppSection control={form.control} />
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
