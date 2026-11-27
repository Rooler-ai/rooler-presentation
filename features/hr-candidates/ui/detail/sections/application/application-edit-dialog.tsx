"use client";

import { useMemo } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { z } from "zod";

import { cn } from "@/shared/lib/cn";
import { EditTextareaField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  useApplicationFormDefinition,
  useEditApplicationSectionMutation,
} from "../../../../hooks/use-candidate-application-edit";
import {
  buildEditPayload,
  buildSectionForm,
  editFieldErrors,
  isFormPath,
  isPageSkippedIn,
  isShownIn,
  sectionScope,
  toEditValues,
  type ApplicationEditPage,
  type ApplicationEditSection,
  type ApplicationFormDefinition,
} from "../../../../lib/application-edit";
import {
  prefillSection,
  type ApplicationEditPrefill,
} from "../../../../lib/application-edit-prefill";
import type { CandidateApplication } from "../../../../model/candidate-application";
import {
  ApplicationEditField,
  ApplicationEditGroupField,
  isWideField,
  type ApplicationEditFormValues,
} from "./application-edit-fields";

const FORM_ID = "application-section-edit";

/** The backend's `ApplicationSectionEdit.reason`: 10–1000 characters, every staff edit audited. */
const editSchema = z.object({
  values: z.record(z.string(), z.unknown()),
  reason: z
    .string()
    .trim()
    .min(10, "Say why you are changing the application (at least 10 characters)")
    .max(1000, "Keep the reason under 1000 characters"),
});

export interface ApplicationEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  caseUuid: string;
  section: ApplicationEditSection;
  /** "Edit address". */
  title: string;
  /** The tab's signed version — what the form starts from. */
  application: CandidateApplication;
}

/**
 * A staff edit of one application section — one dialog for every section,
 * drawn from the definition (`GET …/application/form`): the section's pages,
 * their fields and repeat groups, prefilled from the shown version's stored
 * answers (`values`), and a required reason. Saving sends only what changed
 * (`PATCH …/application`); the server keeps it as a new signed version marked as
 * a staff edit, and the driver's own signed version stays the legal record.
 */
export function ApplicationEditDialog(props: ApplicationEditDialogProps) {
  const { open, onOpenChange, caseUuid, section, title, application } = props;
  const definition = useApplicationFormDefinition(caseUuid, open);
  const prefill = useMemo(
    () => (definition.data ? prefillSection(section, application.values, definition.data) : null),
    [section, application, definition.data],
  );

  if (!definition.data || !prefill) {
    return (
      <FormModal open={open} onOpenChange={onOpenChange} title={title} size="md">
        {definition.isError ? (
          <p className="text-sm/5 font-medium text-label-secondary">
            The application form didn&apos;t load. Close this and try again.
          </p>
        ) : (
          <div className="flex flex-col gap-2" aria-busy>
            <Skeleton className="h-[50px] rounded-xl" />
            <Skeleton className="h-[50px] rounded-xl" />
            <Skeleton className="h-[110px] rounded-xl" />
          </div>
        )}
      </FormModal>
    );
  }

  return <SectionEditForm {...props} definition={definition.data} prefill={prefill} />;
}

function SectionEditForm({
  open,
  onOpenChange,
  caseUuid,
  section,
  title,
  definition,
  prefill,
}: ApplicationEditDialogProps & {
  definition: ApplicationFormDefinition;
  prefill: ApplicationEditPrefill;
}) {
  const pages = useMemo(() => buildSectionForm(definition, section), [definition, section]);
  // The form's starting point, and what the payload is diffed against.
  const baseline = useMemo(() => toEditValues(pages, prefill.answers), [pages, prefill]);
  const mutation = useEditApplicationSectionMutation(caseUuid);

  const form = useForm<ApplicationEditFormValues>({
    resolver: zodResolver(editSchema) as unknown as Resolver<ApplicationEditFormValues>,
    defaultValues: { values: baseline, reason: "" },
  });
  const values = (useWatch({ control: form.control, name: "values" }) ?? baseline) as Record<
    string,
    unknown
  >;
  const scope = sectionScope(pages, values);
  const changed = Object.keys(buildEditPayload(pages, values, baseline)).length > 0;

  const submit = form.handleSubmit(({ values: edited, reason }) => {
    const payload = buildEditPayload(pages, edited, baseline);
    if (!Object.keys(payload).length) return;
    mutation.mutate(
      { section, values: payload, reason: reason.trim() },
      {
        onSuccess: (tab) => {
          const version = (tab.version as { version?: number } | undefined)?.version;
          showSuccessToast(
            version ? `Application updated — saved as version ${version}.` : "Application updated.",
          );
          onOpenChange(false);
        },
        onError: (error) => {
          const refusal =
            isAxiosError(error) && error.response?.status === 422
              ? editFieldErrors(error.response.data)
              : null;
          let placedAll = Boolean(refusal && Object.keys(refusal.errors).length);
          for (const [key, message] of Object.entries(refusal?.errors ?? {})) {
            if (isFormPath(pages, key)) {
              form.setError(`values.${key}`, { type: "server", message });
            } else {
              placedAll = false;
            }
          }
          // Field errors sit on their fields; anything else (reason too short,
          // "Nothing changed", no signed version) is the toast.
          if (!placedAll) showApiErrorToast(error, "Couldn't save the change");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="md"
      keepOnOutsidePress
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={!changed || mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1 text-sm/5 font-medium text-label-secondary">
            <p>
              Saving creates a new signed version marked as a staff edit, with your reason. The
              driver&apos;s own signed version stays the legal record.
            </p>
            {section === "employment" ? (
              <p>
                A new employer subject to FMCSRs or DOT testing also gets a previous-employer check
                request in the PEV tab.
              </p>
            ) : null}
          </div>

          {pages.map((page) => (
            <SectionPage
              key={page.number}
              page={page}
              titled={pages.length > 1}
              skipped={isPageSkippedIn(page, scope)}
              scope={scope}
              control={form.control}
              last4={prefill.last4}
            />
          ))}

          <div className="flex flex-col gap-1.5 border-t border-line pt-4">
            <EditTextareaField
              control={form.control}
              name="reason"
              label="Reason for the change *"
              placeholder="Why the application is being changed (at least 10 characters)"
            />
          </div>
        </form>
      </Form>
    </FormModal>
  );
}

function SectionPage({
  page,
  titled,
  skipped,
  scope,
  control,
  last4,
}: {
  page: ApplicationEditPage;
  titled: boolean;
  skipped: boolean;
  scope: Record<string, unknown>;
  control: ReturnType<typeof useForm<ApplicationEditFormValues>>["control"];
  last4: Record<string, string>;
}) {
  return (
    <section className="flex flex-col gap-2">
      {titled ? <h3 className="text-base/6 font-semibold text-label">{page.title}</h3> : null}
      {skipped ? (
        <p className="text-sm/5 font-medium text-label-secondary">
          {page.skipMessage ?? "Not asked for this answer."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {page.items.map((item) =>
            item.kind === "group" ? (
              <ApplicationEditGroupField
                key={item.group.repeat}
                control={control}
                group={item.group}
              />
            ) : isShownIn(item.field, scope) ? (
              <div key={item.field.key} className={cn(isWideField(item.field) && "sm:col-span-2")}>
                <ApplicationEditField
                  control={control}
                  field={item.field}
                  name={`values.${item.field.key}`}
                  last4={last4[item.field.key]}
                />
              </div>
            ) : null,
          )}
        </div>
      )}
    </section>
  );
}
