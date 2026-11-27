"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch, type Control, type UseFormSetValue } from "react-hook-form";

import type { DisqualificationRead } from "@/shared/api/generated/models";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import {
  CDL_DISQUALIFICATION_SOURCES,
  cdlDisqualificationConfirmFormSchema,
  cdlDisqualificationRecordFormSchema,
  type CdlDisqualificationConfirmFormValues,
  type CdlDisqualificationRecordFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditSwitchField,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  useConfirmDisqualification,
  useRecordDisqualification,
} from "../../hooks/use-license-holds";
import {
  CONFIRMED_BY_LABEL,
  disqualificationLengthLine,
  disqualificationTableLabel,
  federalMinimumNote,
} from "../../lib/license-hold-format";
import { toDisqualificationDecisionBody } from "../../lib/license-hold-payloads";
import { TicketFileField } from "./ticket-file-field";
import { showRefusalUnder } from "./form-refusal";

const SOURCE_OPTIONS = CDL_DISQUALIFICATION_SOURCES.map((value) => ({
  value,
  label: CONFIRMED_BY_LABEL[value] ?? value,
}));

const STATE_OPTIONS = [...US_STATE_OPTIONS];

/**
 * The decision's fields, shared by confirm (a likely row) and record (a new
 * row for a picked driver). Typed over the record form; the confirm form is
 * the same shape minus `driver_uuid`. "For life" hides and clears the last
 * day (the backend takes `lifetime: true` with no `to_on`); "No
 * reinstatement" shows with it on the record form only.
 */
function DecisionFields({
  control,
  setValue,
  driverUuid,
  onUploadingChange,
  offerNoReinstatement,
}: {
  control: Control<CdlDisqualificationRecordFormValues>;
  setValue: UseFormSetValue<CdlDisqualificationRecordFormValues>;
  driverUuid: string;
  onUploadingChange: (uploading: boolean) => void;
  offerNoReinstatement: boolean;
}) {
  const lifetime = useWatch({ control, name: "lifetime" });

  useEffect(() => {
    if (!lifetime) {
      setValue("no_reinstatement", false);
      return;
    }
    setValue("to_on", "", { shouldValidate: false });
  }, [lifetime, setValue]);

  return (
    <>
      <EditSelectField
        control={control}
        name="confirmed_by"
        label="The decision is from"
        options={SOURCE_OPTIONS}
        required
      />
      <EditSwitchField
        control={control}
        name="lifetime"
        label="For life"
        description="The state disqualified the driver for life — there is no last day."
      />
      {lifetime && offerNoReinstatement ? (
        <EditSwitchField
          control={control}
          name="no_reinstatement"
          label="No reinstatement"
          description="A controlled-substance or human-trafficking felony (383.51(a)(6)): the CDL never comes back."
        />
      ) : null}
      <EditFieldRow>
        <EditDateField control={control} name="from_on" label="First day" required />
        {lifetime ? null : (
          <EditDateField control={control} name="to_on" label="Last day" required />
        )}
      </EditFieldRow>
      <EditSelectField control={control} name="state" label="State" options={STATE_OPTIONS} />
      <TicketFileField
        control={control}
        name="evidence_file_uuid"
        purpose="disqualification_evidence"
        label="The MVR or the state's notice"
        driverUuid={driverUuid}
        onUploadingChange={onUploadingChange}
      />
    </>
  );
}

const confirmDefaults = (
  disqualification: Pick<DisqualificationRead, "state" | "lifetime">,
): CdlDisqualificationConfirmFormValues => ({
  confirmed_by: "mvr",
  from_on: "",
  to_on: "",
  // A lifetime row (a Table 1 second offense…) starts "For life"; the state may still give dates.
  lifetime: Boolean(disqualification.lifetime),
  no_reinstatement: false,
  state: disqualification.state ?? "",
  evidence_file_uuid: "",
});

/**
 * "Record the state's decision" on a likely disqualification (likely →
 * confirmed): where it's read, the state's dates, optionally the state and
 * the document. The driver is then held for those dates (until proof of
 * reinstatement after them).
 */
export function ConfirmDisqualificationDialog({
  disqualification,
  title,
  open,
  onOpenChange,
}: {
  disqualification: DisqualificationRead;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = `cdl-disqualification-confirm-${disqualification.uuid}`;
  const mutation = useConfirmDisqualification(disqualification.uuid);
  // An upload in flight blocks Save and closing, so its file is never lost.
  const [uploading, setUploading] = useState(false);
  const form = useForm<CdlDisqualificationConfirmFormValues>({
    resolver: zodResolver(cdlDisqualificationConfirmFormSchema),
    defaultValues: confirmDefaults(disqualification),
  });

  useEffect(() => {
    if (open) form.reset(confirmDefaults(disqualification));
    // Reset on opening only; the record refetches while the dialog is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = form.handleSubmit((values) =>
    mutation.mutate(toDisqualificationDecisionBody(values), {
      onSuccess: () => onOpenChange(false),
      onError: (error) => showRefusalUnder(error, form, "to_on"),
    }),
  );

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && (mutation.isPending || uploading)) return;
        onOpenChange(next);
      }}
      title={title}
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => {
            if (!uploading) onOpenChange(false);
          }}
          isPending={mutation.isPending}
          submitDisabled={uploading}
          submitLabel="Save"
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 px-1 text-sm text-label-secondary">
            <p>
              {`Rooler's count: ${disqualificationLengthLine(disqualification)} (${disqualificationTableLabel(disqualification.table)}).`}{" "}
              Enter what the state decided.
            </p>
            {federalMinimumNote(disqualification) ? (
              <p>{federalMinimumNote(disqualification)}</p>
            ) : null}
          </div>
          <DecisionFields
            // The confirm values are the record values minus the driver.
            control={form.control as unknown as Control<CdlDisqualificationRecordFormValues>}
            setValue={
              form.setValue as unknown as UseFormSetValue<CdlDisqualificationRecordFormValues>
            }
            driverUuid={disqualification.driver?.uuid ?? ""}
            onUploadingChange={setUploading}
            offerNoReinstatement={false}
          />
        </form>
      </Form>
    </FormModal>
  );
}

const recordDefaults = (): CdlDisqualificationRecordFormValues => ({
  driver_uuid: "",
  confirmed_by: "state_notice",
  from_on: "",
  to_on: "",
  lifetime: false,
  no_reinstatement: false,
  state: "",
  evidence_file_uuid: "",
});

/**
 * "Record a disqualification" — the state disqualified a driver Rooler had no
 * likely row for. Starts from the driver picker; the body is confirm's. Opens
 * the new disqualification on success.
 */
export function RecordDisqualificationDialog({
  open,
  onOpenChange,
  onRecorded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecorded: (disqualificationUuid: string) => void;
}) {
  const formId = "cdl-disqualification-record";
  const mutation = useRecordDisqualification();
  // An upload in flight blocks Save and closing, so its file is never lost.
  const [uploading, setUploading] = useState(false);
  const form = useForm<CdlDisqualificationRecordFormValues>({
    resolver: zodResolver(cdlDisqualificationRecordFormSchema),
    defaultValues: recordDefaults(),
  });
  const driverUuid = form.watch("driver_uuid");

  useEffect(() => {
    if (open) form.reset(recordDefaults());
  }, [open, form]);

  const submit = form.handleSubmit(({ driver_uuid, ...decision }) =>
    mutation.mutate(
      { driverUuid: driver_uuid, body: toDisqualificationDecisionBody(decision) },
      {
        onSuccess: (created) => {
          onOpenChange(false);
          onRecorded(created.uuid);
        },
        onError: (error) => showRefusalUnder(error, form, "to_on"),
      },
    ),
  );

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && (mutation.isPending || uploading)) return;
        onOpenChange(next);
      }}
      title="Record a disqualification"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => {
            if (!uploading) onOpenChange(false);
          }}
          isPending={mutation.isPending}
          submitDisabled={uploading}
          submitLabel="Record"
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
          <p className="px-1 text-sm text-label-secondary">
            For a disqualification the state made that Rooler didn&apos;t count. The driver is held
            for its dates, and until proof of reinstatement after them.
          </p>
          <EditEntityField
            control={form.control}
            name="driver_uuid"
            label="Driver"
            entityType="driver"
            required
            onSelect={() => form.setValue("evidence_file_uuid", "")}
          />
          <DecisionFields
            control={form.control}
            setValue={form.setValue}
            driverUuid={driverUuid}
            onUploadingChange={setUploading}
            offerNoReinstatement
          />
        </form>
      </Form>
    </FormModal>
  );
}
