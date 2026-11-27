"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { CitationRead } from "@/shared/api/generated/models";
import { citationFormSchema, type CitationFormValues } from "@/shared/schemas";
import { FormModal, FormModalFooter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useUpdateCitationMutation } from "../hooks/use-citation-mutations";
import { citationToFormValues, toCitationUpdate } from "../lib/citation-form";
import { courtZoneMissing } from "../lib/court-time";
import { CitationFormFields } from "./citation-form-fields";

const COURT_ZONE_REQUIRED = "Pick the court's time zone. This state has two.";

const EDIT_FORM_ID = "edit-ticket-form";

/**
 * "Edit ticket" (`PATCH /citations/{uuid}`, the `edit` action): only changed
 * fields go out. Leaving `fight` while a court track is open is the server's
 * 409, toasted with its own sentence.
 */
export function EditTicketDialog({
  citation,
  open,
  onOpenChange,
}: {
  citation: CitationRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateCitationMutation(citation.uuid);
  const [uploading, setUploading] = useState(false);
  const pending = update.isPending;
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending && !uploading) onOpenChange(next);
      }}
      title="Edit ticket"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={EDIT_FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={pending}
          submitDisabled={uploading}
        />
      }
    >
      {open ? (
        <EditTicketForm
          citation={citation}
          update={update}
          onDone={() => onOpenChange(false)}
          onUploadingChange={setUploading}
        />
      ) : null}
    </FormModal>
  );
}

function EditTicketForm({
  citation,
  update,
  onDone,
  onUploadingChange,
}: {
  citation: CitationRead;
  update: ReturnType<typeof useUpdateCitationMutation>;
  onDone: () => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  // The values the dialog opened on — the PATCH is the difference from them.
  const [initial] = useState(() => citationToFormValues(citation));
  const form = useForm<CitationFormValues>({
    resolver: zodResolver(citationFormSchema),
    defaultValues: initial,
  });

  const onSubmit = form.handleSubmit((values) => {
    // Only when the court time is being changed: an unrelated edit on an older
    // ticket with no zone stays possible (it keeps its "zone needed" flag).
    const courtChanged =
      values.court_date !== initial.court_date || values.court_time !== initial.court_time;
    if (courtChanged && courtZoneMissing(values)) {
      form.setError("court_timezone", { message: COURT_ZONE_REQUIRED });
      return;
    }
    const body = toCitationUpdate(values, initial, {
      savedTimezone: citation.court_timezone ?? null,
    });
    if (Object.keys(body).length === 0) {
      onDone();
      return;
    }
    update.mutate(body, { onSuccess: onDone });
  });

  return (
    <Form {...form}>
      <form
        id={EDIT_FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-2"
      >
        <CitationFormFields
          disabled={update.isPending}
          companyUuid={citation.company?.uuid ?? null}
          savedHandling={citation.handling}
          onUploadingChange={onUploadingChange}
        />
      </form>
    </Form>
  );
}
