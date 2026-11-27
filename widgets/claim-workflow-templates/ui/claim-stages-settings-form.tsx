"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";

import type { WorkflowTemplateRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsPageHeader,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import {
  useEditWorkflowTemplateMutation,
  useResetWorkflowTemplateMutation,
} from "../hooks/use-workflow-templates";
import {
  firstTemplateError,
  templateFormDefaults,
  toWorkflowTemplateIn,
  type EditableTemplateKind,
  type TemplateFormValues,
} from "../model/template-form";
import { TemplateStagesEditor, templateInputClass } from "./template-editor-fields";

export interface ClaimStagesSettingsFormProps {
  /** An editable kind's template (the page narrows it). Remount per kind (`key`). */
  template: WorkflowTemplateRead;
  title: ReactNode;
  description: ReactNode;
  /** The kind switcher, in the header's actions. */
  kindPicker: ReactNode;
  onDirtyChange?: (dirty: boolean) => void;
}

/**
 * One kind's template as a settings form: its stages and tasks, how the kind
 * reads, a sticky Discard / Save bar (the `PUT` sends the whole stage list) and
 * "Reset to Rooler's default" in the header. Re-seeded from a refetch only
 * while nothing is edited. Without `claim:update` everything is read-only.
 */
export function ClaimStagesSettingsForm({
  template,
  title,
  description,
  kindPicker,
  onDirtyChange,
}: ClaimStagesSettingsFormProps) {
  const formId = useId();
  const canEdit = useCan(PERMISSIONS.CLAIM_UPDATE);
  const edit = useEditWorkflowTemplateMutation();
  const reset = useResetWorkflowTemplateMutation();
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const form = useForm<TemplateFormValues>({ defaultValues: templateFormDefaults(template) });
  const { isDirty } = form.formState;

  // Narrowed by `ClaimStagesSettingsPage` before this mounts.
  const kind = template.kind as EditableTemplateKind;

  /** The read the form was last seeded from — the base the `PUT` body is diffed against. */
  const loaded = useRef<WorkflowTemplateRead>(template);
  /** What is in use now: the last save or reset wins over a stale prop until the refetch lands. */
  const [current, setCurrent] = useState<WorkflowTemplateRead>(template);

  const seed = (read: WorkflowTemplateRead) => {
    loaded.current = read;
    setCurrent(read);
    form.reset(templateFormDefaults(read));
    setError(null);
  };

  useEffect(() => {
    if (template === loaded.current || isDirty) return;
    loaded.current = template;
    setCurrent(template);
    form.reset(templateFormDefaults(template));
  }, [template, isDirty, form]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = form.handleSubmit(async (values) => {
    const ruleError = firstTemplateError(values);
    if (ruleError) {
      setError(ruleError);
      showErrorToast("Fix the stages before saving.");
      return;
    }
    setError(null);
    try {
      const saved = await edit.mutateAsync({
        kind,
        body: toWorkflowTemplateIn(values, loaded.current),
      });
      seed(saved);
      showSuccessToast(`Saved the ${saved.label} stages. New matters use them.`);
    } catch (caught) {
      // The backend's 422 sentence, inline; the axios interceptor has already reported it.
      setError(getErrorMessage(caught));
    }
  });

  const onDiscard = () => {
    form.reset(templateFormDefaults(loaded.current));
    setError(null);
  };

  const confirmResetNow = () =>
    reset.mutate(kind, {
      onSuccess: (read) => {
        seed(read);
        showSuccessToast(`${read.label} is back to Rooler's default stages.`);
      },
      onSettled: () => setConfirmReset(false),
    });

  const pending = edit.isPending || reset.isPending;

  return (
    <>
      <SettingsPageHeader
        title={title}
        description={description}
        actions={
          <>
            {kindPicker}
            {canEdit && current.customized ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 px-4"
                disabled={pending}
                onClick={() => setConfirmReset(true)}
              >
                Reset to Rooler&apos;s default
              </Button>
            ) : null}
          </>
        }
      />

      <SettingsFormLock locked={!canEdit || pending}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3 pb-3">
          {!canEdit ? (
            <p className="text-sm text-label-secondary">
              You can view these stages. Changing them needs the claim update permission.
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-accent-red">
              {error}
            </p>
          ) : null}

          <SettingsSection
            id="claim-stages-stages"
            title={`${current.label} stages`}
            description={
              current.customized
                ? "Your company's own stages. Only new matters use them; existing claims keep theirs."
                : "Rooler's default stages. Only new matters use them; existing claims keep theirs."
            }
          >
            <FormFieldset className="divide-y-0 p-3">
              <TemplateStagesEditor control={form.control} register={form.register} />
            </FormFieldset>
          </SettingsSection>

          <SettingsSection
            id="claim-stages-texts"
            title="How the kind reads"
            description="The name, chip and texts people see when they pick this kind in Add a matter."
          >
            <FormFieldset>
              <SettingRow
                label="Label"
                htmlFor={`${formId}-label`}
                control={
                  <Input
                    id={`${formId}-label`}
                    {...form.register("label")}
                    className={`${templateInputClass} w-64`}
                  />
                }
              />
              <SettingRow
                label="Chip"
                htmlFor={`${formId}-chip`}
                control={
                  <Input
                    id={`${formId}-chip`}
                    {...form.register("chip")}
                    className={`${templateInputClass} w-64`}
                  />
                }
              />
              <SettingRow label="Description" htmlFor={`${formId}-description`}>
                <Textarea
                  id={`${formId}-description`}
                  {...form.register("description")}
                  rows={2}
                  className={templateInputClass}
                />
              </SettingRow>
              <SettingRow
                label="What Rooler adds"
                description="One line each."
                htmlFor={`${formId}-adds`}
              >
                <Textarea
                  id={`${formId}-adds`}
                  {...form.register("adds")}
                  rows={4}
                  className={templateInputClass}
                />
              </SettingRow>
            </FormFieldset>
          </SettingsSection>
        </form>
      </SettingsFormLock>

      {canEdit ? (
        <SettingsSaveBar
          formId={formId}
          isDirty={isDirty}
          isSaving={edit.isPending}
          onDiscard={onDiscard}
        />
      ) : null}

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={`Reset ${current.label} to Rooler's default?`}
        description="Your stages, tasks and texts for this kind are removed. Only new matters use the default; existing claims keep their stages."
        confirmLabel="Reset"
        pendingLabel="Resetting…"
        isPending={reset.isPending}
        onConfirm={confirmResetNow}
      />
    </>
  );
}
