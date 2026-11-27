"use client";

import { useEffect, useId, useRef } from "react";
import { FormProvider, useForm, type FieldPath, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ComplianceSettingsRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { complianceSettingsFormSchema, type ComplianceSettingsFormValues } from "@/shared/schemas";
import {
  ReportingBoundary,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { SettingsFormLock, SettingsSaveBar } from "@/shared/ui/settings-page";

import { useUpdateComplianceSettings } from "../../hooks/use-compliance-mutations";
import { readSettingsFieldErrors } from "../../lib/settings-server-errors";
import { settingsToFormValues, settingsUpdateBody } from "../../model/settings-form";
import {
  DispatchBlocksSection,
  OperationInsuranceSection,
  RandomRatesSection,
} from "./compliance-rules-sections";

type Values = ComplianceSettingsFormValues;

const SERVER_ROOT_ERROR = "root.server" as const;

const SECTIONS = [
  { name: "compliance-rules-dispatch-blocks", Section: DispatchBlocksSection },
  { name: "compliance-rules-operation-insurance", Section: OperationInsuranceSection },
  { name: "compliance-rules-random-rates", Section: RandomRatesSection },
] as const;

/**
 * The Compliance rules page's one react-hook-form: seeded from the settings,
 * re-seeded from a refetch only while nothing is edited. Save sends only the
 * changed fields (the PUT is partial); a 422 lands on the fields. Without
 * `compliance:update` every control is read-only and there is no Save bar.
 */
export function ComplianceRulesSettingsForm({ settings }: { settings: ComplianceSettingsRead }) {
  const formId = useId();
  const canEdit = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  const save = useUpdateComplianceSettings();

  const form = useForm<Values>({
    resolver: zodResolver(complianceSettingsFormSchema) as unknown as Resolver<Values>,
    defaultValues: settingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;

  /** The read the form was last seeded from — the base the PUT body is diffed against. */
  const loaded = useRef<ComplianceSettingsRead>(settings);

  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(settingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const onSubmit = form.handleSubmit(
    async (values) => {
      form.clearErrors(SERVER_ROOT_ERROR);
      const body = settingsUpdateBody(values, settingsToFormValues(loaded.current));
      if (Object.keys(body).length === 0) {
        form.reset(settingsToFormValues(loaded.current));
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(settingsToFormValues(read));
        showSuccessToast("Compliance rules saved.");
      } catch (error) {
        const fieldErrors = readSettingsFieldErrors(error);
        if (fieldErrors.length === 0) {
          showApiErrorToast(error, "Could not save the compliance rules.");
          return;
        }
        const unmatched: string[] = [];
        let focused = false;
        for (const { path, message } of fieldErrors) {
          if (!path) {
            unmatched.push(message);
            continue;
          }
          form.setError(
            path as FieldPath<Values>,
            { type: "server", message },
            { shouldFocus: !focused },
          );
          focused = true;
        }
        if (unmatched.length > 0) {
          form.setError(SERVER_ROOT_ERROR, { type: "server", message: unmatched.join(" ") });
        }
        showErrorToast("Fix the highlighted fields before saving.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  const onDiscard = () => {
    form.reset(settingsToFormValues(loaded.current));
    form.clearErrors();
  };

  const rootError = errors.root?.server?.message;

  return (
    <SettingsFormLock locked={!canEdit || save.isPending}>
      <FormProvider {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3 pb-3">
          {!canEdit ? (
            <p className="text-sm text-label-secondary">
              You can view these rules. Changing them needs the compliance update permission.
            </p>
          ) : null}
          {rootError ? (
            <p role="alert" className="text-sm text-accent-red">
              {rootError}
            </p>
          ) : null}
          {SECTIONS.map(({ name, Section }) => (
            <ReportingBoundary key={name} name={name} variant="compact">
              <Section />
            </ReportingBoundary>
          ))}
        </form>
        {canEdit ? (
          <SettingsSaveBar
            formId={formId}
            isDirty={isDirty}
            isSaving={save.isPending}
            onDiscard={onDiscard}
          />
        ) : null}
      </FormProvider>
    </SettingsFormLock>
  );
}
