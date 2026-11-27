"use client";

import { useState } from "react";
import { useController, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { CitationRead } from "@/shared/api/generated/models";
import {
  CITATION_DISQ_KINDS,
  CITATION_DISQ_KIND_NONE,
  CITATION_OFFENSE_KINDS,
  CITATION_PAID_BY,
  CITATION_RESULT_FORM_DEFAULTS,
  CITATION_RESULT_OUTCOMES,
  CITATION_SERIOUS_KINDS,
  citationDisqKindFormSchema,
  citationResultFormSchema,
  citationSeriousnessFormSchema,
  convictionCallFormSchema,
  licenseActionAnswerFormSchema,
  type CitationDisqKindFormValues,
  type CitationResultFormValues,
  type CitationSeriousnessFormValues,
  type ConvictionCallFormValues,
  type LicenseActionAnswerFormValues,
} from "@/shared/schemas";
import {
  EditDateField,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  useConvictionCallMutation,
  useRecordCitationResultMutation,
  useUpdateCitationMutation,
} from "../hooks/use-citation-mutations";
import {
  DISQ_KIND_LABELS,
  OFFENSE_KIND_LABELS,
  OUTCOME_LABELS,
  PAID_BY_LABELS,
  SERIOUS_KIND_LABELS,
  citationTitle,
  optionsOf,
} from "../lib/citation-display";
import {
  convictionCallChoice,
  moneyChars,
  toCitationResult,
  toConvictionCall,
  toDisqKindUpdate,
  toLicenseActionAnswer,
  toSeriousnessUpdate,
} from "../lib/citation-form";
import { TicketFileField } from "./ticket-file-field";

const OUTCOME_OPTIONS = optionsOf(CITATION_RESULT_OUTCOMES, OUTCOME_LABELS);
const DISQ_KIND_OPTIONS = [
  ...optionsOf(CITATION_DISQ_KINDS, DISQ_KIND_LABELS),
  { value: CITATION_DISQ_KIND_NONE, label: "None of these" },
];
const LICENSE_ACTION_ANSWER_OPTIONS = [
  { value: "yes", label: "Yes, the license was suspended, revoked or cancelled" },
  { value: "no", label: "No" },
];
const REDUCED_KIND_OPTIONS = optionsOf(CITATION_OFFENSE_KINDS, OFFENSE_KIND_LABELS);
const PAID_BY_OPTIONS = optionsOf(CITATION_PAID_BY, PAID_BY_LABELS);
const SERIOUS_KIND_OPTIONS = optionsOf(CITATION_SERIOUS_KINDS, SERIOUS_KIND_LABELS);
const SERIOUSNESS_OPTIONS = [
  { value: "serious", label: "Serious violation (383.51)" },
  { value: "not_serious", label: "Not serious" },
];
const CONVICTION_CHOICE_OPTIONS = [
  { value: "counts", label: "Counts as a conviction" },
  { value: "does_not_count", label: "Doesn't count as a conviction" },
  { value: "rooler", label: "Go back to Rooler's call" },
];

/** The modal's one-line explainer under the title. */
function Lead({ children }: { children: string }) {
  return <p className="text-sm/5 text-label-secondary">{children}</p>;
}

type DialogProps = {
  citation: CitationRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/* ------------------------------------------------------- Record the result */

const RESULT_FORM_ID = "ticket-result-form";

/**
 * "Record the result" (`record_result`, `POST …/result`). `reduced` asks what
 * the charge became; a paid fine or court costs ask how much and who paid;
 * the court's papers can be attached (`court_proof`). With an open court
 * track `paid` is the server's 409 — its sentence is toasted.
 */
export function RecordResultDialog({ citation, open, onOpenChange }: DialogProps) {
  const record = useRecordCitationResultMutation(citation.uuid);
  const [uploading, setUploading] = useState(false);
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!record.isPending && !uploading) onOpenChange(next);
      }}
      title="Record the result"
      size="sm"
      footer={
        <FormModalFooter
          formId={RESULT_FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Record the result"
          isPending={record.isPending}
          submitDisabled={uploading}
        />
      }
    >
      {open ? (
        <RecordResultForm
          citation={citation}
          record={record}
          onDone={() => onOpenChange(false)}
          onUploadingChange={setUploading}
        />
      ) : null}
    </FormModal>
  );
}

function RecordResultForm({
  citation,
  record,
  onDone,
  onUploadingChange,
}: {
  citation: CitationRead;
  record: ReturnType<typeof useRecordCitationResultMutation>;
  onDone: () => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const form = useForm<CitationResultFormValues>({
    resolver: zodResolver(citationResultFormSchema),
    defaultValues: CITATION_RESULT_FORM_DEFAULTS,
  });
  const outcome = useWatch({ control: form.control, name: "outcome" });
  const proof = useController({ control: form.control, name: "proof_file_uuid" });
  const pending = record.isPending;

  const onSubmit = form.handleSubmit((values) => {
    record.mutate(toCitationResult(values), { onSuccess: onDone });
  });

  return (
    <Form {...form}>
      <form
        id={RESULT_FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-2"
      >
        <Lead>{`The court's result for ${citationTitle(citation)}. Paying, a plea, a forfeited bail and a dismissal with a fine or costs paid count as a conviction.`}</Lead>
        <div className="grid grid-cols-2 gap-2">
          <EditSelectField
            control={form.control}
            name="outcome"
            label="Result"
            options={OUTCOME_OPTIONS}
            required
            disabled={pending}
          />
          <EditDateField
            control={form.control}
            name="outcome_on"
            label="Date (default today)"
            disabled={pending}
          />
        </div>
        {outcome === "reduced" ? (
          <>
            <EditTextField
              control={form.control}
              name="reduced_to_text"
              label="Reduced to"
              placeholder="For example Defective equipment"
              required
              disabled={pending}
            />
            <EditSelectField
              control={form.control}
              name="reduced_to_kind"
              label="Kind of the reduced charge"
              options={REDUCED_KIND_OPTIONS}
              disabled={pending}
            />
          </>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <EditTextField
            control={form.control}
            name="fine_paid_amount"
            label="Fine paid"
            inputMode="decimal"
            sanitize={moneyChars}
            disabled={pending}
          />
          <EditTextField
            control={form.control}
            name="costs_paid_amount"
            label="Court costs paid"
            inputMode="decimal"
            sanitize={moneyChars}
            disabled={pending}
          />
        </div>
        <EditSelectField
          control={form.control}
          name="paid_by"
          label="Paid by"
          options={PAID_BY_OPTIONS}
          disabled={pending}
        />
        <TicketFileField
          label="Court papers, receipt or proof of dismissal"
          purpose="court_proof"
          driverUuid={citation.driver?.uuid ?? ""}
          value={proof.field.value}
          onChange={proof.field.onChange}
          onUploadingChange={onUploadingChange}
          savedLabel="The court's proof"
          disabled={pending}
        />
      </form>
    </Form>
  );
}

/* ------------------------------------------- Correct the conviction call */

const CONVICTION_FORM_ID = "ticket-conviction-call-form";

/**
 * "Correct the conviction call" (`correct_conviction_call`,
 * `POST …/conviction-call`): override Rooler's 383.5 call with a reason, or
 * go back to it. The same call answers `confirm_on_mvr` — "The MVR shows no
 * conviction: clear it" — on a masked deferral: it opens on "Doesn't count"
 * and asks only why.
 */
export function ConvictionCallDialog({
  citation,
  open,
  onOpenChange,
  mode = "correct",
}: DialogProps & { mode?: "correct" | "confirm_on_mvr" }) {
  const call = useConvictionCallMutation(citation.uuid);
  const confirming = mode === "confirm_on_mvr";
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!call.isPending) onOpenChange(next);
      }}
      title={confirming ? "The MVR shows no conviction" : "Correct the conviction call"}
      size="sm"
      footer={
        <FormModalFooter
          formId={CONVICTION_FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel={confirming ? "Clear it" : undefined}
          isPending={call.isPending}
        />
      }
    >
      {open ? (
        <ConvictionCallForm
          citation={citation}
          call={call}
          confirming={confirming}
          onDone={() => onOpenChange(false)}
        />
      ) : null}
    </FormModal>
  );
}

function ConvictionCallForm({
  citation,
  call,
  confirming,
  onDone,
}: {
  citation: CitationRead;
  call: ReturnType<typeof useConvictionCallMutation>;
  confirming: boolean;
  onDone: () => void;
}) {
  const form = useForm<ConvictionCallFormValues>({
    resolver: zodResolver(convictionCallFormSchema),
    defaultValues: confirming
      ? { choice: "does_not_count", reason: "" }
      : {
          choice: convictionCallChoice(citation),
          reason: citation.conviction_override_reason ?? "",
        },
  });
  const choice = useWatch({ control: form.control, name: "choice" });
  const pending = call.isPending;

  const onSubmit = form.handleSubmit((values) => {
    call.mutate(toConvictionCall(values), { onSuccess: onDone });
  });

  return (
    <Form {...form}>
      <form
        id={CONVICTION_FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-2"
      >
        <Lead>
          {confirming
            ? "Traffic school or a deferral for a CDL or CLP holder counts as a conviction of the original charge. If the driver's MVR shows no conviction for it, clear it here."
            : citation.counts_as_conviction
              ? "This result counts as a conviction now."
              : "This result doesn't count as a conviction now."}
        </Lead>
        {confirming ? null : (
          <EditSelectField
            control={form.control}
            name="choice"
            label="It"
            options={CONVICTION_CHOICE_OPTIONS}
            disabled={pending}
          />
        )}
        {choice === "rooler" ? null : (
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Why"
            placeholder={
              confirming
                ? "For example: the MVR dated Nov 1 shows no conviction"
                : "Why you're correcting Rooler's call"
            }
            disabled={pending}
          />
        )}
      </form>
    </Form>
  );
}

/* ------------------------------------------------ Decide the seriousness */

const SERIOUSNESS_FORM_ID = "ticket-seriousness-form";

/**
 * "Decide: serious violation or not" (`decide_seriousness`): Rooler couldn't
 * place the charge, so the owner does — `PATCH seriousness` (+ its 383.51
 * kind when serious). The server records who decided.
 */
export function DecideSeriousnessDialog({ citation, open, onOpenChange }: DialogProps) {
  const update = useUpdateCitationMutation(citation.uuid, "Seriousness decided");
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!update.isPending) onOpenChange(next);
      }}
      title="Serious violation or not"
      size="sm"
      footer={
        <FormModalFooter
          formId={SERIOUSNESS_FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={update.isPending}
        />
      }
    >
      {open ? (
        <SeriousnessForm citation={citation} update={update} onDone={() => onOpenChange(false)} />
      ) : null}
    </FormModal>
  );
}

function SeriousnessForm({
  citation,
  update,
  onDone,
}: {
  citation: CitationRead;
  update: ReturnType<typeof useUpdateCitationMutation>;
  onDone: () => void;
}) {
  const form = useForm<CitationSeriousnessFormValues>({
    resolver: zodResolver(citationSeriousnessFormSchema),
    defaultValues: { seriousness: "", serious_kind: "" },
  });
  const seriousness = useWatch({ control: form.control, name: "seriousness" });
  const pending = update.isPending;

  const onSubmit = form.handleSubmit((values) => {
    update.mutate(toSeriousnessUpdate(values), { onSuccess: onDone });
  });

  return (
    <Form {...form}>
      <form
        id={SERIOUSNESS_FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-2"
      >
        <Lead>
          {citation.offense_text
            ? `Rooler couldn't tell whether “${citation.offense_text}” is a serious violation. Two serious convictions in 3 years disqualify a CDL driver.`
            : "Rooler couldn't tell whether this charge is a serious violation. Two serious convictions in 3 years disqualify a CDL driver."}
        </Lead>
        <EditSelectField
          control={form.control}
          name="seriousness"
          label="The charge is"
          options={SERIOUSNESS_OPTIONS}
          required
          disabled={pending}
        />
        {seriousness === "serious" ? (
          <EditSelectField
            control={form.control}
            name="serious_kind"
            label="Which serious violation"
            options={SERIOUS_KIND_OPTIONS}
            required
            disabled={pending}
          />
        ) : null}
      </form>
    </Form>
  );
}

/* ----------------------------------------- Answer the license-action question */

const LICENSE_ACTION_FORM_ID = "ticket-license-action-form";

/**
 * "Did it lead to a suspension, revocation or cancellation?"
 * (`answer_license_action`, `PATCH led_to_license_action`): a serious
 * conviction in a personal vehicle counts toward 383.51 only when it did.
 */
export function AnswerLicenseActionDialog({ citation, open, onOpenChange }: DialogProps) {
  const update = useUpdateCitationMutation(citation.uuid, "Answer saved");
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!update.isPending) onOpenChange(next);
      }}
      title="Did it lead to a license action?"
      size="sm"
      footer={
        <FormModalFooter
          formId={LICENSE_ACTION_FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={update.isPending}
        />
      }
    >
      {open ? <LicenseActionForm update={update} onDone={() => onOpenChange(false)} /> : null}
    </FormModal>
  );
}

function LicenseActionForm({
  update,
  onDone,
}: {
  update: ReturnType<typeof useUpdateCitationMutation>;
  onDone: () => void;
}) {
  const form = useForm<LicenseActionAnswerFormValues>({
    resolver: zodResolver(licenseActionAnswerFormSchema),
    defaultValues: { answer: "" },
  });
  const pending = update.isPending;
  const onSubmit = form.handleSubmit((values) => {
    update.mutate(toLicenseActionAnswer(values), { onSuccess: onDone });
  });
  return (
    <Form {...form}>
      <form
        id={LICENSE_ACTION_FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-2"
      >
        <Lead>
          A serious conviction in a personal vehicle counts toward a CDL disqualification only when
          it led to a suspension, revocation or cancellation. Until you answer, it isn’t counted.
        </Lead>
        <EditSelectField
          control={form.control}
          name="answer"
          label="It led to a license action"
          options={LICENSE_ACTION_ANSWER_OPTIONS}
          required
          disabled={pending}
        />
      </form>
    </Form>
  );
}

/* --------------------------------------------- The disqualifying offense */

const DISQ_KIND_FORM_ID = "ticket-disq-kind-form";

/**
 * The 383.51 Table 1 / 3 / 4 offense (`PATCH disq_kind`, under `edit`):
 * Rooler's call from the charge, which the owner can change like the
 * seriousness. The server records who decided.
 */
export function DisqKindDialog({ citation, open, onOpenChange }: DialogProps) {
  const update = useUpdateCitationMutation(citation.uuid, "Offense saved");
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!update.isPending) onOpenChange(next);
      }}
      title="Disqualifying offense"
      size="sm"
      footer={
        <FormModalFooter
          formId={DISQ_KIND_FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={update.isPending}
        />
      }
    >
      {open ? (
        <DisqKindForm citation={citation} update={update} onDone={() => onOpenChange(false)} />
      ) : null}
    </FormModal>
  );
}

function DisqKindForm({
  citation,
  update,
  onDone,
}: {
  citation: CitationRead;
  update: ReturnType<typeof useUpdateCitationMutation>;
  onDone: () => void;
}) {
  const form = useForm<CitationDisqKindFormValues>({
    resolver: zodResolver(citationDisqKindFormSchema),
    defaultValues: { disq_kind: citation.disq_kind ?? CITATION_DISQ_KIND_NONE },
  });
  const pending = update.isPending;
  const onSubmit = form.handleSubmit((values) => {
    update.mutate(toDisqKindUpdate(values), { onSuccess: onDone });
  });
  return (
    <Form {...form}>
      <form
        id={DISQ_KIND_FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-2"
      >
        <Lead>
          Some offenses disqualify a CDL on their own (383.51 Tables 1, 3 and 4), with no count of
          serious violations. Rooler reads it from the charge; change it if the charge says
          otherwise.
        </Lead>
        <EditSelectField
          control={form.control}
          name="disq_kind"
          label="The offense"
          options={DISQ_KIND_OPTIONS}
          required
          disabled={pending}
        />
      </form>
    </Form>
  );
}
