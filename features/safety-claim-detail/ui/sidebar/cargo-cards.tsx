"use client";

import { useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { claimsMarkClaimLetterSent } from "@/shared/api/generated/claims/claims";
import type {
  ClaimDetailRead,
  ClaimPartyRead,
  ClaimUpdate,
  LetterRead,
  WrittenClaimChecks,
} from "@/shared/api/generated/models";
import { downloadStoredFile, logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SafetyToneChip, SafetyToneDot, safetyPanelButtonClass } from "@/entities/safety";
import type { SafetyTone } from "@/entities/safety/model/tone";
import { cn } from "@/shared/lib/cn";
import {
  DateField,
  DetailSideCard,
  EditDateField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";

import { useClaimMutation, usePatchClaim } from "../../hooks/use-claim-mutation";
import {
  CARGO_CHIP,
  DECISION_LABELS,
  LETTER_KIND_LABELS,
  ruleLevelTone,
  WRITTEN_CLAIM_CHECKS,
  partyRoleLabel,
} from "../../lib/claim-labels";
import { dayToTimestamp, formatLongDate, timestampToDay, todayIso } from "../../lib/dates";
import { reportWriteError } from "../../lib/write-errors";
import { amountToApi, decisionSchema, type DecisionValues } from "../../model/schemas";
import {
  ChoiceSelect,
  ClaimCard,
  Field,
  FormErrors,
  inputClass,
  RadioChips,
  SectionLabel,
} from "../primitives";
import { useInlineForm } from "../use-inline-form";

/** The chip's tone from the clock's state; the words are the backend's `chip_text`. */
const CARGO_CHIP_TONE: Record<string, SafetyTone> = {
  on_time: "success",
  due_soon: "warning",
  late: "danger",
};

/**
 * "Cargo claim rules" (Claims canvas `Main.dc.html`, FRONTEND-320 #7), the
 * right rail on cargo claims only: the chip — "On time", "Due in N days",
 * "Due today" or "Late" (`cargo_rules.chip_text`) — then the backend's rows
 * as sent: the 370.3 check, acknowledged by (370.5), decided by (370.9), the
 * value declared on the bill of lading (14706(c)) and salvage (370.11), each
 * with its dot. "Record a decision" / "Edit the claim facts" for
 * `claim:update`. Renders nothing without `cargo_rules`.
 */
export function CargoRulesCard({ claim }: { claim: ClaimDetailRead }) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const [datesOpen, setDatesOpen] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const rules = claim.cargo_rules;
  if (!rules) return null;
  const chipLabel = rules.chip_text?.trim() || (rules.chip ? CARGO_CHIP[rules.chip]?.label : null);
  const chipTone = rules.chip ? (CARGO_CHIP_TONE[rules.chip] ?? "muted") : "muted";

  return (
    <DetailSideCard
      title="Cargo claim rules"
      action={chipLabel ? <SafetyToneChip label={chipLabel} tone={chipTone} /> : null}
      contentClassName="gap-0"
    >
      <ul className="flex flex-col">
        {(rules.rows ?? []).map((row, index) => (
          <li
            key={row.title}
            className={cn("flex gap-2.5 py-2", index > 0 && "border-t border-line")}
          >
            <span className="flex h-5 items-center">
              <SafetyToneDot tone={ruleLevelTone(row.level)} />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="text-sm/5 font-medium text-label">{row.title}</span>
              <span className="text-xs/4 font-medium text-label-secondary">{row.text}</span>
            </div>
          </li>
        ))}
      </ul>
      {canUpdate ? (
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <Button
            type="button"
            variant="outline"
            className={safetyPanelButtonClass}
            onClick={() => setDecisionOpen(true)}
          >
            {claim.decision_kind ? "Change the decision" : "Record a decision"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className={safetyPanelButtonClass}
            onClick={() => setDatesOpen(true)}
          >
            Edit the claim facts
          </Button>
        </div>
      ) : null}
      <CargoFactsDialog claim={claim} open={datesOpen} onOpenChange={setDatesOpen} />
      <DecisionDialog claim={claim} open={decisionOpen} onOpenChange={setDecisionOpen} />
    </DetailSideCard>
  );
}

const readChecks = (raw: unknown): WrittenClaimChecks => {
  const value = (raw ?? {}) as Record<string, unknown>;
  return {
    identifies_shipment: value.identifies_shipment === true,
    asserts_liability: value.asserts_liability === true,
    amount_requested: value.amount_requested === true,
  };
};

const cargoFactsSchema = z.object({
  receivedOn: z.string(),
  acknowledgedOn: z.string(),
  checks: z.object({
    identifies_shipment: z.boolean().optional(),
    asserts_liability: z.boolean().optional(),
    amount_requested: z.boolean().optional(),
  }),
  declared: z.string().refine((value) => !value.trim() || Number(amountToApi(value)) >= 0, {
    message: "Enter the declared value in dollars.",
  }),
});
type CargoFactsValues = z.infer<typeof cargoFactsSchema>;

/** Received, the written-claim checks, acknowledged, declared value. */
function CargoFactsDialog({
  claim,
  open,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  const patch = usePatchClaim(claim.uuid);

  const form = useForm<CargoFactsValues>({
    resolver: zodResolver(cargoFactsSchema),
    defaultValues: { receivedOn: "", acknowledgedOn: "", checks: {}, declared: "" },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      receivedOn: timestampToDay(claim.received_at),
      acknowledgedOn: timestampToDay(claim.acknowledged_at),
      checks: readChecks(claim.written_claim_checks),
      declared: claim.bol_declared_value ?? "",
    });
    setError(null);
  }, [open, claim, form]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => {
      const body: ClaimUpdate = {};
      if (values.receivedOn !== timestampToDay(claim.received_at))
        body.received_at = values.receivedOn ? dayToTimestamp(values.receivedOn) : null;
      if (values.acknowledgedOn !== timestampToDay(claim.acknowledged_at))
        body.acknowledged_at = values.acknowledgedOn ? dayToTimestamp(values.acknowledgedOn) : null;
      const before = readChecks(claim.written_claim_checks);
      if (WRITTEN_CLAIM_CHECKS.some(({ key }) => before[key] !== values.checks[key]))
        body.written_claim_checks = values.checks;
      if (values.declared.trim() !== (claim.bol_declared_value ?? ""))
        body.bol_declared_value = values.declared.trim() ? amountToApi(values.declared) : null;
      if (Object.keys(body).length === 0) {
        onOpenChange(false);
        return;
      }
      patch.mutate(body, {
        onSuccess: () => {
          showSuccessToast("Claim facts saved");
          onOpenChange(false);
        },
        onError: (e) => reportWriteError(e, "Couldn't save the claim facts", setError),
      });
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!patch.isPending) onOpenChange(next);
      }}
      title="Cargo claim facts"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={patch.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <EditDateField
            control={form.control}
            name="receivedOn"
            label="Written claim received on"
            max={todayIso()}
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-[13px] text-label-secondary">The written claim</legend>
            {WRITTEN_CLAIM_CHECKS.map(({ key, label }) => (
              <Controller
                key={key}
                control={form.control}
                name={`checks.${key}` as const}
                render={({ field }) => (
                  <label className="flex items-center gap-2.5 text-sm text-label">
                    <Checkbox
                      checked={field.value === true}
                      onCheckedChange={(v) => field.onChange(v === true)}
                    />
                    {label}
                  </label>
                )}
              />
            ))}
          </fieldset>
          <EditDateField
            control={form.control}
            name="acknowledgedOn"
            label="Acknowledged on"
            max={todayIso()}
          />
          <EditTextField
            control={form.control}
            name="declared"
            label="Value declared on the bill of lading ($, optional)"
            inputMode="decimal"
          />
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}

const DECISION_OPTIONS = [
  { value: "pay", label: DECISION_LABELS.pay! },
  { value: "decline", label: DECISION_LABELS.decline! },
  { value: "offer", label: DECISION_LABELS.offer! },
] as const;

/** Pay / decline / firm offer (370.9). Decline and offer draft a letter. */
function DecisionDialog({
  claim,
  open,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { form, errors, setServerError } = useInlineForm<DecisionValues>(decisionSchema, {
    kind: "",
    at: todayIso(),
    reason: "",
    amount: "",
  });
  const patch = usePatchClaim(claim.uuid);
  const kind = form.watch("kind");

  useEffect(() => {
    if (!open) return;
    form.reset({
      kind: (claim.decision_kind as DecisionValues["kind"]) ?? "",
      at: timestampToDay(claim.decided_at) || todayIso(),
      reason: "",
      amount: "",
    });
  }, [open, claim.decision_kind, claim.decided_at, form]);

  const send = (decision: ClaimUpdate["decision"], toast: string) =>
    patch.mutate(
      { decision },
      {
        onSuccess: () => {
          showSuccessToast(toast);
          onOpenChange(false);
        },
        onError: (e) => reportWriteError(e, "Couldn't save the decision", setServerError),
      },
    );

  const submit = form.handleSubmit((v) => {
    if (!v.kind) return;
    send(
      {
        kind: v.kind,
        at: dayToTimestamp(v.at),
        reason: v.reason.trim() || null,
        amount: v.kind === "offer" ? amountToApi(v.amount) : null,
      },
      "Decision recorded",
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Decision on the claim"
      keepOnOutsidePress
      footer={
        <>
          {claim.decision_kind ? (
            <Button
              variant="outline"
              className="mr-auto"
              disabled={patch.isPending}
              onClick={() => send(null, "Decision cleared")}
            >
              Clear the decision
            </Button>
          ) : null}
          <FormModalFooter
            formId="claim-decision"
            onCancel={() => onOpenChange(false)}
            submitLabel="Save decision"
            isPending={patch.isPending}
          />
        </>
      }
    >
      <form id="claim-decision" className="flex flex-col gap-3" onSubmit={submit} noValidate>
        <Controller
          control={form.control}
          name="kind"
          render={({ field }) => (
            <RadioChips
              label="Decision"
              options={DECISION_OPTIONS}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <Field label="Decided on">
          <Controller
            control={form.control}
            name="at"
            render={({ field }) => (
              <DateField
                value={field.value}
                onChange={field.onChange}
                max={todayIso()}
                className={inputClass}
              />
            )}
          />
        </Field>
        {kind === "offer" ? (
          <Field label="Amount offered ($)" htmlFor="decision-amount">
            <Input
              id="decision-amount"
              inputMode="decimal"
              className={inputClass}
              {...form.register("amount")}
            />
          </Field>
        ) : null}
        {kind === "decline" || kind === "offer" ? (
          <Field
            label={
              kind === "decline" ? "Why (printed on the letter)" : "Terms (printed on the letter)"
            }
            htmlFor="decision-reason"
          >
            <Textarea
              id="decision-reason"
              rows={3}
              className="bg-surface-secondary"
              {...form.register("reason")}
            />
          </Field>
        ) : null}
        {kind === "decline" || kind === "offer" ? (
          <p className="text-[13px] text-label-secondary">
            Rooler drafts the letter; mark it sent once it’s out.
          </p>
        ) : null}
        <FormErrors errors={errors} />
      </form>
    </FormModal>
  );
}

/**
 * Letters Rooler drafted (acknowledgment, status, demand, decline, offer) and
 * "Mark sent" — with who it went to (BAC-474): one of the claim's parties, or
 * the one the letter kind goes to when left to Rooler.
 */
export function LettersCard({ claim }: { claim: ClaimDetailRead }) {
  const letters = claim.letters ?? [];
  if (letters.length === 0) return null;
  return (
    <ClaimCard className="flex flex-col px-5 pt-[18px] pb-2.5">
      <SectionLabel className="mb-1">Letters</SectionLabel>
      <ul>
        {letters.map((letter) => (
          <LetterRow
            key={letter.uuid}
            claimUuid={claim.uuid}
            letter={letter}
            parties={claim.parties ?? []}
          />
        ))}
      </ul>
    </ClaimCard>
  );
}

/**
 * Left to Rooler: the one party the letter kind goes to; a sent letter keeps
 * what it has. A real token — Radix refuses an empty item value, and the
 * select would show its placeholder for "".
 */
const USUAL_RECIPIENT = "__usual__";

function LetterRow({
  claimUuid,
  letter,
  parties,
}: {
  claimUuid: string;
  letter: LetterRead;
  parties: readonly ClaimPartyRead[];
}) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const [marking, setMarking] = useState(false);
  const [sentOn, setSentOn] = useState(todayIso());
  const [toParty, setToParty] = useState(USUAL_RECIPIENT);
  const [error, setError] = useState<string | null>(null);
  const mark = useClaimMutation(
    claimUuid,
    ({ day, partyUuid }: { day: string; partyUuid: string }) =>
      claimsMarkClaimLetterSent(claimUuid, letter.uuid, {
        sent_on: day,
        ...(partyUuid === USUAL_RECIPIENT ? {} : { to_party_uuid: partyUuid }),
      }),
    { toDetail: (detail) => detail },
  );
  const recipientOptions = [
    {
      value: USUAL_RECIPIENT,
      label: letter.sent_to
        ? `Keep ${letter.sent_to.name}`
        : letter.sent_on
          ? "Leave without a recipient"
          : "The usual recipient",
    },
    ...parties.map((party) => ({
      value: party.uuid,
      label: `${party.organization || party.name || "Unnamed"} · ${partyRoleLabel(party.role)}`,
    })),
  ];
  const label = LETTER_KIND_LABELS[letter.kind] ?? letter.kind;
  const status = letter.sent_on
    ? `Sent ${formatLongDate(letter.sent_on)}${letter.sent_to ? ` to ${letter.sent_to.name}` : ""}`
    : letter.due_on
      ? `Send by ${formatLongDate(letter.due_on)}`
      : "Not sent yet";

  const download = (fileUuid: string) => {
    downloadStoredFile(fileUuid).catch((e: unknown) => {
      logger.captureException(e, { source: "safety-claim-detail/letter-download" });
      showApiErrorToast(e, "Couldn't download the letter");
    });
  };

  return (
    <li className="flex flex-col gap-2 border-t border-line py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="font-medium text-label">{label}</span>
          <span
            className={
              letter.sent_on ? "text-[13px] text-label-secondary" : "text-[13px] text-accent-orange"
            }
          >
            {status}
          </span>
          {letter.file ? (
            <button
              type="button"
              className="self-start text-[13px] text-primary hover:underline"
              onClick={() => download(letter.file!.uuid)}
            >
              {letter.file.name ?? "Download the letter"}
            </button>
          ) : null}
        </div>
        {canUpdate && !marking ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-10"
            onClick={() => setMarking(true)}
          >
            {letter.sent_on ? "Change date" : "Mark sent"}
          </Button>
        ) : null}
      </div>
      {marking ? (
        <div className="flex flex-col gap-2">
          <Field label="Sent on">
            <DateField
              value={sentOn}
              onChange={setSentOn}
              max={todayIso()}
              className={inputClass}
            />
          </Field>
          {parties.length > 0 ? (
            <Field label="Sent to">
              <ChoiceSelect
                value={toParty}
                onChange={setToParty}
                options={recipientOptions}
                ariaLabel="Who the letter went to"
              />
            </Field>
          ) : null}
          <FormErrors errors={[error]} />
          <div className="flex gap-2">
            <Button
              type="button"
              className="min-h-10"
              disabled={mark.isPending || !sentOn}
              onClick={() =>
                mark.mutate(
                  { day: sentOn, partyUuid: toParty },
                  {
                    onSuccess: () => {
                      showSuccessToast(`${label} marked sent`);
                      setMarking(false);
                    },
                    onError: (e) => reportWriteError(e, "Couldn't mark the letter sent", setError),
                  },
                )
              }
            >
              Save
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-10"
              onClick={() => setMarking(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}
