"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FormProvider, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useIsMutating } from "@tanstack/react-query";

import type { PipelineSettingsRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  hiringPipelineSettingsFormSchema,
  type HiringPipelineSettingsFormValues,
} from "@/shared/schemas";
import {
  ReportingBoundary,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle } from "@/shared/ui/icons";
import { SettingsFormLock, SettingsSaveBar } from "@/shared/ui/settings-page";

import { useSaveHiringSettingsMutation } from "../hooks/use-hiring-settings";
import {
  adoptedBaseVersion,
  applyServerFieldErrors,
  asHiringSettingsRead,
  formValuesToSave,
  readSettingsSaveFailure,
  SERVER_ROOT_ERROR,
  settingsToFormValues,
  splitSettingsWarnings,
} from "../lib";
import type { HiringPositionType } from "../model/types";
import { HiringSettingsPageProvider, type HiringSettingsPageContextValue } from "./page-context";
import { ConsentEmailSection } from "./sections/consent-email/consent-email-section";
import { InsuranceSection } from "./sections/insurance/insurance-section";
import { OrientationTopicsSection } from "./sections/orientation-topics/orientation-topics-section";
import { RequirementsSection } from "./sections/requirements/requirements-section";
import { StepsSection } from "./sections/steps/steps-section";

type Values = HiringPipelineSettingsFormValues;

export type HiringPipelineSettingsFormProps = {
  scopeKey: string;
  positionType: HiringPositionType;
  /** The latest `GET` (refetches included). */
  settings: PipelineSettingsRead;
  /** Refetch the settings — the 409 banner's Reload. Resolves with the fresh read. */
  reload: () => Promise<PipelineSettingsRead | undefined>;
  /** Reports dirtiness up so the position switch can ask before discarding. */
  onDirtyChange?: (dirty: boolean) => void;
};

const SECTIONS = [
  { name: "hiring-settings-steps", Section: StepsSection },
  { name: "hiring-settings-requirements", Section: RequirementsSection },
  { name: "hiring-settings-insurance", Section: InsuranceSection },
  { name: "hiring-settings-orientation-topics", Section: OrientationTopicsSection },
  { name: "hiring-settings-consent-email", Section: ConsentEmailSection },
] as const;

/**
 * The page's one react-hook-form: seeded from the settings, re-seeded from a
 * refetch only while nothing is edited (a teammate's save never wipes unsaved
 * edits — their Save then meets the 409 banner). Save sends only the changed
 * documents with `base_version`; a 422 lands on the fields, a 409 shows the
 * Reload banner. Without `hiring_settings:update` the form's controls are read-only.
 */
export function HiringPipelineSettingsForm({
  scopeKey,
  positionType,
  settings,
  reload,
  onDirtyChange,
}: HiringPipelineSettingsFormProps) {
  const formId = useId();
  const canEdit = useCan(PERMISSIONS.HIRING_SETTINGS_UPDATE);
  const contacts = {
    canRead: useCan(PERMISSIONS.INSURANCE_CONTACT_READ),
    canCreate: useCan(PERMISSIONS.INSURANCE_CONTACT_CREATE),
    canUpdate: useCan(PERMISSIONS.INSURANCE_CONTACT_UPDATE),
    canDelete: useCan(PERMISSIONS.INSURANCE_CONTACT_DELETE),
  };
  const save = useSaveHiringSettingsMutation(positionType);
  const [conflict, setConflict] = useState<string | null>(null);
  const [isReloading, setIsReloading] = useState(false);

  const form = useForm<Values>({
    resolver: zodResolver(hiringPipelineSettingsFormSchema) as unknown as Resolver<Values>,
    defaultValues: settingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty, dirtyFields, errors } = form.formState;

  /** The read the form was last seeded from — its version is the save's `base_version`. */
  const loaded = useRef<PipelineSettingsRead>(settings);
  const [baseVersion, setBaseVersion] = useState<number | null>(settings.version ?? null);

  /**
   * The last save's `warnings`, kept for its version: a background refetch (our own
   * save's realtime echo included) is a plain GET, which carries none.
   */
  const [savedWarnings, setSavedWarnings] = useState<{
    version: number | null;
    warnings: NonNullable<PipelineSettingsRead["warnings"]>;
  } | null>(null);

  const seed = (read: PipelineSettingsRead) => {
    loaded.current = read;
    setBaseVersion(read.version ?? null);
    form.reset(settingsToFormValues(read));
  };

  // A background refetch re-seeds a clean form only — and a form that turns clean
  // again (Discard, edits undone) catches up with a read that arrived while it was
  // dirty, so it never shows stale values over a stale `base_version`.
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    setBaseVersion(settings.version ?? null);
    form.reset(settingsToFormValues(settings));
  }, [settings, isDirty, form]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const insuranceLevel = useWatch({ control: form.control, name: "insurance.level" });
  const needsHireContact =
    insuranceLevel !== "off" && (settings.summary?.insurance_hire_contacts ?? 0) === 0;

  const isSaving = save.isPending;
  // A topic change in flight is about to create the next settings version: a Save
  // sent now would carry the old `base_version` and 409 over our own topic edit.
  const topicsSaving =
    useIsMutating({ mutationKey: ["hr-hiring-settings", "orientation-topics"] }) > 0;
  const settingsRead = useMemo(() => asHiringSettingsRead(settings), [settings]);
  const currentWarnings =
    savedWarnings && savedWarnings.version === (settings.version ?? null)
      ? savedWarnings.warnings
      : settings.warnings;
  const warnings = useMemo(
    () => splitSettingsWarnings(currentWarnings, settingsToFormValues(settings)),
    [currentWarnings, settings],
  );
  const context: HiringSettingsPageContextValue = {
    scopeKey,
    positionType,
    settings: settingsRead,
    baseVersion,
    canEdit,
    formLocked: !canEdit || isSaving,
    contacts,
    needsHireContact,
    warnings,
    isSaving,
    adoptSavedVersion: (version) => setBaseVersion((base) => adoptedBaseVersion(base, version)),
  };

  const onSubmit = form.handleSubmit(
    async (values) => {
      if (topicsSaving) return;
      form.clearErrors(SERVER_ROOT_ERROR);
      const body = formValuesToSave(values, dirtyFields, baseVersion);
      try {
        const read = await save.mutateAsync(body);
        seed(read);
        setSavedWarnings({ version: read.version ?? null, warnings: read.warnings ?? [] });
        setConflict(null);
        showSuccessToast("Hiring pipeline saved.");
      } catch (error) {
        const failure = readSettingsSaveFailure(error);
        if (failure?.kind === "conflict") {
          setConflict(failure.message);
          return;
        }
        if (failure?.kind === "validation") {
          applyServerFieldErrors(failure.errors, form.setError, values);
          showApiErrorToast(error, failure.message);
          return;
        }
        showApiErrorToast(error, "Could not save the hiring pipeline.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  const onDiscard = () => {
    form.reset();
    form.clearErrors();
  };

  const onReload = async () => {
    setIsReloading(true);
    try {
      // A failed refetch keeps the banner: the form still holds the stale version.
      const fresh = await reload();
      if (!fresh) return;
      seed(fresh);
      setConflict(null);
    } finally {
      setIsReloading(false);
    }
  };

  const rootError = errors.root?.server?.message;

  return (
    <HiringSettingsPageProvider value={context}>
      <SettingsFormLock locked={context.formLocked}>
        <FormProvider {...form}>
          <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
            {conflict ? (
              <div
                role="alert"
                className="flex items-center gap-3 rounded-xl border border-line bg-surface-secondary px-3 py-2.5 text-sm text-label"
              >
                <IconAlertTriangle className="size-5 shrink-0 text-accent-orange" aria-hidden />
                <span className="min-w-0 flex-1">{conflict}</span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 px-3"
                  disabled={isReloading}
                  onClick={() => void onReload()}
                >
                  Reload
                </Button>
              </div>
            ) : null}
            {warnings.general.length > 0 ? (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-line bg-surface-secondary px-3 py-2.5 text-sm text-label"
              >
                <IconAlertTriangle className="size-5 shrink-0 text-accent-orange" aria-hidden />
                <ul className="flex min-w-0 flex-1 flex-col gap-0.5">
                  {warnings.general.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {rootError ? (
              <p role="alert" className="text-sm text-accent-red">
                {rootError}
              </p>
            ) : null}
            {/* Each section wraps its form controls in `FormFieldset` (read-only without
              hiring_settings:update or while saving); contacts, the screening agency and
              the consent preview follow their own permissions outside it. */}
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
              isSaving={isSaving}
              saveDisabled={topicsSaving}
              onDiscard={onDiscard}
            />
          ) : null}
        </FormProvider>
      </SettingsFormLock>
    </HiringSettingsPageProvider>
  );
}
