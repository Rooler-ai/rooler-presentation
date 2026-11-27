"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { formatDate } from "@/shared/lib/format";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import {
  REINSTATEMENT_MVR_CHECKS,
  REINSTATEMENT_PROOF_KINDS,
  licenseHoldReinstatedFormSchema,
  type LicenseHoldReinstatedFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import { useDisqualificationReinstated, useNoticeReinstated } from "../../hooks/use-license-holds";
import { MVR_CHECK_LABEL, PROOF_LABEL } from "../../lib/license-hold-format";
import { toReinstatedBody } from "../../lib/license-hold-payloads";
import { showRefusalUnder } from "./form-refusal";
import { TicketFileField } from "./ticket-file-field";

const STATE_OPTIONS = [...US_STATE_OPTIONS];

const proofOptions = (lifetime: boolean) =>
  (lifetime ? (["state_letter"] as const) : REINSTATEMENT_PROOF_KINDS).map((value) => ({
    value,
    label: PROOF_LABEL[value] ?? value,
  }));

const emptyValues = (actedState: string | null): LicenseHoldReinstatedFormValues => ({
  reinstated_on: "",
  proof: "state_letter",
  // The proof must come from the state that acted: start from it.
  proof_state: (actedState ?? "").toUpperCase(),
  proof_file_uuid: "",
  mvr_checks: {
    license_valid: false,
    class_and_endorsements: false,
    medical_current: false,
    no_withdrawals: false,
  },
});

export type ReinstatedTarget =
  | { kind: "notice"; uuid: string; driverUuid: string; actedState: string | null }
  | {
      kind: "disqualification";
      uuid: string;
      driverUuid: string;
      toOn: string | null;
      actedState: string | null;
      /** A lifetime disqualification: only the state's reinstatement letter counts. */
      lifetime: boolean;
    };

/**
 * "The license is valid again" — the only thing that ends a license-action or
 * disqualification hold (an end date never does). Proof is required and must
 * come from the state that took the action (counsel Q8): its reinstatement
 * letter, its dated license-status printout, or a clean MVR from the licensing
 * state with all four checks ticked. After a lifetime disqualification only the
 * letter counts. For a disqualification the day must come after its last day.
 */
export function ReinstatedDialog({
  target,
  title,
  open,
  onOpenChange,
}: {
  target: ReinstatedTarget;
  /** The backend's action label ("Record the license valid again", "Attach proof of reinstatement"). */
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = `license-hold-reinstated-${target.uuid}`;
  const afterOn = target.kind === "disqualification" ? target.toOn : null;
  const lifetime = target.kind === "disqualification" && target.lifetime;
  const actedState = target.actedState?.toUpperCase() || null;
  const schema = useMemo(
    () => licenseHoldReinstatedFormSchema({ afterOn, lifetime }),
    [afterOn, lifetime],
  );
  const noticeMutation = useNoticeReinstated(target.uuid);
  const disqualificationMutation = useDisqualificationReinstated(target.uuid);
  const mutation = target.kind === "notice" ? noticeMutation : disqualificationMutation;
  // An upload in flight blocks Save and closing, so its file is never lost.
  const [uploading, setUploading] = useState(false);

  const form = useForm<LicenseHoldReinstatedFormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues(actedState),
  });
  const proof = form.watch("proof");

  useEffect(() => {
    if (open) form.reset(emptyValues(actedState));
    // Reset on opening only; the record refetches while the dialog is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = form.handleSubmit((values) =>
    mutation.mutate(toReinstatedBody(values), {
      onSuccess: () => onOpenChange(false),
      onError: (error) => showRefusalUnder(error, form, "proof"),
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
          <div className="flex flex-col gap-1.5 px-1 text-sm text-label-secondary">
            <p>
              Dispatch stays held until proof is attached — the end date alone never releases the
              driver.
              {afterOn ? ` The disqualification ended ${formatDate(afterOn)}.` : ""}
            </p>
            <p>
              {lifetime
                ? `After a lifetime disqualification only the state's reinstatement letter counts${actedState ? `, from ${actedState}` : ""}.`
                : `The proof must come from the state that took the action${actedState ? ` (${actedState})` : ""}. An MVR must come from the licensing state.`}
            </p>
          </div>
          <EditDateField
            control={form.control}
            name="reinstated_on"
            label="Valid again on"
            required
          />
          <EditFieldRow>
            <EditSelectField
              control={form.control}
              name="proof"
              label="Proof"
              options={proofOptions(lifetime)}
              required
            />
            <EditSelectField
              control={form.control}
              name="proof_state"
              label="Proof is from"
              options={STATE_OPTIONS}
              required
            />
          </EditFieldRow>
          {proof === "mvr" ? <MvrChecksField form={form} /> : null}
          <TicketFileField
            onUploadingChange={setUploading}
            control={form.control}
            name="proof_file_uuid"
            purpose="reinstatement_proof"
            label={PROOF_LABEL[proof] ?? "The proof"}
            driverUuid={target.driverUuid}
            required
          />
        </form>
      </Form>
    </FormModal>
  );
}

/** The four boxes a clean MVR needs — all required. */
function MvrChecksField({
  form,
}: {
  form: ReturnType<typeof useForm<LicenseHoldReinstatedFormValues>>;
}) {
  return (
    <fieldset className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-3 py-2.5">
      <legend className="px-1 text-sm font-medium text-label">
        The MVR shows<span className="text-accent-red"> *</span>
      </legend>
      {REINSTATEMENT_MVR_CHECKS.map((check) => (
        <FormField
          key={check}
          control={form.control}
          name={`mvr_checks.${check}`}
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-label">
                <FormControl>
                  <Checkbox
                    checked={Boolean(field.value)}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                </FormControl>
                {MVR_CHECK_LABEL[check] ?? check}
              </label>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
    </fieldset>
  );
}
