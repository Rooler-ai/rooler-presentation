"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";

import {
  MAIL_SECURITY_ATTACK_VECTOR_LABELS,
  MAIL_SECURITY_SEVERITY_LABELS,
  useCreateAdvisoryMutation,
  useUpdateAdvisoryMutation,
} from "@/entities/mail-security";
import type { MailSecurityAdvisoryRead } from "@/shared/api/generated/models";
import {
  ChipsInput,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormDrawer,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/shared/ui/components/form";
import { IconLock01 } from "@/shared/ui/icons";
import { SettingsSectionNotice } from "@/shared/ui/settings-page";

import {
  ADVISORY_ATTACK_VECTORS,
  ADVISORY_EXAMPLE_LIST_MAX,
  ADVISORY_SEVERITIES,
  advisoryFormSchema,
  advisoryFormToCreate,
  advisoryFormToUpdate,
  advisoryToFormValues,
  type AdvisoryFormDraft,
  type AdvisoryFormValues,
} from "../../model/advisory-form";
import { AdvisoryBodyEditor } from "./advisory-body-editor";

const FORM_ID = "mail-security-advisory-form";

const VECTOR_OPTIONS = ADVISORY_ATTACK_VECTORS.map((value) => ({
  value,
  label: MAIL_SECURITY_ATTACK_VECTOR_LABELS[value],
}));
const SEVERITY_OPTIONS = ADVISORY_SEVERITIES.map((value) => ({
  value,
  label: MAIL_SECURITY_SEVERITY_LABELS[value],
}));

const SectionTitle = ({ children }: { children: string }) => (
  <div className="flex items-center gap-3">
    <h3 className="shrink-0 text-base/5 font-semibold text-label">{children}</h3>
    <span className="h-px flex-1 bg-line" aria-hidden="true" />
  </div>
);

export type AdvisoryFormDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Set = edit this advisory; null = a new draft. */
  advisory: MailSecurityAdvisoryRead | null;
};

/** New / edit an organization advisory (`mail_security:manage`). Saved as is — publishing is a separate step. */
export function AdvisoryFormDrawer({ open, onOpenChange, advisory }: AdvisoryFormDrawerProps) {
  const createMutation = useCreateAdvisoryMutation();
  const updateMutation = useUpdateAdvisoryMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const form = useForm<AdvisoryFormDraft>({
    resolver: zodResolver(advisoryFormSchema) as unknown as Resolver<AdvisoryFormDraft>,
    defaultValues: advisoryToFormValues(advisory),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (open) form.reset(advisoryToFormValues(advisory));
  }, [open, advisory, form]);

  const close = () => onOpenChange(false);

  const onSubmit = (draft: AdvisoryFormDraft) => {
    // The resolver has validated the draft: both picks are set.
    const values = draft as AdvisoryFormValues;
    if (advisory) {
      updateMutation.mutate(
        { advisoryUuid: advisory.uuid, ...advisoryFormToUpdate(values) },
        {
          onSuccess: () => {
            showSuccessToast("Advisory saved.");
            close();
          },
        },
      );
    } else {
      createMutation.mutate(advisoryFormToCreate(values), {
        onSuccess: () => {
          showSuccessToast("Draft advisory created.");
          close();
        },
      });
    }
  };

  return (
    <FormDrawer
      open={open}
      onOpenChange={(next) => {
        if (!isSubmitting) onOpenChange(next);
      }}
      title={advisory ? "Edit advisory" : "New advisory"}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 w-[100px] rounded-xl border-line"
            disabled={isSubmitting}
            onClick={close}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 min-w-[100px] rounded-xl"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving…" : advisory ? "Save" : "Create"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
          noValidate
        >
          <SettingsSectionNotice icon={<IconLock01 aria-hidden />}>
            Only your organization sees this advisory. It is never published on Rooler&apos;s public
            site.
          </SettingsSectionNotice>

          <div className="flex flex-col gap-2">
            <EditTextField control={form.control} name="title" label="Title" required />
            <EditTextareaField
              control={form.control}
              name="summary"
              label="Summary"
              placeholder="One or two sentences shown in the list"
            />
            <EditSelectField
              control={form.control}
              name="attack_vector"
              label="Attack vector"
              options={VECTOR_OPTIONS}
              required
            />
            <EditSelectField
              control={form.control}
              name="severity"
              label="Severity"
              options={SEVERITY_OPTIONS}
              required
            />
            <EditTextField control={form.control} name="slug" label="Slug (optional)" />
            <p className="px-1 text-xs leading-4 text-label-secondary">
              The advisory&apos;s address. Left empty, one is made from the title.
            </p>
          </div>

          <FormField
            control={form.control}
            name="body_html"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Article</FormLabel>
                {open ? (
                  <AdvisoryBodyEditor
                    key={advisory?.uuid ?? "new"}
                    initialHtml={advisory?.body_html ?? ""}
                    onChange={field.onChange}
                    placeholder="What happened, what to look for, what to do"
                  />
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />

          <section className="flex flex-col gap-3">
            <SectionTitle>Example message (optional)</SectionTitle>
            <p className="text-sm leading-5 text-label-secondary">
              What the message looked like. Write domains and links defanged (example[.]com,
              hxxps://…) so nobody can click them.
            </p>
            <div className="flex flex-col gap-2">
              <EditTextField control={form.control} name="example_subject" label="Subject" />
              <EditTextField
                control={form.control}
                name="example_sender_name"
                label="Sender name"
              />
              <EditTextField
                control={form.control}
                name="example_sender_domain"
                label="Sender domain"
              />
              <ListField
                control={form.control}
                name="example_links"
                label="Links"
                placeholder="Type a link and press Enter"
              />
              <ListField
                control={form.control}
                name="example_reasons"
                label="Why it was suspicious"
                placeholder="Type a reason and press Enter"
              />
            </div>
          </section>
        </form>
      </Form>
    </FormDrawer>
  );
}

function ListField({
  control,
  name,
  label,
  placeholder,
}: {
  control: ReturnType<typeof useForm<AdvisoryFormDraft>>["control"];
  name: "example_links" | "example_reasons";
  label: string;
  placeholder: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <ChipsInput
            tags={(field.value ?? []).map((text, index) => ({ id: `${index}-${text}`, text }))}
            onChange={(tags) => field.onChange(tags.map((tag) => tag.text))}
            placeholder={placeholder}
            maxTags={ADVISORY_EXAMPLE_LIST_MAX}
            addOnBlur
            inputProps={{ "aria-label": label }}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
