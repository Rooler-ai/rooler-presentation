"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import type { SopDetail } from "@/entities/sop";
import type { RosterPerson } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { useTargetCompanyUuid } from "@/shared/tenancy";
import {
  COMPANY_FIELD_NAME,
  CompanyField,
  EditSelectField,
  FormModal,
  FormModalFooter,
  UploadDropzone,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useRecordPaperAckMutation, type SopScanOwner } from "../../hooks";

const FORM_ID = "sop-paper-ack-form";
const SCAN_ACCEPT = "application/pdf,image/*";

const paperAckFormSchema = z.object({
  person: z.string().min(1, "Pick who signed it."),
  [COMPANY_FIELD_NAME]: z.string(),
});
type PaperAckFormValues = z.infer<typeof paperAckFormSchema>;

/** A roster row as a select value: `driver:{uuid}` / `staff:{uuid}`. */
const personValue = (row: RosterPerson) => `${row.kind}:${row.person?.uuid ?? ""}`;

const KIND_LABELS: Record<string, string> = { driver: "Driver", staff: "Staff" };

/**
 * "Record a signed paper copy": pick who signed it among the people who owe
 * the SOP, upload the scan, then `POST …/acknowledgments/in-person`. A
 * driver's scan goes into the driver's own files; a staff member is no file
 * owner, so theirs goes into a company's files (the company field shows when
 * several companies are selected). Both under a "SOP acknowledgments" folder.
 * Mount it only while open.
 */
export function SopPaperAckDialog({
  sop,
  owed,
  open,
  onOpenChange,
}: {
  sop: SopDetail;
  owed: RosterPerson[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const record = useRecordPaperAckMutation();
  const pending = record.isPending;
  const files = useUploadFiles({ multiple: false, maxFiles: 1, accept: SCAN_ACCEPT });
  const [fileError, setFileError] = useState<string | null>(null);

  const options = useMemo(
    () =>
      owed
        .filter((row) => row.person?.uuid)
        .map((row) => ({
          value: personValue(row),
          label: `${row.person?.name ?? "—"} · ${KIND_LABELS[row.kind] ?? row.kind}`,
        })),
    [owed],
  );

  const form = useForm<PaperAckFormValues>({
    resolver: zodResolver(paperAckFormSchema),
    defaultValues: {
      person: options.length === 1 ? (options[0]?.value ?? "") : "",
      [COMPANY_FIELD_NAME]: "",
    },
  });
  const person = useWatch({ control: form.control, name: "person" });
  const pickedCompany = useWatch({ control: form.control, name: COMPANY_FIELD_NAME });
  const companyUuid = useTargetCompanyUuid(pickedCompany || null);
  const [kind, personUuid] = person ? person.split(":") : ["", ""];
  const isStaff = kind === "staff";

  const onSubmit = form.handleSubmit((values) => {
    const [pickedKind = "", uuid = ""] = values.person.split(":");
    const file = files.getValidFiles()[0];
    if (!file) {
      setFileError("Upload the scan of the signed sheet.");
      return;
    }
    setFileError(null);
    let scanOwner: SopScanOwner;
    if (pickedKind === "driver") {
      scanOwner = { owner_type: "drivers", owner_uuid: uuid };
    } else if (companyUuid) {
      scanOwner = { owner_type: "companies", owner_uuid: companyUuid };
    } else {
      form.setError(COMPANY_FIELD_NAME, {
        type: "manual",
        message: "Choose the company whose files keep the scan.",
      });
      return;
    }
    record.mutate(
      {
        sopUuid: sop.uuid,
        person: pickedKind === "driver" ? { driver_uuid: uuid } : { user_uuid: uuid },
        scanOwner,
        file,
      },
      {
        onSuccess: () => {
          showSuccessToast("Signed paper copy recorded.");
          onOpenChange(false);
        },
        onError: (error) => {
          // The backend's own sentence: "Name the driver or the staff member…", "The signed sheet wasn't found…".
          showApiErrorToast(error, "Couldn't record the signed paper copy.");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Record a signed paper copy"
      // Every file-upload modal is 660px (Figma 5538:80359).
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Record"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-3"
        >
          <p className="px-1 text-sm text-label-secondary">
            For someone who signed a printed copy of {sop.title}. It counts as their acknowledgment
            of the version in effect.
          </p>
          <EditSelectField
            control={form.control}
            name="person"
            label="Who signed it"
            options={options}
            required
            disabled={pending}
          />
          {isStaff && personUuid ? <CompanyField disabled={pending} /> : null}
          <div className="flex flex-col gap-1.5">
            <UploadDropzone
              files={files}
              title="Upload the scan"
              caption="A PDF or a photo of the signed sheet"
              disabled={pending}
            />
            {fileError ? (
              <p role="alert" className="px-1 text-xs text-accent-red">
                {fileError}
              </p>
            ) : null}
          </div>
        </form>
      </Form>
    </FormModal>
  );
}
