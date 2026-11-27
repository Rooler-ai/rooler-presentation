"use client";

import { useEffect, type FormEvent } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ConsentTemplateRead } from "@/shared/api/generated/models";
import { consentTemplateFormSchema, type ConsentTemplateFormValues } from "@/shared/schemas";
import { EditTextareaField, EditTextField, FormModal, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { usePublishConsentTemplateMutation } from "../../hooks/use-hiring-forms";
import {
  DEFAULT_CONSENT_ACK_LABEL,
  consentFormToPublish,
  consentParagraphs,
  consentTemplateToForm,
  isConsentFormChanged,
  readPublishRefusal,
} from "../../lib/hiring-forms";

const FORM_ID = "hiring-consent-template-form";
const ROOT_ERROR = "root.server" as const;

const PLACEHOLDERS =
  "[Carrier name], [Carrier phone], [USDOT number], [Driver name], [Retention period]";

/** The document as the driver reads it: title, paragraphs, the checkbox line. */
export function ConsentTemplateViewDialog({
  template,
  onOpenChange,
}: {
  template: ConsentTemplateRead | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormModal
      open={template !== null}
      onOpenChange={onOpenChange}
      title={template?.title ?? "Consent document"}
      size="md"
    >
      {template ? (
        <div className="flex flex-col gap-3 text-sm leading-6 text-label">
          <p className="text-xs leading-[18px] text-label-secondary">
            Version {template.version}
            {template.published_at
              ? ` · published ${new Date(template.published_at).toLocaleDateString()}`
              : " · built-in text, not published yet"}
          </p>
          {consentParagraphs(template.body).map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
          <p className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-secondary px-3 py-2 font-medium">
            <Checkbox disabled aria-hidden />
            {template.ack_label}
          </p>
        </div>
      ) : null}
    </FormModal>
  );
}

/**
 * Edit a consent document and Publish it as the next version (guide 03). Packets
 * already sent keep the version they were sent with. A 422 lands on the root line.
 */
export function ConsentTemplateEditDialog({
  template,
  onOpenChange,
}: {
  template: ConsentTemplateRead | null;
  onOpenChange: (open: boolean) => void;
}) {
  const publish = usePublishConsentTemplateMutation({
    handlesError: (error) => readPublishRefusal(error) !== null,
  });
  const form = useForm<ConsentTemplateFormValues>({
    resolver: zodResolver(
      consentTemplateFormSchema,
    ) as unknown as Resolver<ConsentTemplateFormValues>,
    defaultValues: { title: "", body: "", ack_label: "" },
  });
  const values = useWatch({ control: form.control });

  useEffect(() => {
    if (template) form.reset(consentTemplateToForm(template));
  }, [template, form]);

  const changed =
    template !== null &&
    isConsentFormChanged(
      { title: values.title ?? "", body: values.body ?? "", ack_label: values.ack_label ?? "" },
      template,
    );

  const onValid = (next: ConsentTemplateFormValues) => {
    if (!template) return;
    form.clearErrors(ROOT_ERROR);
    publish.mutate(
      { docKey: template.doc_key, body: consentFormToPublish(next, template) },
      {
        onSuccess: (saved) => {
          showSuccessToast(`Published ${saved.title} (version ${saved.version}).`);
          onOpenChange(false);
        },
        onError: (error) => {
          const message = readPublishRefusal(error);
          if (message) form.setError(ROOT_ERROR, { type: "server", message });
        },
      },
    );
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit(onValid)(event);
  };

  const rootError = form.formState.errors.root?.server?.message;

  const footer = (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 rounded-[10px]"
        onClick={() => onOpenChange(false)}
        disabled={publish.isPending}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        form={FORM_ID}
        className="h-9 rounded-[10px]"
        disabled={publish.isPending || !changed}
      >
        {publish.isPending ? <Spinner className="size-4" /> : null}
        Publish version {template ? template.version + 1 : ""}
      </Button>
    </>
  );

  return (
    <FormModal
      open={template !== null}
      onOpenChange={onOpenChange}
      title={template ? `Edit ${template.title}` : "Edit consent document"}
      footer={footer}
      size="md"
      keepOnOutsidePress
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          <p className="text-xs leading-[18px] text-label-secondary">
            Publishing saves a new version. Packets already sent keep the version they were sent
            with. Plain text: separate paragraphs with a blank line. These placeholders are filled
            in when it’s sent: {PLACEHOLDERS}.
          </p>
          <EditTextField control={form.control} name="title" label="Title" required />
          <EditTextareaField
            control={form.control}
            name="body"
            label="Document text"
            placeholder="The text the driver reads and agrees to"
            className="h-[320px] resize-y"
          />
          <div className="flex flex-col gap-1">
            <EditTextField control={form.control} name="ack_label" label="Checkbox text" />
            <p className="px-1 text-xs leading-[18px] text-label-tertiary">
              Leave it empty to use the default: “{DEFAULT_CONSENT_ACK_LABEL}”.
            </p>
          </div>
          {rootError ? (
            <p role="alert" className="text-sm/5 text-accent-red">
              {rootError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
