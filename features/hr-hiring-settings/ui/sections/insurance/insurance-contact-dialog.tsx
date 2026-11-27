"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { useForm, type Control, type FieldPath, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  INSURANCE_CONTACT_COVERAGES,
  INSURANCE_CONTACT_NOTICES,
  insuranceContactFormSchema,
  type InsuranceContactFormValues,
} from "@/shared/schemas";
import {
  EditFieldRow,
  EditPhoneField,
  EditTextareaField,
  EditTextField,
  FormModal,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import {
  useCreateInsuranceContactMutation,
  useUpdateInsuranceContactMutation,
} from "../../../hooks/use-insurance-contacts";
import type { InsuranceContact } from "../../../model/types";
import {
  contactFormToCreate,
  contactFormToUpdate,
  contactToForm,
  COVERAGE_LABELS,
  emptyContactForm,
  NOTICE_LABELS,
  readContactValidationFailure,
} from "./insurance-contacts-lib";

const FORM_ID = "hiring-insurance-contact-form";

const isPlaceableFailure = (error: unknown) => readContactValidationFailure(error) !== null;
const ROOT_ERROR = "root.server" as const;

const COVERAGE_OPTIONS = INSURANCE_CONTACT_COVERAGES.map((value) => ({
  value,
  label: COVERAGE_LABELS[value],
}));
const NOTICE_OPTIONS = INSURANCE_CONTACT_NOTICES.map((value) => ({
  value,
  label: NOTICE_LABELS[value],
}));

/** A ticked list writing a string array (coverage, notices) with its own error line. */
function CheckboxGroupField({
  control,
  name,
  label,
  options,
}: {
  control: Control<InsuranceContactFormValues>;
  name: Extract<FieldPath<InsuranceContactFormValues>, "coverage" | "notices">;
  label: string;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const selected = field.value as string[];
        const toggle = (value: string, checked: boolean) =>
          field.onChange(
            checked
              ? options
                  .map((option) => option.value)
                  .filter((option) => option === value || selected.includes(option))
              : selected.filter((item) => item !== value),
          );
        return (
          <FormItem className="flex flex-col gap-2">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm/5 font-semibold text-label">{label}</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {options.map((option) => (
                  <label
                    key={option.value}
                    className="flex cursor-pointer items-center gap-2.5 text-sm/5 font-medium text-label"
                  >
                    <Checkbox
                      checked={selected.includes(option.value)}
                      onCheckedChange={(checked) => toggle(option.value, checked === true)}
                      onBlur={field.onBlur}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

/**
 * Add / Edit an insurer contact (guide 11) — saved immediately, not part of the
 * page form. Open with `contact = null` to add, a contact to edit (PATCH sends
 * only the changed fields). A 422 lands on the dialog's fields, the rest on its
 * root line (no toast); any other failure toasts from the mutation hook.
 */
export function InsuranceContactDialog({
  open,
  contact,
  onOpenChange,
}: {
  open: boolean;
  contact: InsuranceContact | null;
  onOpenChange: (open: boolean) => void;
}) {
  // A 422 the dialog can place (fields / its root line) is shown there, not toasted.
  const create = useCreateInsuranceContactMutation({ handlesError: isPlaceableFailure });
  const update = useUpdateInsuranceContactMutation({ handlesError: isPlaceableFailure });
  const isPending = create.isPending || update.isPending;

  const form = useForm<InsuranceContactFormValues>({
    resolver: zodResolver(
      insuranceContactFormSchema,
    ) as unknown as Resolver<InsuranceContactFormValues>,
    defaultValues: emptyContactForm(),
  });
  const initial = useRef<InsuranceContactFormValues>(emptyContactForm());

  useEffect(() => {
    if (!open) return;
    const values = contact ? contactToForm(contact) : emptyContactForm();
    initial.current = values;
    form.reset(values);
  }, [open, contact, form]);

  const applyFailure = (error: unknown) => {
    const failure = readContactValidationFailure(error);
    if (!failure) return;
    failure.fields.forEach(({ field, message }, index) =>
      form.setError(field, { type: "server", message }, { shouldFocus: index === 0 }),
    );
    if (failure.root.length > 0) {
      form.setError(ROOT_ERROR, { type: "server", message: failure.root.join(" ") });
    }
  };

  const onValid = (values: InsuranceContactFormValues) => {
    form.clearErrors(ROOT_ERROR);
    if (!contact) {
      create.mutate(contactFormToCreate(values), {
        onSuccess: (saved) => {
          showSuccessToast(`Added ${saved.name}.`);
          onOpenChange(false);
        },
        onError: applyFailure,
      });
      return;
    }
    const body = contactFormToUpdate(values, initial.current);
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    update.mutate(
      { uuid: contact.uuid, body },
      {
        onSuccess: (saved) => {
          showSuccessToast(`Saved ${saved.name}.`);
          onOpenChange(false);
        },
        onError: applyFailure,
      },
    );
  };

  // The dialog is portaled, but React still bubbles its submit to the page's
  // settings form — stop it here so adding a contact never saves the page.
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
        disabled={isPending}
      >
        Cancel
      </Button>
      <Button type="submit" form={FORM_ID} className="h-9 rounded-[10px]" disabled={isPending}>
        {isPending ? <Spinner className="size-4" /> : null}
        {contact ? "Save contact" : "Add contact"}
      </Button>
    </>
  );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit insurance contact" : "Add insurance contact"}
      footer={footer}
      keepOnOutsidePress
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={onSubmit} noValidate className="flex flex-col gap-1.5">
          <EditTextField control={form.control} name="name" label="Agent name" required />
          <EditTextField control={form.control} name="email" label="Email" required />
          <EditTextField
            control={form.control}
            name="company_name"
            label="Insurance company"
            required
          />
          <EditFieldRow>
            <EditTextField control={form.control} name="policy_number" label="Policy number" />
            <EditPhoneField control={form.control} name="phone" label="Phone" />
          </EditFieldRow>
          <div className="flex flex-col gap-4 py-2">
            <CheckboxGroupField
              control={form.control}
              name="coverage"
              label="Coverage"
              options={COVERAGE_OPTIONS}
            />
            <CheckboxGroupField
              control={form.control}
              name="notices"
              label="Gets notices for"
              options={NOTICE_OPTIONS}
            />
          </div>
          <EditTextareaField
            control={form.control}
            name="notes"
            label="Notes"
            placeholder="Anything the team should know about this contact"
          />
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
