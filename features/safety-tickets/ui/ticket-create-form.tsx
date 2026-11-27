"use client";

import { useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { ReadUploads } from "@/entities/safety";
import type { CitationRead } from "@/shared/api/generated/models";
import {
  CITATION_CREATE_FORM_DEFAULTS,
  citationCreateFormSchema,
  type CitationCreateFormValues,
} from "@/shared/schemas";
import { useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import {
  CompanyField,
  CreatePageCard,
  CreatePageFooter,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useCreateCitationMutation } from "../hooks/use-citation-mutations";
import { toCitationCreate } from "../lib/citation-form";
import { courtZoneMissing } from "../lib/court-time";
import { CitationFormFields } from "./citation-form-fields";

const COURT_ZONE_REQUIRED = "Pick the court's time zone. This state has two.";

/**
 * The New ticket form (`POST /citations`) on a create page's card: the driver
 * and the offense date are required; under several companies the form asks
 * which one the ticket belongs to. `switcher` and `before` sit at the top of
 * the card (the Auto / Manual pills, or the Auto tab's read result over the
 * values it filled, `defaultValues`). `uploads` is the Auto read's stored
 * files, kept on a successful save. On save the ticket's page opens.
 */
export function TicketCreateForm({
  switcher,
  before,
  defaultValues,
  uploads,
  onCreated,
  onCancel,
}: {
  switcher?: ReactNode;
  before?: ReactNode;
  defaultValues?: Partial<CitationCreateFormValues>;
  uploads?: ReadUploads;
  onCreated: (citation: CitationRead) => void;
  onCancel: () => void;
}) {
  const create = useCreateCitationMutation();
  const [uploading, setUploading] = useState(false);
  const singleCompanyId = useSingleCompanyId();
  const form = useForm<CitationCreateFormValues>({
    resolver: zodResolver(citationCreateFormSchema),
    defaultValues: { ...CITATION_CREATE_FORM_DEFAULTS, ...defaultValues },
  });
  // The pickers follow the company the ticket goes to (the one company when hidden).
  const pickedCompany = useWatch({ control: form.control, name: "company_uuid" });
  const companyUuid = pickedCompany || singleCompanyId;
  const pending = create.isPending;

  const onSubmit = form.handleSubmit((values) => {
    if (courtZoneMissing(values)) {
      form.setError("court_timezone", { message: COURT_ZONE_REQUIRED });
      return;
    }
    const body = withCompanyUuid(toCitationCreate(values), values.company_uuid, singleCompanyId);
    create.mutate(body, {
      onSuccess: (citation) => {
        uploads?.keep();
        showSuccessToast("Ticket saved");
        onCreated(citation);
      },
      onError: (error) => {
        // The server's "choose a company" lands on the company field.
        if (setCompanyChoiceError(error, form.setError)) return;
        // 422s (traffic school for a CDL driver, a contact that isn't the company's) read as sent.
        showApiErrorToast(error, "Couldn't save the ticket.");
      },
    });
  });

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex min-h-0 w-full flex-1 flex-col"
      >
        <CreatePageCard>
          {switcher}
          {before}
          <div className="flex w-full flex-col gap-2">
            <CompanyField variant="floating" disabled={pending} />
            <CitationFormFields
              disabled={pending}
              companyUuid={companyUuid}
              onUploadingChange={setUploading}
            />
          </div>
        </CreatePageCard>
        <CreatePageFooter
          submitLabel="Save the ticket"
          disabled={pending || uploading}
          isSubmitting={pending}
          onCancel={onCancel}
        />
      </form>
    </Form>
  );
}
