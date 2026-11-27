"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef } from "react";
import { Controller, FormProvider, useForm, type Resolver } from "react-hook-form";

import type { ClaimSettingsRead } from "@/shared/api/generated/models";
import {
  CLAIM_FAULT_DECISION_DEFAULT_DAYS,
  CLAIM_FAULT_DECISION_MAX_DAYS,
  CLAIM_FAULT_DECISION_MIN_DAYS,
  CLAIM_SHARED_FAULT_DEFAULT_PERCENT,
  CLAIM_SHARED_FAULT_MAX_PERCENT,
  CLAIM_SHARED_FAULT_MIN_PERCENT,
  safetyClaimSettingsFormSchema,
  type SafetyClaimSettingsFormValues,
} from "@/shared/schemas";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { useSaveClaimSettings } from "../hooks/use-claim-settings";
import {
  claimFormValuesToBody,
  claimSettingsToFormValues,
  readClaimSettingsFieldErrors,
} from "../model/settings";

type Values = SafetyClaimSettingsFormValues;

/**
 * "Fault decision": days to decide fault and the driver's part of a shared
 * fault — one form, Save sends only what changed. A background refetch
 * re-seeds a clean form only. Read-only without `claim:settings` (no Save bar
 * then). The Save bar must be the page column's last child.
 */
export function ClaimSettingsForm({
  settings,
  canEdit,
}: {
  settings: ClaimSettingsRead;
  canEdit: boolean;
}) {
  const formId = useId();
  const save = useSaveClaimSettings();
  const form = useForm<Values>({
    resolver: zodResolver(safetyClaimSettingsFormSchema) as unknown as Resolver<Values>,
    defaultValues: claimSettingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;

  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(claimSettingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const locked = !canEdit || save.isPending;
  const description =
    "How long safety has to decide who was at fault, and what a shared fault proposes.";

  const onSubmit = form.handleSubmit(
    async (values) => {
      const body = claimFormValuesToBody(values, loaded.current);
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(claimSettingsToFormValues(read));
        showSuccessToast("Claim settings saved.");
      } catch (error) {
        const fieldErrors = readClaimSettingsFieldErrors(error);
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
        showApiErrorToast(error, "Couldn't save the claim settings.");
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
            id="claims-fault-decision"
            title="Fault decision"
            description={
              canEdit
                ? description
                : `${description} Changing this needs the Claim settings permission.`
            }
            action={
              settings.is_default ? (
                <span className="text-xs text-label-tertiary">Using Rooler&apos;s defaults</span>
              ) : null
            }
          >
            <FormFieldset>
              <SettingRow
                label="Days to decide fault"
                description={`${CLAIM_FAULT_DECISION_MIN_DAYS}–${CLAIM_FAULT_DECISION_MAX_DAYS} days after the incident (Rooler's default is ${CLAIM_FAULT_DECISION_DEFAULT_DAYS}). A file still not decided after that shows "Fault not decided".`}
                htmlFor={`${formId}-fault-days`}
                error={errors.faultDecisionDueDays?.message}
                control={
                  <Controller
                    control={form.control}
                    name="faultDecisionDueDays"
                    render={({ field, fieldState }) => (
                      <SettingsNumberInput
                        id={`${formId}-fault-days`}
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
                label="Driver's part of a shared fault"
                description={`${CLAIM_SHARED_FAULT_MIN_PERCENT}–${CLAIM_SHARED_FAULT_MAX_PERCENT}% (Rooler's default is ${CLAIM_SHARED_FAULT_DEFAULT_PERCENT}%). Proposed when fault is shared; it can be changed on each file.`}
                htmlFor={`${formId}-shared-percent`}
                error={errors.sharedFaultSharePercent?.message}
                control={
                  <Controller
                    control={form.control}
                    name="sharedFaultSharePercent"
                    render={({ field, fieldState }) => (
                      <SettingsNumberInput
                        id={`${formId}-shared-percent`}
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
      </FormProvider>
    </SettingsFormLock>
  );
}
