"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
  type Resolver,
} from "react-hook-form";

import type { ContractType, DamageShareRead } from "@/shared/api/generated/models";
import { CONTRACT_TYPE_LABELS, CONTRACT_TYPE_VALUES } from "@/shared/schemas";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsPillInput,
  SettingsSaveBar,
  SettingsSection,
  decimalOnly,
} from "@/shared/ui/settings-page";

import { useSaveDriverShareSettings } from "../hooks/use-driver-share-settings";
import {
  CAP_KIND_LABELS,
  CAP_KIND_VALUES,
  SHARE_COVERAGE_KIND_LABELS,
  SHARE_COVERAGE_KIND_VALUES,
  driverShareFormValuesToBody,
  driverShareSettingsFormSchema,
  driverShareSettingsToFormValues,
  emptyShareRuleRow,
  readDriverShareSaveErrors,
  type DriverShareSettingsFormValues,
  type ShareCoverageKind,
} from "../model/settings";

type Values = DriverShareSettingsFormValues;
type Form = ReturnType<typeof useForm<Values>>;

/** The select value for "every …" — Radix selects can't hold `null`/empty. */
const ALL = "__all__";

/**
 * "Driver's share" (handoff safety 12 §3): the rules that split a company's
 * damage cost with the driver, the default deductibles used until a policy is
 * on file, the cap per incident by contract type, and the driver's default
 * part of a shared fault. One Save sends only what changed (`rules` always
 * replaces the whole list). Read-only without `pay_rule:manage`.
 */
export function DriverShareSettingsForm({
  settings,
  canEdit,
}: {
  settings: DamageShareRead;
  canEdit: boolean;
}) {
  const formId = useId();
  const save = useSaveDriverShareSettings();
  const form = useForm<Values>({
    resolver: zodResolver(driverShareSettingsFormSchema) as unknown as Resolver<Values>,
    defaultValues: driverShareSettingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;
  const rules = useFieldArray({ control: form.control, name: "rules" });

  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(driverShareSettingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const locked = !canEdit || save.isPending;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const body = driverShareFormValuesToBody(values, loaded.current);
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(driverShareSettingsToFormValues(read));
        showSuccessToast("Driver's share settings saved.");
      } catch (error) {
        const saveErrors = readDriverShareSaveErrors(error);
        if (saveErrors && saveErrors.length > 0) {
          saveErrors.forEach(({ path, message }, index) =>
            form.setError(
              (path as FieldPath<Values> | null) ?? "root.server",
              { type: "server", message },
              { shouldFocus: index === 0 },
            ),
          );
          // The messages sit on their sections, which may be scrolled out of view.
          showErrorToast("Couldn't save — check the highlighted settings.");
          return;
        }
        showApiErrorToast(error, "Couldn't save the driver's share settings.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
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
          id="driver-share-rules"
          title="Rules"
          description="The most specific rule wins: a rule naming both a contract type and a coverage beats one naming only one, which beats the catch-all."
          action={
            settings.is_default ? (
              <span className="text-xs text-label-tertiary">Using Rooler&apos;s defaults</span>
            ) : null
          }
        >
          <FormFieldset>
            <div className="flex flex-col gap-2 px-4 py-3">
              {rules.fields.map((rule, index) => (
                <RuleRow
                  key={rule.id}
                  index={index}
                  form={form}
                  locked={locked}
                  onRemove={() => rules.remove(index)}
                  removable={rules.fields.length > 1}
                />
              ))}
              {(errors.rules?.message ?? errors.rules?.root?.message) ? (
                <p className="text-xs text-accent-red">
                  {errors.rules?.message ?? errors.rules?.root?.message}
                </p>
              ) : null}
              {canEdit ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 w-fit gap-1.5 px-3"
                  disabled={locked}
                  onClick={() => rules.append(emptyShareRuleRow())}
                >
                  <IconPlus className="size-4" />
                  Add rule
                </Button>
              ) : null}
            </div>
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="driver-share-default-deductibles"
          title="Default deductibles"
          description="A fallback used until the claim's own insurance policy — or the policy of that kind in force on the incident date — has a deductible on file."
        >
          <FormFieldset>
            {SHARE_COVERAGE_KIND_VALUES.map((key) => (
              <SettingRow
                key={key}
                label={SHARE_COVERAGE_KIND_LABELS[key]}
                htmlFor={`${formId}-deductible-${key}`}
                error={errors.defaultDeductibles?.[key]?.message}
                control={
                  <Controller
                    control={form.control}
                    name={`defaultDeductibles.${key}`}
                    render={({ field, fieldState }) => (
                      <SettingsPillInput
                        id={`${formId}-deductible-${key}`}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        sanitize={decimalOnly}
                        prefix="$"
                        invalid={Boolean(fieldState.error)}
                        disabled={locked}
                      />
                    )}
                  />
                }
              />
            ))}
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="driver-share-incident-cap"
          title="Cap per incident by contract type"
          description="The most one driver on that contract type pays for one incident, all coverages together. Leave a type empty for no cap."
        >
          <FormFieldset>
            {CONTRACT_TYPE_VALUES.map((key) => (
              <SettingRow
                key={key}
                label={CONTRACT_TYPE_LABELS[key]}
                htmlFor={`${formId}-cap-${key}`}
                error={errors.incidentCapByContractType?.[key]?.message}
                control={
                  <Controller
                    control={form.control}
                    name={`incidentCapByContractType.${key}`}
                    render={({ field, fieldState }) => (
                      <SettingsPillInput
                        id={`${formId}-cap-${key}`}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        sanitize={decimalOnly}
                        prefix="$"
                        placeholder="No cap"
                        invalid={Boolean(fieldState.error)}
                        disabled={locked}
                      />
                    )}
                  />
                }
              />
            ))}
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="driver-share-shared-fault"
          title="Shared fault"
          description="The driver's default part of a shared fault, proposed on a file; it can be changed per file. Claim settings keeps its own copy of this number."
        >
          <FormFieldset>
            <SettingRow
              label="Driver's part of a shared fault"
              htmlFor={`${formId}-shared-fault`}
              error={errors.sharedFaultSharePercent?.message}
              control={
                <Controller
                  control={form.control}
                  name="sharedFaultSharePercent"
                  render={({ field, fieldState }) => (
                    <SettingsNumberInput
                      id={`${formId}-shared-fault`}
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      suffix="%"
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

function RuleRow({
  index,
  form,
  locked,
  removable,
  onRemove,
}: {
  index: number;
  form: Form;
  locked: boolean;
  removable: boolean;
  onRemove: () => void;
}) {
  const capKind = useWatch({ control: form.control, name: `rules.${index}.capKind` });
  const rowErrors = form.formState.errors.rules?.[index];

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-line p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Controller
          control={form.control}
          name={`rules.${index}.contractType`}
          render={({ field }) => (
            <Select
              value={field.value ?? ALL}
              onValueChange={(next) => field.onChange(next === ALL ? null : (next as ContractType))}
              disabled={locked}
            >
              <SelectTrigger className="h-8 w-44" aria-label={`Rule ${index + 1} contract type`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All contract types</SelectItem>
                {CONTRACT_TYPE_VALUES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {CONTRACT_TYPE_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <Controller
          control={form.control}
          name={`rules.${index}.coverageKind`}
          render={({ field }) => (
            <Select
              value={field.value ?? ALL}
              onValueChange={(next) =>
                field.onChange(next === ALL ? null : (next as ShareCoverageKind))
              }
              disabled={locked}
            >
              <SelectTrigger className="h-8 w-52" aria-label={`Rule ${index + 1} coverage`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All coverages</SelectItem>
                {SHARE_COVERAGE_KIND_VALUES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {SHARE_COVERAGE_KIND_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <Controller
          control={form.control}
          name={`rules.${index}.capKind`}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} disabled={locked}>
              <SelectTrigger className="h-8 w-48" aria-label={`Rule ${index + 1} cap`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CAP_KIND_VALUES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {CAP_KIND_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {capKind === "fixed" ? (
          <Controller
            control={form.control}
            name={`rules.${index}.fixedCap`}
            render={({ field, fieldState }) => (
              <SettingsPillInput
                aria-label={`Rule ${index + 1} fixed cap`}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                sanitize={decimalOnly}
                prefix="$"
                invalid={Boolean(fieldState.error)}
                disabled={locked}
              />
            )}
          />
        ) : null}
        <Controller
          control={form.control}
          name={`rules.${index}.sharePercent`}
          render={({ field, fieldState }) => (
            <SettingsNumberInput
              aria-label={`Rule ${index + 1} share percent`}
              ref={field.ref}
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              suffix="%"
              invalid={Boolean(fieldState.error)}
              disabled={locked}
            />
          )}
        />
        {!locked && removable ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="ml-auto size-8"
            aria-label={`Remove rule ${index + 1}`}
            onClick={onRemove}
          >
            <IconTrash01 className="size-4" />
          </Button>
        ) : null}
      </div>
      {[
        rowErrors?.contractType?.message,
        rowErrors?.coverageKind?.message,
        rowErrors?.capKind?.message,
        rowErrors?.fixedCap?.message,
        rowErrors?.sharePercent?.message,
      ]
        .filter((message): message is string => Boolean(message))
        .map((message) => (
          <p key={message} className="text-xs text-accent-red">
            {message}
          </p>
        ))}
    </div>
  );
}
