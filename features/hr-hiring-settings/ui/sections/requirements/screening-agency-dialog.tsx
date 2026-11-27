"use client";

import { useId, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ScreeningAgencyFields } from "@/shared/api/generated/models";
import type { ScreeningAgencyRole } from "../../../model/screening-agencies";
import { SCREENING_AGENCY_COPY } from "../../../model/screening-agencies";
import { screeningAgencyFormSchema, type ScreeningAgencyFormValues } from "@/shared/schemas";
import {
  EditFieldRow,
  EditPhoneField,
  EditTextField,
  FormModal,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";

import { useSaveScreeningAgenciesMutation } from "../../../hooks/use-screening-agencies";

type AgencyValues = ScreeningAgencyFormValues;

const toValues = (agency: ScreeningAgencyFields | null | undefined): AgencyValues => ({
  name: agency?.name ?? "",
  address: agency?.address ?? "",
  phone: agency?.phone ?? "",
  website: agency?.website ?? "",
});

const orNull = (value: string) => value.trim() || null;

/**
 * "Add contact" on the MVR and Background check cards: the agency the MVR
 * authorization or the FCRA disclosure names (`PUT …/screening-agencies` with
 * that one role — the other is kept). Saves immediately; not part of the page form.
 */
export const ScreeningAgencyDialog = ({
  role,
  open,
  onOpenChange,
  agency,
}: {
  role: ScreeningAgencyRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agency: ScreeningAgencyFields | null | undefined;
}) => {
  const copy = SCREENING_AGENCY_COPY[role];
  const formId = useId();
  const save = useSaveScreeningAgenciesMutation();
  const form = useForm<AgencyValues>({
    resolver: zodResolver(screeningAgencyFormSchema),
    values: toValues(agency),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    // The dialog is portalled, but React still bubbles its submit to the page form.
    event.stopPropagation();
    void form.handleSubmit((values) =>
      save.mutate(
        {
          [role]: {
            name: values.name.trim(),
            address: orNull(values.address),
            phone: orNull(values.phone),
            website: orNull(values.website),
          },
        },
        {
          onSuccess: () => {
            showSuccessToast(`${copy.title} saved.`);
            onOpenChange(false);
          },
        },
      ),
    )(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={agency ? copy.title : `Add ${copy.title.toLowerCase()}`}
      keepOnOutsidePress
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          <p className="text-sm leading-5 text-label-secondary">{copy.description}</p>
          <EditTextField control={form.control} name="name" label="Agency name" required />
          <EditTextField control={form.control} name="address" label="Address" />
          <EditFieldRow>
            <EditPhoneField control={form.control} name="phone" label="Phone" />
            <EditTextField control={form.control} name="website" label="Website" />
          </EditFieldRow>
        </form>
      </Form>
    </FormModal>
  );
};
