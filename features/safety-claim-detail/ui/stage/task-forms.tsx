"use client";

import { useState } from "react";
import { Controller } from "react-hook-form";

import { claimsSetClaimOutcome } from "@/shared/api/generated/claims/claims";
import type {
  ClaimDetailRead,
  ClaimPaymentCreate,
  ClaimPaymentRead,
  OutcomeIn,
} from "@/shared/api/generated/models";
import { getApiErrorMessage, logger } from "@/shared/lib";
import { DateField, EntitySelect, ScopedLink, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";

import { useClaimMutation, useClaimRefresh } from "../../hooks/use-claim-mutation";
import { useCreateClaimCharge } from "../../hooks/use-create-claim-charge";
import { useSaveClaimPayment } from "../../hooks/use-claim-payment-mutations";
import { useUploadClaimFiles } from "../../hooks/use-upload-claim-files";
import {
  chargeCapRule,
  chargeCapWarning,
  chargeCostLine,
  chargeReasonMissing,
  chargeRetryKindOfError,
  NO_CHARGE_RETRY_ANSWERS,
  nothingToChargeLine,
  unansweredRetry,
  withAsked,
  withRetryAnswers,
  type ChargeRetryAnswers,
} from "../../lib/charge-retry";
import { ACTIVITY_FILTER_PARAM } from "../../lib/claim-activity";
import {
  asksBeforeOurInsurerMoneyIn,
  claimantName,
  OUR_INSURER_MONEY_IN_CONFIRM,
  OUTCOME_OPTIONS,
  PAYMENT_IN_KIND_LABELS,
} from "../../lib/claim-labels";
import { todayIso } from "../../lib/dates";
import { reportWriteError } from "../../lib/write-errors";
import {
  amountToApi,
  chargeSchema,
  chargeHint,
  outcomeSchema,
  parseAmount,
  paymentInSchema,
  paymentOutSchema,
  type ChargeValues,
  type OutcomeValues,
  type PaymentInValues,
  type PaymentOutValues,
} from "../../model/schemas";
import {
  ChoiceSelect,
  Field,
  FileInput,
  FormActions,
  FormErrors,
  inputClass,
  RadioChips,
} from "../primitives";
import { useInlineForm } from "../use-inline-form";

const formClass = "flex flex-col gap-3 border-t border-line p-3.5";
const twoColumns = "grid grid-cols-1 gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]";

const METHOD_OPTIONS = [
  { value: "ach", label: "ACH" },
  { value: "check", label: "Check" },
  { value: "wire", label: "Wire" },
  { value: "card", label: "Card" },
];

const FROM_OPTIONS = Object.entries(PAYMENT_IN_KIND_LABELS).map(([value, label]) => ({
  value,
  label,
}));

/** "Payment recorded" for a new one, "Payment saved" for an edit. */
const paymentToast = (payment: ClaimPaymentRead | null) =>
  payment ? "Payment saved" : "Payment recorded";

/** "Payment made" (direction out). With `payment`, edits it (PATCH). */
export function PaymentOutForm({
  claim,
  payment,
  onDone,
}: {
  claim: ClaimDetailRead;
  payment: ClaimPaymentRead | null;
  onDone: () => void;
}) {
  const { form, errors, setServerError } = useInlineForm<PaymentOutValues>(paymentOutSchema, {
    counterparty: payment?.counterparty ?? claimantName(claim) ?? "",
    amount: payment?.amount ?? claim.amount_claimed ?? "",
    paid_on: payment?.paid_on ?? todayIso(),
    method: (payment?.method as PaymentOutValues["method"]) ?? "",
    reference: payment?.reference ?? "",
    paid_by_our_insurer: payment?.paid_by_our_insurer ?? false,
  });
  const [proof, setProof] = useState<File | null>(null);
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid);
  const write = useSaveClaimPayment(claim.uuid, payment);

  const submit = form.handleSubmit(async (values) => {
    const uuids = await upload([proof]);
    if (uuids === null) return;
    const body: ClaimPaymentCreate = {
      direction: "out",
      counterparty: values.counterparty.trim(),
      counterparty_kind: "claimant",
      amount: amountToApi(values.amount),
      paid_on: values.paid_on,
      method: values.method || null,
      reference: values.reference?.trim() || null,
      paid_by_our_insurer: values.paid_by_our_insurer,
      ...(uuids[0] ? { proof_file_uuid: uuids[0] } : {}),
    };
    write.mutate(body, {
      onSuccess: () => {
        showSuccessToast(paymentToast(payment));
        onDone();
      },
      onError: (error) => reportWriteError(error, "Couldn't save the payment", setServerError),
    });
  });

  return (
    <form aria-label="Payment made" className={formClass} onSubmit={submit} noValidate>
      <div className={twoColumns}>
        <Field label="Paid to" htmlFor="pay-out-to">
          <Input id="pay-out-to" className={inputClass} {...form.register("counterparty")} />
        </Field>
        <Field label="Amount ($)" htmlFor="pay-out-amount">
          <Input
            id="pay-out-amount"
            inputMode="decimal"
            className={inputClass}
            {...form.register("amount")}
          />
        </Field>
        <Field label="Date">
          <Controller
            control={form.control}
            name="paid_on"
            render={({ field }) => (
              <DateField value={field.value} onChange={field.onChange} className={inputClass} />
            )}
          />
        </Field>
        <Field label="Method">
          <Controller
            control={form.control}
            name="method"
            render={({ field }) => (
              <ChoiceSelect
                ariaLabel="Method"
                value={field.value}
                onChange={field.onChange}
                options={METHOD_OPTIONS}
              />
            )}
          />
        </Field>
        <Field label="Reference (optional)" htmlFor="pay-out-ref">
          <Input id="pay-out-ref" className={inputClass} {...form.register("reference")} />
        </Field>
        <FileInput label="Proof of payment (optional)" file={proof} onChange={setProof} />
      </div>
      {payment?.proof_file?.name && !proof ? (
        <p className="text-[13px] text-label-secondary">On file: {payment.proof_file.name}</p>
      ) : null}
      <Controller
        control={form.control}
        name="paid_by_our_insurer"
        render={({ field }) => (
          <label className="flex items-start gap-2.5 text-sm text-label">
            <Checkbox
              className="mt-0.5"
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
            <span>
              Our insurer paid this straight to the other side.
              <span className="block text-[13px] text-label-secondary">
                Not company money, so it isn’t part of the driver’s share.
              </span>
            </span>
          </label>
        )}
      />
      <FormErrors errors={errors} />
      <FormActions
        saveLabel="Save payment"
        onCancel={onDone}
        pending={write.isPending || isUploading}
      />
    </form>
  );
}

/**
 * "Payment received" (direction in): an insurer, another party, a salvage
 * sale. Money in from our insurer on a claim against us with no payment of
 * our own asks first (`asksBeforeOurInsurerMoneyIn`): our insurer normally
 * pays the claimant, so the second Save records it anyway.
 */
export function PaymentInForm({
  claim,
  payment,
  onDone,
}: {
  claim: ClaimDetailRead;
  payment: ClaimPaymentRead | null;
  onDone: () => void;
}) {
  const { form, errors, setServerError } = useInlineForm<PaymentInValues>(paymentInSchema, {
    counterparty_kind: (payment?.counterparty_kind as PaymentInValues["counterparty_kind"]) ?? "",
    counterparty: payment?.counterparty ?? "",
    amount: payment?.amount ?? "",
    paid_on: payment?.paid_on ?? todayIso(),
    reference: payment?.reference ?? "",
  });
  const [proof, setProof] = useState<File | null>(null);
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid);
  const write = useSaveClaimPayment(claim.uuid, payment);
  const kind = form.watch("counterparty_kind");
  const asks = asksBeforeOurInsurerMoneyIn(claim, kind, payment?.counterparty_kind);
  // The kind the confirm line was shown for: a change of kind asks again.
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null);
  const confirming = asks && confirmedFor === kind;

  const submit = form.handleSubmit(async (values) => {
    if (asks && confirmedFor !== values.counterparty_kind) {
      setConfirmedFor(values.counterparty_kind);
      return;
    }
    const uuids = await upload([proof]);
    if (uuids === null) return;
    const body: ClaimPaymentCreate = {
      direction: "in",
      counterparty_kind: values.counterparty_kind || null,
      // Empty → the backend writes the kind's label.
      counterparty: values.counterparty?.trim() || null,
      amount: amountToApi(values.amount),
      paid_on: values.paid_on,
      reference: values.reference?.trim() || null,
      ...(uuids[0] ? { proof_file_uuid: uuids[0] } : {}),
    };
    write.mutate(body, {
      onSuccess: () => {
        showSuccessToast(paymentToast(payment));
        onDone();
      },
      onError: (error) => reportWriteError(error, "Couldn't save the payment", setServerError),
    });
  });

  return (
    <form aria-label="Payment received" className={formClass} onSubmit={submit} noValidate>
      <div className={twoColumns}>
        <Field label="From">
          <Controller
            control={form.control}
            name="counterparty_kind"
            render={({ field }) => (
              <ChoiceSelect
                ariaLabel="From"
                value={field.value}
                onChange={field.onChange}
                options={FROM_OPTIONS}
              />
            )}
          />
        </Field>
        <Field label="Name (optional)" htmlFor="pay-in-name">
          <Input id="pay-in-name" className={inputClass} {...form.register("counterparty")} />
        </Field>
        <Field label="Amount ($)" htmlFor="pay-in-amount">
          <Input
            id="pay-in-amount"
            inputMode="decimal"
            className={inputClass}
            {...form.register("amount")}
          />
        </Field>
        <Field label="Date">
          <Controller
            control={form.control}
            name="paid_on"
            render={({ field }) => (
              <DateField value={field.value} onChange={field.onChange} className={inputClass} />
            )}
          />
        </Field>
        <Field label="Reference (optional)" htmlFor="pay-in-ref">
          <Input id="pay-in-ref" className={inputClass} {...form.register("reference")} />
        </Field>
        <FileInput label="Proof (optional)" file={proof} onChange={setProof} />
      </div>
      {confirming ? (
        <p className="rounded-lg border border-accent-orange/40 bg-accent-orange/10 px-3 py-2 text-[13px] text-accent-orange">
          {OUR_INSURER_MONEY_IN_CONFIRM}
        </p>
      ) : null}
      <FormErrors errors={errors} />
      <FormActions
        saveLabel={confirming ? "Save anyway" : "Save payment"}
        onCancel={onDone}
        pending={write.isPending || isUploading}
      />
    </form>
  );
}

const PLAN_OPTIONS = [
  { value: "one_time", label: "One deduction" },
  { value: "installments", label: "Split over several payrolls" },
] as const;

/** Deduction for a one-time charge, balance for a payroll plan (the API's rule). */
const chargeCategory = (mode: ChargeValues["mode"]) =>
  mode === "installments" ? "balance" : "deduction";

/** What the financial type is for, under its field. */
const FINANCIAL_TYPE_HINT =
  "How the charge is labeled on the driver's settlement. Left empty, the pay settings' damage share type is used.";

/**
 * "Charge the driver": a charge compensation on the claim, collected by
 * payroll; 2 to 12 payrolls when split. The limit line and the amber lines
 * come from the claim's `charge_cap` (FRONTEND-320, handoff 30): "Most you
 * can charge: …"; with nothing to charge (the company isn't out of pocket)
 * it says so, links to the Activity tab's payments and keeps Send off. A
 * charge the backend would refuse (fault not decided, not at fault, above
 * the cap…) needs "Why charge anyway", sent as `override_reason`; Send stays
 * off while `blocked_reason` is set and no reason is typed. Any other refusal
 * it can take an answer for still asks for one (handoff 12 §7). The
 * financial type starts on the company's "Incident damage share" type.
 * `onLeave` closes whatever holds the form when its payments link is
 * followed (the task dialog); `onDone` otherwise.
 */
export function ChargeForm({
  claim,
  onDone,
  onLeave,
}: {
  claim: ClaimDetailRead;
  onDone: () => void;
  onLeave?: () => void;
}) {
  const driver = claim.first_driver ?? null;
  const { form, errors, setServerError } = useInlineForm<ChargeValues>(chargeSchema, {
    amount: "",
    mode: "one_time",
    total_installments: "4",
    financial_type_uuid: "",
  });
  const create = useCreateClaimCharge(claim.uuid);
  const refresh = useClaimRefresh(claim.uuid);
  const values = form.watch();
  const companyUuid = claim.company?.uuid ?? null;
  const category = chargeCategory(values.mode);

  // A refused charge (409) names the fix: an override reason, the lease
  // confirmation, or the minimum-wage reason (handoff 12 §4/§7). Each prompt
  // stays once the backend asked for it, and every retry carries every answer
  // given so far — a second 409 must not drop the first answer.
  const [answers, setAnswers] = useState<ChargeRetryAnswers>(NO_CHARGE_RETRY_ANSWERS);
  const asked = new Map(answers.asked.map((entry) => [entry.kind, entry.message]));
  const cap = claim.charge_cap ?? null;
  const nothing = nothingToChargeLine(cap);
  const rule = chargeCapRule(cap);
  const cost = chargeCostLine(cap);
  const warning = nothing ? null : chargeCapWarning(cap, parseAmount(values.amount));
  const blocked =
    nothing !== null || (Boolean(cap?.blocked_reason) && answers.override_reason.trim() === "");
  const answer = (patch: Partial<Omit<ChargeRetryAnswers, "asked">>) => {
    setAnswers((current) => ({ ...current, ...patch }));
    setServerError(null);
  };

  if (!driver) {
    return (
      <p className={`${formClass} text-sm text-label-secondary`}>
        Link a driver to the claim to charge them.
      </p>
    );
  }

  const submit = form.handleSubmit((v) => {
    if (nothing) return;
    if (warning && !answers.override_reason.trim()) {
      setServerError(chargeReasonMissing(warning));
      return;
    }
    // The amber line counts as asked: its reason goes out as `override_reason`.
    const sent =
      warning && !asked.has("override") ? withAsked(answers, "override", warning) : answers;
    const missing = unansweredRetry(sent);
    if (missing) {
      setServerError(missing);
      return;
    }
    const installments = v.mode === "installments";
    const body = withRetryAnswers(
      {
        driver_uuid: driver.uuid,
        amount: amountToApi(v.amount),
        financial_type_uuid: v.financial_type_uuid || null,
        direction: "charge",
        mode: v.mode,
        total_installments: installments ? Number(v.total_installments) : null,
      },
      sent,
    );

    create.mutate(body, {
      onSuccess: () => {
        showSuccessToast("Sent to payroll");
        // The charge is an approved pay decision on the incident file's
        // driver's share: those refresh with the claim.
        void refresh(null, ["pay_decisions", "incident_files"]).catch(logger.captureException);
        onDone();
      },
      onError: (error) => {
        const kind = chargeRetryKindOfError(error);
        if (kind) {
          // Handled: shown once, in its prompt — no toast, no error line.
          setAnswers((current) => withAsked(current, kind, getApiErrorMessage(error, "")));
          return;
        }
        reportWriteError(error, "Couldn't charge the driver", setServerError);
      },
    });
  });

  const overrideMessage = asked.get("override");
  const leaseMessage = asked.get("lease");
  const minimumWageMessage = asked.get("minimum_wage");

  return (
    <form aria-label="Charge the driver" className={formClass} onSubmit={submit} noValidate>
      <div className={twoColumns}>
        <Field label="Amount to charge ($)" htmlFor="charge-amount">
          <Input
            id="charge-amount"
            inputMode="decimal"
            className={inputClass}
            {...form.register("amount")}
          />
        </Field>
        <Field label="Financial type (optional)">
          <Controller
            control={form.control}
            name="financial_type_uuid"
            render={({ field }) => (
              <EntitySelect
                key={values.mode}
                entityType="financial_type"
                params={{ category, companyUuid }}
                value={field.value || null}
                onChange={(uuid) => field.onChange(uuid ?? "")}
                placeholder="Pay settings default"
                className={inputClass}
              />
            )}
          />
          <span className="text-xs/4 text-label-tertiary">{FINANCIAL_TYPE_HINT}</span>
        </Field>
      </div>
      <Controller
        control={form.control}
        name="mode"
        render={({ field }) => (
          <RadioChips
            label="How to collect"
            options={PLAN_OPTIONS}
            value={field.value}
            onChange={(mode) => {
              field.onChange(mode);
              // Deduction ↔ balance: a kept type would be refused.
              form.setValue("financial_type_uuid", "");
            }}
          />
        )}
      />
      {values.mode === "installments" ? (
        <Field
          label="Number of payrolls (2 to 12)"
          htmlFor="charge-count"
          className="max-w-[220px]"
        >
          <Input
            id="charge-count"
            type="number"
            min={2}
            max={12}
            step={1}
            className={inputClass}
            {...form.register("total_installments")}
          />
        </Field>
      ) : null}
      {nothing ? (
        <div className="flex flex-col items-start gap-1 rounded-lg border border-accent-orange/40 bg-accent-orange/10 px-3 py-2 text-[13px] text-accent-orange">
          {/* A negative cost is its own warning (FRONTEND-320): keep it first. */}
          {cost?.warn ? <p className="font-medium">{cost.text}</p> : null}
          <p>{nothing}</p>
          <ScopedLink
            href={`/safety/claims/${claim.uuid}?tab=activity&${ACTIVITY_FILTER_PARAM}=payments`}
            scroll={false}
            className="font-medium text-primary hover:underline"
            onClick={onLeave ?? onDone}
          >
            See the payments
          </ScopedLink>
        </div>
      ) : null}
      {cost && !nothing ? (
        <p
          className={
            cost.warn ? "text-[13px] text-accent-orange" : "text-[13px] text-label-secondary"
          }
        >
          {cost.text}
        </p>
      ) : null}
      {rule ? <p className="text-[13px] text-label-secondary">{rule}</p> : null}
      <p className="text-[13px] text-label-secondary">{chargeHint(values, driver.full_name)}</p>
      {overrideMessage !== undefined || warning ? (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-secondary p-3">
          {warning ? <p className="text-[13px] text-accent-orange">{warning}</p> : null}
          {overrideMessage !== undefined && overrideMessage !== warning ? (
            <p className="text-[13px] text-accent-orange">{overrideMessage}</p>
          ) : null}
          <Field label="Why charge anyway" htmlFor="charge-override-reason">
            <Textarea
              id="charge-override-reason"
              rows={2}
              className="resize-y bg-surface text-sm"
              value={answers.override_reason}
              onChange={(e) => answer({ override_reason: e.target.value })}
            />
          </Field>
        </div>
      ) : null}
      {leaseMessage !== undefined ? (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-secondary p-3">
          <p className="text-[13px] text-accent-orange">{leaseMessage}</p>
          <label className="flex min-h-11 items-center gap-2.5 text-sm text-label">
            <Checkbox
              checked={answers.lease_lists_charge}
              onCheckedChange={(checked) => answer({ lease_lists_charge: checked === true })}
            />
            The signed lease lists this charge and how it’s computed.
          </label>
        </div>
      ) : null}
      {minimumWageMessage !== undefined ? (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-secondary p-3">
          <p className="text-[13px] text-accent-orange">{minimumWageMessage}</p>
          <Field label="Why approve it anyway? (10+ characters)" htmlFor="charge-min-wage-reason">
            <Textarea
              id="charge-min-wage-reason"
              rows={2}
              className="resize-y bg-surface text-sm"
              value={answers.minimum_wage_reason}
              onChange={(e) => answer({ minimum_wage_reason: e.target.value })}
            />
          </Field>
        </div>
      ) : null}
      <FormErrors errors={errors} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11" disabled={create.isPending || blocked}>
          {answers.asked.length > 0 || warning ? "Send anyway" : "Send to payroll"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onDone}
          disabled={create.isPending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** "Note the settlement outcome" (PUT, replaces it). */
export function OutcomeForm({ claim, onDone }: { claim: ClaimDetailRead; onDone: () => void }) {
  const outcome = claim.outcome ?? null;
  const { form, errors, setServerError } = useInlineForm<OutcomeValues>(outcomeSchema, {
    result: (outcome?.result as OutcomeValues["result"]) ?? "",
    terms: outcome?.terms ?? "",
    release_signed: outcome?.release_signed ?? false,
  });
  const [release, setRelease] = useState<File | null>(null);
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid);
  const write = useClaimMutation(
    claim.uuid,
    (body: OutcomeIn) => claimsSetClaimOutcome(claim.uuid, body),
    {
      toDetail: (detail) => detail,
    },
  );

  const submit = form.handleSubmit(async (values) => {
    const uuids = await upload([release]);
    if (uuids === null) return;
    write.mutate(
      {
        result: values.result || null,
        terms: values.terms?.trim() || null,
        release_signed: values.release_signed,
        release_file_uuid: uuids[0] ?? outcome?.release_file?.uuid ?? null,
      },
      {
        onSuccess: () => {
          showSuccessToast("Outcome saved");
          onDone();
        },
        onError: (error) => reportWriteError(error, "Couldn't save the outcome", setServerError),
      },
    );
  });

  return (
    <form aria-label="Settlement outcome" className={formClass} onSubmit={submit} noValidate>
      <Controller
        control={form.control}
        name="result"
        render={({ field }) => (
          <RadioChips
            label="Outcome"
            options={OUTCOME_OPTIONS}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <Field label="Final terms (optional)" htmlFor="outcome-terms">
        <Textarea
          id="outcome-terms"
          rows={3}
          placeholder="For example: $1,840.00 paid by ACH, claimant releases all claims for the load."
          className="resize-y bg-surface-secondary text-sm"
          {...form.register("terms")}
        />
      </Field>
      <Controller
        control={form.control}
        name="release_signed"
        render={({ field }) => (
          <label className="flex min-h-11 items-center gap-2.5 text-sm text-label">
            <Checkbox
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
            Signed release received
          </label>
        )}
      />
      <FileInput label="Release or agreement (optional)" file={release} onChange={setRelease} />
      {outcome?.release_file?.name && !release ? (
        <p className="text-[13px] text-label-secondary">On file: {outcome.release_file.name}</p>
      ) : null}
      <FormErrors errors={errors} />
      <FormActions
        saveLabel="Save outcome"
        onCancel={onDone}
        pending={write.isPending || isUploading}
      />
    </form>
  );
}
