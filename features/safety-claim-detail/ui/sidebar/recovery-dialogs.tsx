"use client";

import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";

import type { DemandSendIn, RecoveryDemandRead } from "@/shared/api/generated/models";
import { downloadStoredFile, logger } from "@/shared/lib";
import { formatMoney } from "@/shared/lib/format";
import {
  EditDateField,
  EditFieldRow,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { IconDownload01 } from "@/shared/ui/icons";

import { todayIso } from "../../lib/dates";
import {
  useRecordRecoveryResponse,
  useRecoveryLetterQuery,
  useSendRecoveryDemand,
} from "../../hooks/use-recovery-demand";
import { useUploadClaimFiles } from "../../hooks/use-upload-claim-files";
import { parseAmount } from "../../model/schemas";
import { FileInput, FormErrors, RadioChips } from "../primitives";
import { ANSWER_KINDS, checkAnswer, demandInlineError, type AnswerKind } from "./recovery-rules";

/** Who the demand goes to, as one name. */
export const demandRecipient = (demand: RecoveryDemandRead): string =>
  demand.to?.party?.organization ||
  demand.to?.party?.name ||
  demand.to?.contact?.name ||
  demand.to?.organization ||
  demand.to?.name ||
  "";

// ── Send ──────────────────────────────────────────────────────────────────────

interface SendValues {
  channel: "email" | "mail";
  toEmail: string;
  trackingNumber: string;
  mailedOn: string;
}

/**
 * Send the demand, or "Send the update" while items changed: by email (from
 * the owner's mailbox, else Rooler's sender) or recorded as mailed. The toast
 * is the backend's own ("Updated demand sent to {insurer}").
 */
export function RecoverySendDialog({
  claimUuid,
  demand,
  open,
  onOpenChange,
}: {
  claimUuid: string;
  demand: RecoveryDemandRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const isUpdate = Boolean(demand.sent?.date);
  const send = useSendRecoveryDemand(claimUuid);
  const [error, setError] = useState<string | null>(null);
  const defaultEmail = demand.to?.contact?.email ?? demand.to?.email ?? "";
  const form = useForm<SendValues>({
    defaultValues: { channel: "email", toEmail: defaultEmail, trackingNumber: "", mailedOn: "" },
  });
  const channel = form.watch("channel");

  useEffect(() => {
    if (!open) return;
    form.reset({
      channel: "email",
      toEmail: defaultEmail,
      trackingNumber: "",
      mailedOn: todayIso(),
    });
    setError(null);
  }, [open, defaultEmail, form]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const v = form.getValues();
    if (v.channel === "email" && !v.toEmail.trim()) {
      setError("Enter the email address to send it to.");
      return;
    }
    const body: DemandSendIn =
      v.channel === "email"
        ? {
            channel: "email",
            to_email: v.toEmail.trim() !== defaultEmail ? v.toEmail.trim() : null,
          }
        : {
            channel: "mail",
            tracking_number: v.trackingNumber.trim() || null,
            mailed_on: v.mailedOn || null,
          };
    send.mutate(body, {
      onSuccess: (result) => {
        showSuccessToast(result.toast);
        onOpenChange(false);
      },
      onError: (e) => {
        const inline = demandInlineError(e);
        if (inline) setError(inline);
        else
          showApiErrorToast(e, isUpdate ? "Couldn't send the update" : "Couldn't send the demand");
      },
    });
  };

  const who = demandRecipient(demand);
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!send.isPending) onOpenChange(next);
      }}
      title={isUpdate ? "Send the update" : "Send the demand"}
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel={channel === "mail" ? "Record as mailed" : "Send"}
          pendingLabel="Sending…"
          isPending={send.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <p className="text-sm/5 font-medium text-label-secondary">
            {who ? `To ${who}` : "To the claim’s adjuster or insurer"}
            {demand.totals?.in_update_not_sent != null && isUpdate
              ? ` · ${formatMoney(demand.totals.in_update_not_sent)}`
              : demand.totals?.asked != null
                ? ` · ${formatMoney(demand.totals.asked)}`
                : ""}
          </p>
          <RadioChips
            label="How"
            options={[
              { value: "email", label: "By email" },
              { value: "mail", label: "By mail" },
            ]}
            value={channel}
            onChange={(next) => form.setValue("channel", next as SendValues["channel"])}
          />
          {channel === "email" ? (
            <EditTextField control={form.control} name="toEmail" label="Email" required />
          ) : (
            <EditFieldRow>
              <EditDateField
                control={form.control}
                name="mailedOn"
                label="Mailed on"
                max={todayIso()}
              />
              <EditTextField
                control={form.control}
                name="trackingNumber"
                label="Tracking number (certified mail)"
              />
            </EditFieldRow>
          )}
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}

// ── Record their answer ───────────────────────────────────────────────────────

interface AnswerValues {
  kind: AnswerKind | "";
  amount: string;
  receivedOn: string;
  reference: string;
  note: string;
}

/**
 * Record their answer: a payment (also a claim payment in; never above what's
 * still owed), an offer, a denial or a request for documents — amount, date,
 * reference, note and proof.
 */
export function RecoveryAnswerDialog({
  claimUuid,
  demand,
  open,
  onOpenChange,
}: {
  claimUuid: string;
  demand: RecoveryDemandRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const record = useRecordRecoveryResponse(claimUuid);
  const { upload, isUploading } = useUploadClaimFiles(claimUuid);
  const [error, setError] = useState<string | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const form = useForm<AnswerValues>({
    defaultValues: { kind: "", amount: "", receivedOn: "", reference: "", note: "" },
  });
  const kind = form.watch("kind");

  useEffect(() => {
    if (!open) return;
    form.reset({ kind: "", amount: "", receivedOn: todayIso(), reference: "", note: "" });
    setError(null);
    setProof(null);
  }, [open, form]);

  useEffect(() => {
    const sub = form.watch(() => setError(null));
    return () => sub.unsubscribe();
  }, [form]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const v = form.getValues();
    const problem = checkAnswer(v.kind, v.amount, demand.totals?.still_owed);
    if (problem || !v.kind) {
      setError(problem);
      return;
    }
    const answerKind = v.kind;
    void (async () => {
      const uuids = await upload([proof]);
      if (uuids === null) return;
      const withAmount = answerKind === "payment" || answerKind === "offer";
      record.mutate(
        {
          kind: answerKind,
          amount: withAmount ? String(parseAmount(v.amount)) : null,
          received_on: v.receivedOn || null,
          reference: v.reference.trim() || null,
          note: v.note.trim() || null,
          file_uuid: uuids[0] ?? null,
        },
        {
          onSuccess: () => {
            showSuccessToast("Their answer is recorded");
            onOpenChange(false);
          },
          onError: (e) => {
            const inline = demandInlineError(e);
            if (inline) setError(inline);
            else showApiErrorToast(e, "Couldn't record their answer");
          },
        },
      );
    })();
  };

  const pending = record.isPending || isUploading;
  const withAmount = kind === "payment" || kind === "offer";
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Record their answer"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Record"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <RadioChips
            label="What they answered"
            options={ANSWER_KINDS}
            value={kind}
            onChange={(next: AnswerKind) => form.setValue("kind", next)}
          />
          {kind ? (
            <>
              <EditFieldRow>
                {withAmount ? (
                  <EditTextField control={form.control} name="amount" label="Amount ($)" required />
                ) : null}
                <EditDateField
                  control={form.control}
                  name="receivedOn"
                  label={kind === "payment" ? "Received on" : "Date"}
                  max={todayIso()}
                />
              </EditFieldRow>
              {kind === "payment" && demand.totals?.still_owed != null ? (
                <p className="text-xs/4 font-medium text-label-tertiary">
                  Still owed: {formatMoney(demand.totals.still_owed)}
                </p>
              ) : null}
              <EditTextField
                control={form.control}
                name="reference"
                label={kind === "payment" ? "Check or reference number" : "Reference"}
              />
              <EditTextareaField control={form.control} name="note" label="Note" />
              <FileInput label="Proof (optional)" file={proof} onChange={setProof} />
            </>
          ) : null}
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}

// ── The letter ────────────────────────────────────────────────────────────────

const asText = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;

/** The letter's `items` snapshot — strings, or `{label, amount}` rows. */
const letterItems = (value: unknown): { label: string; amount: string | null }[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    if (typeof row === "string") return [{ label: row, amount: null }];
    if (row && typeof row === "object") {
      const r = row as Record<string, unknown>;
      const label = asText(r.label) ?? asText(r.description) ?? asText(r.kind);
      if (!label) return [];
      const amount = r.amount == null ? null : String(r.amount);
      return [{ label, amount }];
    }
    return [];
  });
};

/**
 * "View the letter" (the last version sent) or "Preview the update" (the
 * draft while items changed): the letter's text and its PDF.
 */
export function RecoveryLetterDialog({
  claimUuid,
  version,
  open,
  onOpenChange,
}: {
  claimUuid: string;
  /** A sent version, or "draft" for the update's preview. */
  version: number | "draft";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const letter = useRecoveryLetterQuery(claimUuid, version, open);
  const body = letter.data?.body ?? {};
  const items = letterItems(body.items);
  const fileUuid = letter.data?.file?.uuid ?? null;
  const paragraphs = ["opening", "closing"]
    .map((k) => asText(body[k]))
    .filter((t): t is string => Boolean(t));

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={version === "draft" ? "Preview the update" : "Demand letter"}
      size="md"
      footer={
        fileUuid ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void downloadStoredFile(fileUuid).catch(logger.captureException)}
          >
            <IconDownload01 className="size-4" />
            Download the PDF
          </Button>
        ) : undefined
      }
    >
      {letter.isPending ? (
        <p className="text-sm/5 text-label-tertiary">Loading…</p>
      ) : letter.isError ? (
        <p className="text-sm/5 text-label-tertiary">
          {demandInlineError(letter.error) ?? "Couldn’t load the letter."}
        </p>
      ) : (
        <article className="flex flex-col gap-3 text-sm/5 text-label">
          {asText(body.heading) ? <h4 className="font-semibold">{asText(body.heading)}</h4> : null}
          {asText(body.letter_date) || asText(body.recipient) ? (
            <p className="text-label-secondary">
              {[asText(body.letter_date), asText(body.recipient)].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          {paragraphs[0] ? <p className="whitespace-pre-line">{paragraphs[0]}</p> : null}
          {items.length > 0 ? (
            <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
              {items.map((row, i) => (
                <li key={`${row.label}-${i}`} className="flex justify-between gap-3 px-3 py-2">
                  <span>{row.label}</span>
                  {row.amount ? (
                    <span className="tabular-nums">{formatMoney(row.amount)}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {asText(body.total) || typeof body.total === "number" ? (
            <p className="font-semibold tabular-nums">Total {formatMoney(String(body.total))}</p>
          ) : null}
          {paragraphs[1] ? <p className="whitespace-pre-line">{paragraphs[1]}</p> : null}
          {asText(body.signer) ? (
            <p className="text-label-secondary">{asText(body.signer)}</p>
          ) : null}
          {!fileUuid ? (
            <p className="text-xs/4 text-label-tertiary">The PDF isn’t ready yet.</p>
          ) : null}
        </article>
      )}
    </FormModal>
  );
}
