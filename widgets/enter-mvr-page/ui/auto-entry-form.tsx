"use client";

import { useMemo, useState, type ReactNode } from "react";

import {
  MvrEntryForm,
  MvrReadResult,
  mvrFilesOf,
  mvrReadToDefaults,
  readMvr,
  type MvrSaved,
} from "@/features/safety-mvr-entry";
import {
  DocumentReadUploadStep,
  useDocumentReadStep,
  useReadUploads,
  type DocumentReadFor,
} from "@/entities/safety";
import type { MvrExtractRead } from "@/shared/api/generated/models";
import { CreatePageCard, CreatePageFooter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { BackToUpload } from "./back-to-upload";

type Review = { read: MvrExtractRead; readFor: DocumentReadFor };

/**
 * Auto — two steps on one card. First the driver and the MVR (a PDF, or 1–6
 * photos of its pages); Next reads it (`POST /safety/citations/from-mvr/extract`).
 * Then the full form opens filled with the MVR's date and state, the license
 * kind it shows, the stored file and the conviction lines, the read's checks
 * over it and "what the MVR shows" next to the four checks — which the person
 * ticks themselves (counsel Q8). The file is stored on the driver and kept
 * only when the MVR is saved.
 */
export function AutoEntryForm({
  switcher,
  onCancel,
  onSaved,
}: {
  switcher: ReactNode;
  onCancel: () => void;
  onSaved: (saved: MvrSaved) => void;
}) {
  const uploads = useReadUploads();
  const [review, setReview] = useState<Review | null>(null);
  const step = useDocumentReadStep({
    readFn: readMvr,
    filesOf: mvrFilesOf,
    attachMessage: "Add the MVR — a PDF, or photos of its pages.",
    uploads,
  });
  const defaults = useMemo(
    () => (review ? mvrReadToDefaults(review.read, review.readFor) : null),
    [review],
  );

  if (review && defaults) {
    return (
      <MvrEntryForm
        switcher={
          <BackToUpload
            label="Read another file"
            onClick={() => {
              uploads.discard();
              setReview(null);
            }}
          />
        }
        before={
          <MvrReadResult read={review.read} readFor={review.readFor.driverUuid} uploads={uploads} />
        }
        defaultValues={defaults}
        shown={review.read.shown}
        readFor={review.readFor.driverUuid}
        uploads={uploads}
        onSaved={onSaved}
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
            caption="Select the MVR as a PDF, or photos of its pages, or drag & drop"
            isReading={isReading}
            readingLabel="Reading the MVR…"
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
