"use client";

import { useState } from "react";
import { Controller } from "react-hook-form";
import { z } from "zod";

import type {
  ClaimDetailRead,
  ClaimTaskRead,
  OshaEntryRead,
  TaskCompleteIn,
} from "@/shared/api/generated/models";
import { DateField, EntitySelect, FormModal, showSuccessToast } from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import { useClaimInjuryQuery } from "../../hooks/use-claim-detail-queries";
import { useUploadClaimFiles } from "../../hooks/use-upload-claim-files";
import {
  useCompleteClaimTask,
  useOshaEntryQuery,
  usePutInjuryFacts,
  usePutOshaEntry,
  useRecordWorkStatus,
  useReportClaimToInsurer,
} from "../../hooks/use-claim-task-mutations";
import { downtimeDays } from "../../lib/claim-tasks";
import { todayIso } from "../../lib/dates";
import { httpStatusOf, reportWriteError } from "../../lib/write-errors";
import {
  acknowledgmentSchema,
  amountToApi,
  downtimeSchema,
  estimateSchema,
  injuryFactsSchema,
  insurerOfferSchema,
  insurerReportSchema,
  oshaEntrySchema,
  repairInvoiceSchema,
  workStatusSchema,
  writtenClaimSchema,
  type AcknowledgmentValues,
  type DowntimeValues,
  type EstimateValues,
  type InjuryFactsValues,
  type InsurerOfferValues,
  type InsurerReportValues,
  type OshaEntryValues,
  type RepairInvoiceValues,
  type WorkStatusValues,
  type WrittenClaimValues,
} from "../../model/schemas";
import {
  Field,
  FileInput,
  FormActions,
  FormErrors,
  inputClass,
  RadioChips,
  TonePill,
} from "../primitives";
import { useInlineForm } from "../use-inline-form";

/*
 * The forms a stage task opens instead of its checkbox (FRONTEND-320 #7, #15,
 * #19, #20, handoffs 28 and 31). Each saves through its own endpoint; the
 * claim then refreshes, and the backend checks the task off from the facts.
 */

const formClass = "flex flex-col gap-3";
const twoColumns = "grid grid-cols-1 gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]";
const noteClass = "text-[13px] text-label-secondary";

interface TaskFormProps {
  claim: ClaimDetailRead;
  task: ClaimTaskRead;
  onDone: () => void;
}

const DateInput = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <DateField value={value} onChange={onChange} className={inputClass} />
);

const optionalAmountToApi = (value: string) => (value.trim() ? amountToApi(value) : null);

/** `POST …/complete` with the task's block; the claim detail it answers lands in the cache. */
const useComplete = (claim: ClaimDetailRead, task: ClaimTaskRead, onDone: () => void) => {
  const complete = useCompleteClaimTask(claim.uuid);
  const send = (body: TaskCompleteIn, setServerError: (message: string | null) => void) =>
    complete.mutate(
      { taskUuid: task.uuid, body },
      {
        onSuccess: () => {
          showSuccessToast("Task done");
          onDone();
        },
        onError: (error) => reportWriteError(error, "Couldn't save the task", setServerError),
      },
    );
  return { send, isPending: complete.isPending };
};

/* ── #15 Estimate and repair ─────────────────────────────────────────────── */

/** "Get the repair estimate": amount, shop, file. */
export function EstimateForm({ claim, task, onDone }: TaskFormProps) {
  const { form, errors, setServerError } = useInlineForm<EstimateValues>(estimateSchema, {
    amount: "",
    shop: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid, { name: "repair_estimates" });
  const { send, isPending } = useComplete(claim, task, onDone);

  const submit = form.handleSubmit(async (values) => {
    const uuids = await upload([file]);
    if (uuids === null) return;
    send(
      {
        estimate: {
          amount: amountToApi(values.amount),
          shop: values.shop.trim(),
          file_uuid: uuids[0] ?? null,
        },
      },
      setServerError,
    );
  });

  return (
    <form aria-label="Repair estimate" className={formClass} onSubmit={submit} noValidate>
      <div className={twoColumns}>
        <Field label="Amount ($)" htmlFor="estimate-amount">
          <Input
            id="estimate-amount"
            inputMode="decimal"
            className={inputClass}
            {...form.register("amount")}
          />
        </Field>
        <Field label="Shop" htmlFor="estimate-shop">
          <Input id="estimate-shop" className={inputClass} {...form.register("shop")} />
        </Field>
      </div>
      <FileInput label="Estimate (optional)" file={file} onChange={setFile} />
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save estimate" onCancel={onDone} pending={isPending || isUploading} />
    </form>
  );
}

/** "Record the repair invoice": shop, amount, labor and parts (optional), date paid, file. */
export function RepairInvoiceForm({ claim, task, onDone }: TaskFormProps) {
  const { form, errors, setServerError } = useInlineForm<RepairInvoiceValues>(repairInvoiceSchema, {
    shop: "",
    amount: "",
    labor_amount: "",
    parts_amount: "",
    paid_on: todayIso(),
  });
  const [file, setFile] = useState<File | null>(null);
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid, { name: "repair_estimates" });
  const { send, isPending } = useComplete(claim, task, onDone);

  const submit = form.handleSubmit(async (values) => {
    const uuids = await upload([file]);
    if (uuids === null) return;
    send(
      {
        repair_invoice: {
          shop: values.shop.trim(),
          amount: amountToApi(values.amount),
          labor_amount: optionalAmountToApi(values.labor_amount),
          parts_amount: optionalAmountToApi(values.parts_amount),
          paid_on: values.paid_on,
          file_uuid: uuids[0] ?? null,
        },
      },
      setServerError,
    );
  });

  return (
    <form aria-label="Repair invoice" className={formClass} onSubmit={submit} noValidate>
      <div className={twoColumns}>
        <Field label="Shop" htmlFor="invoice-shop">
          <Input id="invoice-shop" className={inputClass} {...form.register("shop")} />
        </Field>
        <Field label="Amount ($)" htmlFor="invoice-amount">
          <Input
            id="invoice-amount"
            inputMode="decimal"
            className={inputClass}
            {...form.register("amount")}
          />
        </Field>
        <Field label="Labor ($, optional)" htmlFor="invoice-labor">
          <Input
            id="invoice-labor"
            inputMode="decimal"
            className={inputClass}
            {...form.register("labor_amount")}
          />
        </Field>
        <Field label="Parts ($, optional)" htmlFor="invoice-parts">
          <Input
            id="invoice-parts"
            inputMode="decimal"
            className={inputClass}
            {...form.register("parts_amount")}
          />
        </Field>
        <Field label="Date paid">
          <Controller
            control={form.control}
            name="paid_on"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
        <FileInput label="Invoice (optional)" file={file} onChange={setFile} />
      </div>
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save invoice" onCancel={onDone} pending={isPending || isUploading} />
    </form>
  );
}

/**
 * "Record the insurer's offer and the deductible" (auto liability, Negotiation;
 * handoff 36): the offer, the day, what we pay — the policy deductible unless
 * typed otherwise — a note and the offer letter. Sending it again corrects it.
 */
export function InsurerOfferForm({ claim, task, onDone }: TaskFormProps) {
  const offer = claim.insurer_offer;
  const deductible = claim.insurance?.deductible ?? null;
  const { form, errors, setServerError } = useInlineForm<InsurerOfferValues>(insurerOfferSchema, {
    amount: offer ? String(offer.amount) : "",
    offered_on: offer?.offered_on ?? todayIso(),
    we_pay: offer?.we_pay != null ? String(offer.we_pay) : (deductible ?? ""),
    note: offer?.note ?? "",
  });
  const [file, setFile] = useState<File | null>(null);
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid, { name: "insurance_documents" });
  const { send, isPending } = useComplete(claim, task, onDone);

  const submit = form.handleSubmit(async (values) => {
    const uuids = await upload([file]);
    if (uuids === null) return;
    send(
      {
        insurer_offer: {
          amount: amountToApi(values.amount),
          offered_on: values.offered_on,
          // Left empty, the backend takes the policy deductible.
          we_pay: optionalAmountToApi(values.we_pay),
          note: values.note.trim() || null,
          // Left out, the letter recorded earlier is kept.
          ...(uuids[0] ? { file_uuid: uuids[0] } : {}),
        },
      },
      setServerError,
    );
  });

  return (
    <form aria-label="Insurer's offer" className={formClass} onSubmit={submit} noValidate>
      <div className={twoColumns}>
        <Field label="Offer amount ($)" htmlFor="offer-amount">
          <Input
            id="offer-amount"
            inputMode="decimal"
            className={inputClass}
            {...form.register("amount")}
          />
        </Field>
        <Field label="Offered on">
          <Controller
            control={form.control}
            name="offered_on"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
        <Field
          label={
            deductible ? "What we pay ($, the policy deductible)" : "What we pay ($, optional)"
          }
          htmlFor="offer-we-pay"
        >
          <Input
            id="offer-we-pay"
            inputMode="decimal"
            className={inputClass}
            {...form.register("we_pay")}
          />
        </Field>
        <FileInput label="Offer letter (optional)" file={file} onChange={setFile} />
      </div>
      <Field label="Note (optional)" htmlFor="offer-note">
        <Textarea
          id="offer-note"
          rows={2}
          className="resize-y bg-surface-secondary text-sm"
          {...form.register("note")}
        />
      </Field>
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save offer" onCancel={onDone} pending={isPending || isUploading} />
    </form>
  );
}

const UNIT_KINDS = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
] as const;
type UnitKind = (typeof UNIT_KINDS)[number]["value"];

/**
 * "Count the days the unit couldn't work": truck or trailer, from, to (the
 * day it worked again — Oct 2 → Oct 9 is 7 days), with the day count.
 */
export function DowntimeForm({ claim, task, onDone }: TaskFormProps) {
  const initialKind: UnitKind = claim.truck || !claim.trailer ? "truck" : "trailer";
  const initialUuid = initialKind === "truck" ? claim.truck?.uuid : claim.trailer?.uuid;
  const { form, errors, setServerError } = useInlineForm<DowntimeValues>(downtimeSchema, {
    unit: initialUuid ? `${initialKind}:${initialUuid}` : "",
    from: "",
    to: "",
  });
  const [kind, setKind] = useState<UnitKind>(initialKind);
  const { send, isPending } = useComplete(claim, task, onDone);
  const [from, to] = form.watch(["from", "to"]);
  const days = downtimeDays(from, to);

  const submit = form.handleSubmit((values) => {
    const [unitKind, uuid] = values.unit.split(":");
    send(
      {
        downtime: {
          ...(unitKind === "trailer" ? { trailer_uuid: uuid } : { truck_uuid: uuid }),
          from: values.from,
          to: values.to,
        },
      },
      setServerError,
    );
  });

  return (
    <form
      aria-label="Days the unit couldn't work"
      className={formClass}
      onSubmit={submit}
      noValidate
    >
      <RadioChips
        label="Unit"
        options={UNIT_KINDS}
        value={kind}
        onChange={(next) => {
          setKind(next);
          const linked = next === "truck" ? claim.truck?.uuid : claim.trailer?.uuid;
          form.setValue("unit", linked ? `${next}:${linked}` : "");
        }}
      />
      <Field label={kind === "truck" ? "Truck" : "Trailer"}>
        <Controller
          control={form.control}
          name="unit"
          render={({ field }) => (
            <EntitySelect
              key={kind}
              entityType={kind}
              value={field.value.split(":")[1] || null}
              onChange={(uuid) => field.onChange(uuid ? `${kind}:${uuid}` : "")}
              placeholder="Choose"
              className={inputClass}
            />
          )}
        />
      </Field>
      <div className={twoColumns}>
        <Field label="Out of service from">
          <Controller
            control={form.control}
            name="from"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
        <Field label="Worked again on">
          <Controller
            control={form.control}
            name="to"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
      </div>
      {days !== null ? (
        <p className="text-sm text-label">
          {days} {days === 1 ? "day" : "days"} out of service
        </p>
      ) : null}
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save days" onCancel={onDone} pending={isPending} />
    </form>
  );
}

/* ── #7 Cargo (49 CFR 370.3, 370.5) ──────────────────────────────────────── */

const WRITTEN_CHECKS: { name: keyof WrittenClaimValues; label: string }[] = [
  { name: "identifies_shipment", label: "It names the shipment" },
  { name: "asserts_liability", label: "It says we’re liable" },
  { name: "amount_requested", label: "It asks for an amount" },
];

/** "Check it's a claim under 49 CFR 370.3": the three checks. */
export function WrittenClaimForm({ claim, task, onDone }: TaskFormProps) {
  const checks = (claim.written_claim_checks ?? {}) as Partial<
    Record<keyof WrittenClaimValues, unknown>
  >;
  const { form, errors, setServerError } = useInlineForm<WrittenClaimValues>(writtenClaimSchema, {
    identifies_shipment: checks.identifies_shipment === true,
    asserts_liability: checks.asserts_liability === true,
    amount_requested: checks.amount_requested === true,
  });
  const { send, isPending } = useComplete(claim, task, onDone);
  const submit = form.handleSubmit((values) => send({ written_claim: values }, setServerError));

  return (
    <form aria-label="Written claim checks" className={formClass} onSubmit={submit} noValidate>
      <p className={noteClass}>A written claim under 49 CFR 370.3 does all three.</p>
      {WRITTEN_CHECKS.map((check) => (
        <Controller
          key={check.name}
          control={form.control}
          name={check.name}
          render={({ field }) => (
            <label className="flex min-h-11 items-center gap-2.5 text-sm text-label">
              <Checkbox
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
              {check.label}
            </label>
          )}
        />
      ))}
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save checks" onCancel={onDone} pending={isPending} />
    </form>
  );
}

/** "Send the acknowledgment": the day it went out (today by default). */
export function AcknowledgmentForm({ claim, task, onDone }: TaskFormProps) {
  const { form, errors, setServerError } = useInlineForm<AcknowledgmentValues>(
    acknowledgmentSchema,
    {
      acknowledged_on: claim.acknowledged_at?.slice(0, 10) || todayIso(),
    },
  );
  const { send, isPending } = useComplete(claim, task, onDone);
  const submit = form.handleSubmit((values) =>
    send({ acknowledgment: { acknowledged_on: values.acknowledged_on } }, setServerError),
  );

  return (
    <form aria-label="Acknowledgment" className={formClass} onSubmit={submit} noValidate>
      <Field label="Acknowledged on" className="max-w-[260px]">
        <Controller
          control={form.control}
          name="acknowledged_on"
          render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
        />
      </Field>
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save" onCancel={onDone} pending={isPending} />
    </form>
  );
}

/* ── Reported to the insurer (handoff 31) ────────────────────────────────── */

const ADJUSTER_MODES = [
  { value: "typed", label: "Type it in" },
  { value: "contact", label: "A saved contact" },
] as const;

/**
 * "Report it to the cargo insurer" / "… our insurer" / "… the workers' comp
 * insurer": when it was reported, the insurer's claim number and the
 * adjuster. Every field is optional.
 */
export function InsurerReportForm({ claim, onDone }: Omit<TaskFormProps, "task">) {
  const { form, errors, setServerError } = useInlineForm<InsurerReportValues>(insurerReportSchema, {
    reported_on: todayIso(),
    insurer_claim_number: claim.insurance?.insurer_claim_number ?? "",
    adjuster_mode: "typed",
    contact_uuid: "",
    name: "",
    organization: "",
    phone_or_email: "",
  });
  const report = useReportClaimToInsurer(claim.uuid);
  const mode = form.watch("adjuster_mode");

  const submit = form.handleSubmit((v) => {
    const typed = {
      name: v.name.trim() || null,
      organization: v.organization.trim() || null,
      phone_or_email: v.phone_or_email.trim() || null,
    };
    let adjuster = null;
    if (v.adjuster_mode === "contact" && v.contact_uuid)
      adjuster = { contact_uuid: v.contact_uuid };
    else if (v.adjuster_mode === "typed" && (typed.name || typed.organization)) adjuster = typed;
    report.mutate(
      {
        // Today → the backend's "now"; an earlier day at noon UTC, like the acknowledgment.
        reported_at:
          v.reported_on && v.reported_on !== todayIso() ? `${v.reported_on}T12:00:00Z` : null,
        insurer_claim_number: v.insurer_claim_number.trim() || null,
        adjuster,
      },
      {
        onSuccess: () => {
          showSuccessToast("Reported to the insurer");
          onDone();
        },
        onError: (error) => reportWriteError(error, "Couldn't save the report", setServerError),
      },
    );
  });

  return (
    <form aria-label="Reported to the insurer" className={formClass} onSubmit={submit} noValidate>
      <div className={twoColumns}>
        <Field label="Reported on">
          <Controller
            control={form.control}
            name="reported_on"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
        <Field label="Insurer’s claim number (optional)" htmlFor="report-number">
          <Input
            id="report-number"
            className={inputClass}
            {...form.register("insurer_claim_number")}
          />
        </Field>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[13px]/5 text-label-secondary">Adjuster (optional)</span>
        <Controller
          control={form.control}
          name="adjuster_mode"
          render={({ field }) => (
            <RadioChips
              label="Adjuster"
              options={ADJUSTER_MODES}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </div>
      {mode === "contact" ? (
        <Field label="Contact">
          <Controller
            control={form.control}
            name="contact_uuid"
            render={({ field }) => (
              <EntitySelect
                entityType="contact_person"
                value={field.value || null}
                onChange={(uuid) => field.onChange(uuid ?? "")}
                placeholder="Choose"
                className={inputClass}
              />
            )}
          />
        </Field>
      ) : (
        <div className={twoColumns}>
          <Field label="Name" htmlFor="report-adjuster-name">
            <Input id="report-adjuster-name" className={inputClass} {...form.register("name")} />
          </Field>
          <Field label="Organization" htmlFor="report-adjuster-org">
            <Input
              id="report-adjuster-org"
              className={inputClass}
              {...form.register("organization")}
            />
          </Field>
          <Field label="Phone or email" htmlFor="report-adjuster-contact">
            <Input
              id="report-adjuster-contact"
              className={inputClass}
              {...form.register("phone_or_email")}
            />
          </Field>
        </div>
      )}
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save" onCancel={onDone} pending={report.isPending} />
    </form>
  );
}

/* ── #19 OSHA 300 log ────────────────────────────────────────────────────── */

const OSHA_CLASSIFICATIONS = [
  { value: "days_away", label: "Days away from work" },
  { value: "job_transfer_restriction", label: "Job transfer or restriction" },
  { value: "other_recordable", label: "Other recordable" },
] as const;

export const OSHA_LOG_NOTE =
  "An injury that needs more than first aid, or causes days away or restricted work, goes on the log within 7 calendar days (29 CFR 1904.7, 1904.29). The log is kept for 5 years (1904.33).";

/** "Enter it on the OSHA 300 log" → `PUT …/osha-entry`, prefilled from Rooler's suggestion. */
export function OshaEntryForm({ claim, onDone }: Omit<TaskFormProps, "task">) {
  // An injury claim opened before the injury details existed has no details row, and
  // `GET …/osha-entry` answers 422 "Open the injury details first." until `GET …/injury` makes it.
  const injury = useClaimInjuryQuery(claim.uuid, true);
  const entry = useOshaEntryQuery(claim.uuid, injury.isSuccess);
  if (injury.isError && httpStatusOf(injury.error) === 403) {
    return (
      <p className={noteClass}>
        Only the claim owner and people with medical access see the OSHA entry.
      </p>
    );
  }
  if (injury.isPending || (injury.isSuccess && entry.isPending)) {
    return (
      <div className="flex justify-center py-6">
        <Spinner className="size-5 text-label-tertiary" />
      </div>
    );
  }
  if (!entry.data) {
    return (
      <p className={noteClass}>
        {httpStatusOf(entry.error) === 403
          ? "Only the claim owner and people with medical access see the OSHA entry."
          : "Couldn't load the OSHA entry."}
      </p>
    );
  }
  return <OshaEntryFields claimUuid={claim.uuid} entry={entry.data} onDone={onDone} />;
}

function OshaEntryFields({
  claimUuid,
  entry,
  onDone,
}: {
  claimUuid: string;
  entry: OshaEntryRead;
  onDone: () => void;
}) {
  const { form, errors, setServerError } = useInlineForm<OshaEntryValues>(oshaEntrySchema, {
    terminal_uuid: entry.terminal?.uuid ?? "",
    case_number: entry.case_number ?? entry.suggested_case_number ?? "",
    classification: (entry.classification as OshaEntryValues["classification"]) ?? "",
    days_away: entry.days_away ? String(entry.days_away) : "",
    days_restricted: entry.days_restricted ? String(entry.days_restricted) : "",
    privacy_case: entry.privacy_case ?? false,
  });
  const save = usePutOshaEntry(claimUuid);
  const classification = form.watch("classification");

  const submit = form.handleSubmit((v) => {
    save.mutate(
      {
        terminal_uuid: v.terminal_uuid || null,
        case_number: v.case_number.trim(),
        classification: v.classification || null,
        days_away: v.classification === "days_away" ? Number(v.days_away) : null,
        days_restricted:
          v.classification === "job_transfer_restriction" ? Number(v.days_restricted) : null,
        privacy_case: v.privacy_case,
      },
      {
        onSuccess: () => {
          showSuccessToast("Entered on the OSHA 300 log");
          onDone();
        },
        onError: (error) => reportWriteError(error, "Couldn't save the log entry", setServerError),
      },
    );
  });

  return (
    <form aria-label="OSHA 300 log entry" className={formClass} onSubmit={submit} noValidate>
      <p className={noteClass}>{OSHA_LOG_NOTE}</p>
      <div className={twoColumns}>
        <Field label="Terminal">
          <Controller
            control={form.control}
            name="terminal_uuid"
            render={({ field }) => (
              <EntitySelect
                entityType="site"
                params={{ role: "osha_establishment" }}
                value={field.value || null}
                onChange={(uuid) => field.onChange(uuid ?? "")}
                selectedLabel={
                  field.value === entry.terminal?.uuid ? entry.terminal?.name : undefined
                }
                placeholder="Choose"
                className={inputClass}
              />
            )}
          />
        </Field>
        <Field label="Case number" htmlFor="osha-case">
          <Input id="osha-case" className={inputClass} {...form.register("case_number")} />
        </Field>
      </div>
      <Controller
        control={form.control}
        name="classification"
        render={({ field }) => (
          <RadioChips
            label="Classification"
            options={OSHA_CLASSIFICATIONS}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      {classification === "days_away" ? (
        <Field
          label="Days away from work (1 to 180)"
          htmlFor="osha-days-away"
          className="max-w-[260px]"
        >
          <Input
            id="osha-days-away"
            type="number"
            min={1}
            max={180}
            step={1}
            className={inputClass}
            {...form.register("days_away")}
          />
        </Field>
      ) : null}
      {classification === "job_transfer_restriction" ? (
        <Field
          label="Days of job transfer or restriction (1 to 180)"
          htmlFor="osha-days-restricted"
          className="max-w-[320px]"
        >
          <Input
            id="osha-days-restricted"
            type="number"
            min={1}
            max={180}
            step={1}
            className={inputClass}
            {...form.register("days_restricted")}
          />
        </Field>
      ) : null}
      <Controller
        control={form.control}
        name="privacy_case"
        render={({ field }) => (
          <label className="flex min-h-11 items-center gap-2.5 text-sm text-label">
            <Checkbox
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
            Privacy case
          </label>
        )}
      />
      <FormErrors errors={errors} />
      <FormActions saveLabel="Enter on the log" onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

/* ── #20 Work status ─────────────────────────────────────────────────────── */

const WORK_STATUSES = [
  { value: "off_work", label: "Off work" },
  { value: "light_duty", label: "Light duty" },
  { value: "full_duty", label: "Full duty" },
] as const;

/** The restricted-data chip on the medical forms. */
export const OwnerAndHrOnly = () => (
  <TonePill tone="neutral" className="h-5 shrink-0 px-2">
    Owner and HR only
  </TonePill>
);

/** "Record the doctor's work status" → `POST …/work-status`. */
export function WorkStatusForm({ claim, onDone }: Omit<TaskFormProps, "task">) {
  const { form, errors, setServerError } = useInlineForm<WorkStatusValues>(workStatusSchema, {
    status: "",
    starts_on: todayIso(),
    ends_on: "",
    limits: "",
  });
  const [note, setNote] = useState<File | null>(null);
  // The doctor's note is medical: into the restricted Medical Records folder.
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid, {
    name: "medical_records",
    fallback: false,
  });
  const save = useRecordWorkStatus(claim.uuid);
  const status = form.watch("status");

  const submit = form.handleSubmit(async (v) => {
    const uuids = await upload([note]);
    if (uuids === null) return;
    save.mutate(
      {
        status: v.status || null,
        starts_on: v.starts_on,
        ends_on: v.status === "light_duty" ? v.ends_on : null,
        limits: v.limits.trim() || null,
        file_uuid: uuids[0] ?? null,
      },
      {
        onSuccess: () => {
          showSuccessToast("Work status recorded");
          onDone();
        },
        onError: (error) =>
          reportWriteError(error, "Couldn't save the work status", setServerError),
      },
    );
  });

  return (
    <form aria-label="Work status" className={formClass} onSubmit={submit} noValidate>
      <div className="flex items-center gap-2">
        <OwnerAndHrOnly />
      </div>
      <Controller
        control={form.control}
        name="status"
        render={({ field }) => (
          <RadioChips
            label="Work status"
            options={WORK_STATUSES}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <div className={twoColumns}>
        <Field label="Starts">
          <Controller
            control={form.control}
            name="starts_on"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
        {status === "light_duty" ? (
          <Field label="Ends">
            <Controller
              control={form.control}
              name="ends_on"
              render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
            />
          </Field>
        ) : null}
      </div>
      <Field label="Limits (optional)" htmlFor="work-status-limits">
        <Textarea
          id="work-status-limits"
          rows={2}
          className="resize-y bg-surface-secondary text-sm"
          {...form.register("limits")}
        />
      </Field>
      <FileInput label="Doctor’s note (optional)" file={note} onChange={setNote} />
      <FormErrors errors={errors} />
      <FormActions
        saveLabel="Save work status"
        onCancel={onDone}
        pending={save.isPending || isUploading}
      />
    </form>
  );
}

/* ── What happened and where the driver was treated ──────────────────────── */

/** "Record what happened and where the driver was treated" → `PUT …/injury` (only these three fields). */
export function InjuryFactsForm({ claim, onDone }: Omit<TaskFormProps, "task">) {
  const injury = useClaimInjuryQuery(claim.uuid, true);
  if (injury.isPending) {
    return (
      <div className="flex justify-center py-6">
        <Spinner className="size-5 text-label-tertiary" />
      </div>
    );
  }
  if (injury.isError && httpStatusOf(injury.error) === 403) {
    return (
      <p className={noteClass}>
        Only the claim owner and people with medical access see the injury.
      </p>
    );
  }
  return (
    <InjuryFactsFields
      claimUuid={claim.uuid}
      initial={{
        injury_description: injury.data?.injury_description ?? "",
        first_care: injury.data?.first_care ?? "",
        clinic_name: injury.data?.clinic_name ?? "",
      }}
      onDone={onDone}
    />
  );
}

function InjuryFactsFields({
  claimUuid,
  initial,
  onDone,
}: {
  claimUuid: string;
  initial: InjuryFactsValues;
  onDone: () => void;
}) {
  const { form, errors, setServerError } = useInlineForm<InjuryFactsValues>(
    injuryFactsSchema,
    initial,
  );
  const save = usePutInjuryFacts(claimUuid);
  const submit = form.handleSubmit((v) =>
    save.mutate(
      {
        injury_description: v.injury_description.trim(),
        first_care: v.first_care.trim() || null,
        clinic_name: v.clinic_name.trim() || null,
      },
      {
        onSuccess: () => {
          showSuccessToast("Injury saved");
          onDone();
        },
        onError: (error) => reportWriteError(error, "Couldn't save the injury", setServerError),
      },
    ),
  );

  return (
    <form aria-label="What happened" className={formClass} onSubmit={submit} noValidate>
      <div className="flex items-center gap-2">
        <OwnerAndHrOnly />
      </div>
      <Field label="What happened" htmlFor="injury-what">
        <Textarea
          id="injury-what"
          rows={2}
          placeholder="For example: cut, left hand, while strapping the load."
          className="resize-y bg-surface-secondary text-sm"
          {...form.register("injury_description")}
        />
      </Field>
      <div className={twoColumns}>
        <Field label="First care" htmlFor="injury-first-care">
          <Input id="injury-first-care" className={inputClass} {...form.register("first_care")} />
        </Field>
        <Field label="Clinic or hospital" htmlFor="injury-clinic">
          <Input id="injury-clinic" className={inputClass} {...form.register("clinic_name")} />
        </Field>
      </div>
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save" onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

/* ── Days away ───────────────────────────────────────────────────────────── */

/**
 * Days away from work: one number on the injury details (`days_away`, capped
 * at 180, 29 CFR 1904.7(b)(3)(vii)) and whether the doctor restricted the
 * driver's work. The same column the OSHA 300 log entry writes; days away or
 * restricted work make the case recordable.
 */
const daysAwaySchema = z.object({
  days_away: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d+$/.test(v), "Enter whole days.")
    .refine((v) => v === "" || Number(v) <= 180, "Days away stop counting at 180."),
  restricted: z.boolean(),
});
type DaysAwayValues = z.infer<typeof daysAwaySchema>;

/** "Record days away" → `PUT …/injury` with only `days_away` and `restricted`. */
export function DaysAwayForm({ claim, onDone }: Omit<TaskFormProps, "task">) {
  const injury = useClaimInjuryQuery(claim.uuid, true);
  if (injury.isPending) {
    return (
      <div className="flex justify-center py-6">
        <Spinner className="size-5 text-label-tertiary" />
      </div>
    );
  }
  if (injury.isError && httpStatusOf(injury.error) === 403) {
    return (
      <p className={noteClass}>
        Only the claim owner and people with medical access see the injury.
      </p>
    );
  }
  return (
    <DaysAwayFields
      claimUuid={claim.uuid}
      initial={{
        days_away: injury.data?.days_away != null ? String(injury.data.days_away) : "",
        restricted: injury.data?.restricted ?? false,
      }}
      onDone={onDone}
    />
  );
}

function DaysAwayFields({
  claimUuid,
  initial,
  onDone,
}: {
  claimUuid: string;
  initial: DaysAwayValues;
  onDone: () => void;
}) {
  const { form, errors, setServerError } = useInlineForm<DaysAwayValues>(daysAwaySchema, initial);
  const save = usePutInjuryFacts(claimUuid);
  const submit = form.handleSubmit((v) =>
    save.mutate(
      { days_away: v.days_away.trim() ? Number(v.days_away) : null, restricted: v.restricted },
      {
        onSuccess: () => {
          showSuccessToast("Days away saved");
          onDone();
        },
        onError: (error) => reportWriteError(error, "Couldn't save the days away", setServerError),
      },
    ),
  );

  return (
    <form aria-label="Days away" className={formClass} onSubmit={submit} noValidate>
      <div className="flex items-center gap-2">
        <OwnerAndHrOnly />
      </div>
      <Field label="Days away from work (0 to 180)" htmlFor="days-away" className="max-w-[260px]">
        <Input
          id="days-away"
          type="number"
          min={0}
          max={180}
          step={1}
          className={inputClass}
          {...form.register("days_away")}
        />
      </Field>
      <Controller
        control={form.control}
        name="restricted"
        render={({ field }) => (
          <label className="flex min-h-11 items-center gap-2.5 text-sm text-label">
            <Checkbox
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
            Restricted work or job transfer
          </label>
        )}
      />
      <FormErrors errors={errors} />
      <FormActions saveLabel="Save days" onCancel={onDone} pending={save.isPending} />
    </form>
  );
}

/* ── The injury forms outside a task ─────────────────────────────────────── */

/** The injury forms the Main tab and the Medical card open without a task (older claims' tasks carry no form). */
export type ClaimInjuryFormKind = "injury" | "work_status" | "osha_log" | "days_away";

const INJURY_FORM_TITLES: Record<ClaimInjuryFormKind, string> = {
  injury: "Record what happened and where the driver was treated",
  work_status: "Record the doctor’s work status",
  osha_log: "Enter it on the OSHA 300 log",
  days_away: "Record days away",
};

/**
 * One of the driver injury forms in a dialog (FRONTEND-320 #19, #20): the
 * same forms the stage tasks open, reachable on a claim whose tasks predate
 * the template keys. The host remounts it (a new `key`) per open.
 */
export function ClaimInjuryFormDialog({
  claim,
  form,
  open,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  form: ClaimInjuryFormKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const close = () => onOpenChange(false);
  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={INJURY_FORM_TITLES[form]}
      size="md"
      keepOnOutsidePress
    >
      {form === "injury" ? (
        <InjuryFactsForm claim={claim} onDone={close} />
      ) : form === "work_status" ? (
        <WorkStatusForm claim={claim} onDone={close} />
      ) : form === "osha_log" ? (
        <OshaEntryForm claim={claim} onDone={close} />
      ) : (
        <DaysAwayForm claim={claim} onDone={close} />
      )}
    </FormModal>
  );
}
