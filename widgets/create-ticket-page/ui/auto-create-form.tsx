"use client";

import { useMemo, useState, type ReactNode } from "react";

import {
  TicketCreateForm,
  TicketReadResult,
  readTicketPhotos,
  ticketFilesOf,
  ticketHref,
  ticketReadToDefaults,
} from "@/features/safety-tickets";
import {
  DocumentReadUploadStep,
  useDocumentReadStep,
  useReadUploads,
  type DocumentReadFor,
} from "@/entities/safety";
import type { CitationExtractRead } from "@/shared/api/generated/models";
import { CreatePageCard, CreatePageFooter, useScopedRouter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { BackToUpload } from "./back-to-upload";

type Review = { read: CitationExtractRead; readFor: DocumentReadFor };

/**
 * Auto Create — two steps on one card. First the driver and 1–6 photos or
 * PDFs of the ticket (front and back); Next reads them
 * (`POST /safety/citations/extract`). Then the full form opens filled with
 * what the ticket shows, the read's checks and warnings over it, for the
 * person to finish and save — nothing is saved by the read itself. The files
 * are stored on the driver and kept only when the ticket is saved.
 */
export function AutoCreateForm({
  switcher,
  onCancel,
}: {
  switcher: ReactNode;
  onCancel: () => void;
}) {
  const router = useScopedRouter();
  const uploads = useReadUploads();
  const [review, setReview] = useState<Review | null>(null);
  const step = useDocumentReadStep({
    readFn: readTicketPhotos,
    filesOf: ticketFilesOf,
    attachMessage: "Add the ticket's photos or PDF.",
    uploads,
  });
  const defaults = useMemo(
    () => (review ? ticketReadToDefaults(review.read, review.readFor) : null),
    [review],
  );

  if (review && defaults) {
    return (
      <TicketCreateForm
        switcher={
          <BackToUpload
            label="Read other photos"
            onClick={() => {
              uploads.discard();
              setReview(null);
            }}
          />
        }
        before={
          <TicketReadResult
            read={review.read}
            filled={defaults.filled}
            readFor={review.readFor.driverUuid}
            uploads={uploads}
          />
        }
        defaultValues={defaults.values}
        uploads={uploads}
        onCreated={(citation) => router.push(ticketHref(citation.uuid))}
        onCancel={onCancel}
      />
    );
  }

  const { isReading } = step.reader;
  return (
    <Form {...step.form}>
      <form
        noValidate
        onSubmit={step.submit((read, readFor) => setReview({ read, readFor }))}
        className="flex min-h-0 w-full flex-1 flex-col"
      >
        <CreatePageCard>
          {switcher}
          <DocumentReadUploadStep
            files={step.files}
            caption="Select the ticket's photos or PDF — the front and the back — or drag & drop"
            isReading={isReading}
            readingLabel="Reading the ticket…"
            error={step.reader.error}
          />
        </CreatePageCard>
        <CreatePageFooter
          submitLabel="Next"
          withArrow
          disabled={isReading || !step.form.formState.isValid}
          isSubmitting={isReading}
          onCancel={onCancel}
        />
      </form>
    </Form>
  );
}
