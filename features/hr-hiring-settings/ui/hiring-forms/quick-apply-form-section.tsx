"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type {
  ConsentDocumentRef,
  ConsentTemplateRead,
  QuickApplyFormRead,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  QUICK_APPLY_POSITION_LABELS,
  QUICK_APPLY_PUBLIC_POSITIONS,
  cdlEndorsementLabel,
  quickApplySettingsFormSchema,
  type QuickApplySettingsFormValues,
} from "@/shared/schemas";
import { EditTextareaField, ScopedLink, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsSaveBar,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { useConsentTemplatesQuery } from "../../hooks/use-hiring-forms";
import {
  useQuickApplyFormQuery,
  useSaveQuickApplyFormMutation,
} from "../../hooks/use-quick-apply-form";
import { SERVER_ROOT_ERROR } from "../../lib/server-errors";
import {
  canonicalPositions,
  quickApplyFieldLabel,
  quickApplyFormToSave,
  quickApplyFormToValues,
  readQuickApplySaveRefusal,
} from "../../lib/quick-apply-form";
import { ConsentTemplateViewDialog } from "./consent-template-dialogs";

type Values = QuickApplySettingsFormValues;

const chipClass =
  "inline-flex h-6 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium";

const CONSENT_FORMS_ANCHOR = "#hiring-consent-forms";

/** A consent document the form shows (read-only here): title · version, View, a link to edit it. */
function ConsentDocumentRow({
  label,
  description,
  document,
  template,
  canEdit,
  onView,
}: {
  canEdit: boolean;
  label: string;
  description: string;
  document: ConsentDocumentRef | null | undefined;
  template: ConsentTemplateRead | undefined;
  onView: (template: ConsentTemplateRead) => void;
}) {
  return (
    <SettingRow
      label={label}
      description={
        document ? (
          <>
            {document.title} · Version {document.version}. {description}{" "}
            <a
              href={CONSENT_FORMS_ANCHOR}
              className="font-medium text-primary underline underline-offset-2"
            >
              {canEdit ? "Edit it in Consent forms" : "See Consent forms"}
            </a>
          </>
        ) : (
          "Not set up."
        )
      }
      control={
        document && template ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-[10px] px-3"
            onClick={() => onView(template)}
          >
            View
          </Button>
        ) : null
      }
    />
  );
}

function QuickApplyForm({ read }: { read: QuickApplyFormRead }) {
  const formId = useId();
  const canUpdate = useCan(PERMISSIONS.HIRING_SETTINGS_UPDATE);
  const templates = useConsentTemplatesQuery();
  const [viewing, setViewing] = useState<ConsentTemplateRead | null>(null);
  const save = useSaveQuickApplyFormMutation({
    handlesError: (error) => readQuickApplySaveRefusal(error) !== null,
  });
  const isSaving = save.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(quickApplySettingsFormSchema),
    defaultValues: quickApplyFormToValues(read),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(read);
  useEffect(() => {
    if (read === loaded.current || isDirty) return;
    loaded.current = read;
    form.reset(quickApplyFormToValues(read));
  }, [read, isDirty, form]);

  const onSubmit = form.handleSubmit(
    async (values) => {
      form.clearErrors(SERVER_ROOT_ERROR);
      const body = quickApplyFormToSave(values, loaded.current);
      if (Object.keys(body).length === 0) {
        form.reset(quickApplyFormToValues(loaded.current));
        return;
      }
      try {
        const updated = await save.mutateAsync(body);
        loaded.current = updated;
        form.reset(quickApplyFormToValues(updated));
        showSuccessToast("Quick apply saved.");
      } catch (error) {
        const refusals = readQuickApplySaveRefusal(error);
        if (!refusals) return; // toasted by the mutation
        // One message per input (the first wins); the rest go above the section.
        const unmatched: string[] = [];
        const placed = new Set<string>();
        for (const refusal of refusals) {
          if (!refusal.field) {
            unmatched.push(refusal.message);
            continue;
          }
          if (placed.has(refusal.field)) continue;
          form.setError(
            refusal.field,
            { type: "server", message: refusal.message },
            { shouldFocus: placed.size === 0 },
          );
          placed.add(refusal.field);
        }
        if (unmatched.length > 0) {
          form.setError(SERVER_ROOT_ERROR, { type: "server", message: unmatched.join(" ") });
        }
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  const templateOf = (docKey: string) =>
    templates.data?.find((template) => template.doc_key === docKey);
  const rootError = errors.root?.server?.message;
  const fields = read.fields ?? [];
  const endorsements = read.endorsements ?? [];

  return (
    <SettingsFormLock locked={!canUpdate || isSaving}>
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          <SettingsSection
            id="hiring-quick-apply"
            title="Quick apply"
            description="The short public form a job post, a tracked link or a referral link opens."
            notice={
              rootError ? (
                <p role="alert" className="text-sm leading-5 font-medium text-accent-red">
                  {rootError}
                </p>
              ) : undefined
            }
          >
            <FormFieldset>
              <Controller
                control={form.control}
                name="public_positions"
                render={({ field, fieldState }) => (
                  <SettingRow
                    label="Positions on the public page"
                    description="What a driver can pick under “The job you want”, in this order."
                    error={fieldState.error?.message}
                  >
                    <div
                      role="group"
                      aria-label="Positions on the public page"
                      className="flex flex-wrap gap-x-5 gap-y-2"
                    >
                      {QUICK_APPLY_PUBLIC_POSITIONS.map((position) => {
                        const checked = field.value.includes(position);
                        return (
                          <label
                            key={position}
                            className="flex items-center gap-2 text-sm leading-5 text-label"
                          >
                            <Checkbox
                              checked={checked}
                              onBlur={field.onBlur}
                              onCheckedChange={(next) =>
                                field.onChange(
                                  canonicalPositions(
                                    next === true
                                      ? [...field.value, position]
                                      : field.value.filter((value) => value !== position),
                                  ),
                                )
                              }
                            />
                            {QUICK_APPLY_POSITION_LABELS[position]}
                          </label>
                        );
                      })}
                    </div>
                  </SettingRow>
                )}
              />
            </FormFieldset>

            <SettingRow
              label="Automatic AI calls"
              description={
                <>
                  {read.ai_screening_call ? "On" : "Off"}. Turned on and off in{" "}
                  <ScopedLink
                    href="/company-settings/hiring-ai-calls"
                    className="font-medium text-accent-blue hover:underline"
                  >
                    HR settings › AI calls
                  </ScopedLink>
                  .
                </>
              }
            />

            <FormFieldset>
              <SettingRow
                label="Recruiter's words"
                description="Shown next to “They agreed” on Add candidate. {carrier} is replaced by the company's name."
              >
                <EditTextareaField
                  control={form.control}
                  name="recruiter_words"
                  label="Recruiter's words"
                />
              </SettingRow>
              <SettingRow
                label="YES text"
                description="The one text sent after a driver agrees on a call, asking them to reply YES."
              >
                <EditTextareaField control={form.control} name="yes_text" label="YES text" />
              </SettingRow>
              <SettingRow
                label="STOP confirmation text"
                description="The one text sent after a driver tells a recruiter to stop."
              >
                <EditTextareaField
                  control={form.control}
                  name="stop_confirmation_text"
                  label="STOP confirmation text"
                />
              </SettingRow>
            </FormFieldset>

            <ConsentDocumentRow
              label="Consent next to the box"
              description="The words beside the calls-and-texts box; Add candidate records under the same version."
              document={read.calls_and_texts_consent}
              template={templateOf("sms")}
              canEdit={canUpdate}
              onView={setViewing}
            />
            <ConsentDocumentRow
              label="Privacy link"
              description="The form's privacy link opens its current version."
              document={read.privacy_notice}
              template={templateOf("privacy")}
              canEdit={canUpdate}
              onView={setViewing}
            />

            <SettingRow
              label="Fields"
              description="The fields are fixed. No photo, CDL upload, date of birth or license number: they would show race, age and identity before screening."
            >
              {fields.length === 0 ? (
                <p className="text-sm leading-5 text-label-secondary">No fields.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
                  {fields.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-sm leading-5"
                    >
                      <span className="min-w-0 truncate text-label">
                        {quickApplyFieldLabel(item.key)}
                      </span>
                      <span
                        className={
                          item.required
                            ? `${chipClass} text-label`
                            : `${chipClass} text-label-tertiary`
                        }
                      >
                        {item.required ? "Required" : "Optional"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </SettingRow>

            <SettingRow
              label="CDL endorsements offered"
              description="A driver may pick any of these; they are not asked without a CDL."
            >
              {endorsements.length === 0 ? (
                <p className="text-sm leading-5 text-label-secondary">None.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {endorsements.map((letter) => (
                    <span key={letter} className={`${chipClass} text-label-secondary`}>
                      {cdlEndorsementLabel(letter)}
                    </span>
                  ))}
                </div>
              )}
            </SettingRow>
          </SettingsSection>
        </form>
        {canUpdate ? (
          <SettingsSaveBar
            floating
            formId={formId}
            isDirty={isDirty}
            isSaving={isSaving}
            onDiscard={() => form.reset()}
          />
        ) : null}
      </Form>

      <ConsentTemplateViewDialog
        template={viewing}
        onOpenChange={(open) => {
          if (!open) setViewing(null);
        }}
      />
    </SettingsFormLock>
  );
}

/**
 * Hiring forms › Quick apply (`GET/PUT /hr/hiring/forms/quick-apply`, per company): the
 * public short form. Editable — the positions offered, the recruiter's words and
 * the two texts (Save sends only what changed; `hiring_settings:update`). Shown
 * only — the consent and privacy documents (edited in Consent forms), the fixed
 * fields, the endorsements offered and whether automatic AI calls are on
 * (switched in HR settings › AI calls).
 */
export function QuickApplyFormSection() {
  const query = useQuickApplyFormQuery();

  if (query.isPending) {
    return (
      <SettingsSection id="hiring-quick-apply" title="Quick apply">
        <div className="flex flex-col gap-2 p-3" aria-busy>
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      </SettingsSection>
    );
  }
  if (query.isError) {
    return (
      <SettingsSection id="hiring-quick-apply" title="Quick apply">
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load the Quick apply form."
            onRetry={() => void query.refetch()}
          />
        </div>
      </SettingsSection>
    );
  }
  return <QuickApplyForm read={query.data} />;
}
