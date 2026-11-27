"use client";

import { useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { claimsSendClaimLetter } from "@/shared/api/generated/claims/claims";
import type { ClaimDetailRead, DocumentLetterRead } from "@/shared/api/generated/models";
import { downloadStoredFile, logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconFile06, IconPlus } from "@/shared/ui/icons";

import { useClaimMutation } from "../../hooks/use-claim-mutation";
import { useCanSeeMedical, useDraftClaimLetter } from "../../hooks/use-claim-page-actions";
import { isClaimClosed } from "../../lib/claim-labels";
import { reportWriteError } from "../../lib/write-errors";
import { amountToApi } from "../../model/schemas";
import { FormErrors, TonePill } from "../primitives";
import {
  canSendLetter,
  decisionLetterSchema,
  DRAFT_BUTTON_LABELS,
  DRAFT_KIND_LABELS,
  letterChip,
  letterDraftKinds,
  lettersEmptyText,
  letterParagraphs,
  letterSubline,
  letterTitle,
  sendLetterLabel,
  type DecisionLetterValues,
  type LetterDraftKind,
} from "./claim-documents";
import { useClaimLetterQuery } from "./use-claim-documents";

const sectionTitleClass = "text-lg/6.5 font-medium text-label";
const buttonClass = "h-8 rounded-xl px-3 shadow-none";

/**
 * "Letters" on the claim's Documents tab (Part 3 S17.7, FRONTEND-320 #25):
 * every letter Rooler drafted or sent — title, recipient and rule line, the
 * chip ("Sent {date}", "Draft", "Not sent", "Not needed"), "View" / "Hide"
 * for its text and PDF, and "Send to {name}" while it can go out from here.
 * Demand letters are only listed: the Recovery demand card sends them.
 *
 * Letters exist only once drafted (`POST …/letters`), so the section always
 * shows, with the kinds this claim can draft (`letterDraftKinds`): a cargo
 * claim's acknowledgment, status and decision letters, a driver injury's
 * first report of injury (medical readers only). With none it says which
 * letters the kind of claim gets.
 */
export function ClaimLettersSection({
  claimUuid,
  letters,
  isLoading,
  claim,
}: {
  claimUuid: string;
  letters: readonly DocumentLetterRead[];
  isLoading: boolean;
  /** The claim (its kind and `received_at`) — the draft actions and the empty text. */
  claim?: ClaimDetailRead;
}) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const canSeeMedical = useCanSeeMedical(claim ?? { uuid: claimUuid, claim_type: null });
  const draftKinds =
    claim && canUpdate && !isClaimClosed(claim)
      ? letterDraftKinds(claim, letters, { canSeeMedical: canSeeMedical === true })
      : [];

  return (
    <section aria-labelledby="claim-letters-title" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="claim-letters-title" className={sectionTitleClass}>
          Letters
        </h2>
        {draftKinds.length > 0 && claim ? (
          <DraftLetterActions claim={claim} kinds={draftKinds} />
        ) : null}
      </div>
      {isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      ) : letters.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-tertiary">
          {lettersEmptyText(claim?.claim_type)}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {letters.map((letter, index) => (
            <LetterRow
              key={letter.uuid ?? `${letter.kind}-${index}`}
              claimUuid={claimUuid}
              letter={letter}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** One button per kind; a decision letter asks for the decision first. */
function DraftLetterActions({
  claim,
  kinds,
}: {
  claim: ClaimDetailRead;
  kinds: readonly LetterDraftKind[];
}) {
  const draft = useDraftClaimLetter(claim.uuid);
  const [decision, setDecision] = useState({ open: false, key: 0 });

  const draftNow = (kind: Exclude<LetterDraftKind, "decision">) =>
    draft.mutate(
      { kind },
      {
        onSuccess: () => showSuccessToast(`${DRAFT_KIND_LABELS[kind]} drafted`),
        onError: (error) => reportWriteError(error, "Couldn't draft the letter"),
      },
    );

  return (
    <div className="flex flex-wrap gap-2">
      {kinds.map((kind) => (
        <Button
          key={kind}
          type="button"
          variant="outline"
          className={buttonClass}
          disabled={draft.isPending}
          onClick={() =>
            kind === "decision"
              ? setDecision((state) => ({ open: true, key: state.key + 1 }))
              : draftNow(kind)
          }
        >
          <IconPlus aria-hidden />
          {DRAFT_BUTTON_LABELS[kind]}
        </Button>
      ))}
      {decision.key > 0 ? (
        <DecisionLetterDialog
          key={decision.key}
          claim={claim}
          open={decision.open}
          onOpenChange={(open) => setDecision((state) => ({ ...state, open }))}
        />
      ) : null}
    </div>
  );
}

const DECISION_OPTIONS = [
  { value: "pay", label: "Pay the claim" },
  { value: "decline", label: "Decline the claim" },
  { value: "offer", label: "Make a firm offer" },
];

/** "Draft a decision letter": pay, decline or a firm offer (with its amount), and the reason. */
function DecisionLetterDialog({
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
  const draft = useDraftClaimLetter(claim.uuid);
  const form = useForm<DecisionLetterValues>({
    resolver: zodResolver(decisionLetterSchema),
    defaultValues: { decision: "", amount: "", reason: "" },
  });
  const decision = form.watch("decision");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => {
      if (values.decision === "") return;
      draft.mutate(
        {
          kind: "decision",
          decision: {
            kind: values.decision,
            amount: values.decision === "offer" ? amountToApi(values.amount) : null,
            reason: values.reason.trim() || null,
          },
        },
        {
          onSuccess: () => {
            showSuccessToast("Decision letter drafted");
            onOpenChange(false);
          },
          onError: (e) => reportWriteError(e, "Couldn't draft the letter", setError),
        },
      );
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!draft.isPending) onOpenChange(next);
      }}
      title="Draft a decision letter"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Draft"
          pendingLabel="Drafting…"
          isPending={draft.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <EditSelectField
            control={form.control}
            name="decision"
            label="Decision"
            options={DECISION_OPTIONS}
            required
          />
          {decision === "offer" ? (
            <EditTextField
              control={form.control}
              name="amount"
              label="Amount offered"
              inputMode="decimal"
              required
            />
          ) : null}
          <EditTextareaField control={form.control} name="reason" label="Reason (optional)" />
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}

function LetterRow({ claimUuid, letter }: { claimUuid: string; letter: DocumentLetterRead }) {
  // Sending is its own permission (`claim_letter:send`), the one the backend checks.
  const canSend = useCan(PERMISSIONS.CLAIM_LETTER_SEND);
  const [open, setOpen] = useState(false);
  const chip = letterChip(letter);
  const subline = letterSubline(letter);
  const send = useClaimMutation(claimUuid, () =>
    claimsSendClaimLetter(claimUuid, letter.uuid!, { channel: "email" }),
  );

  const onSend = () =>
    send.mutate(undefined, {
      onSuccess: (result) => {
        const toast = typeof result?.toast === "string" ? result.toast : null;
        showSuccessToast(toast ?? `${letterTitle(letter)} sent`);
      },
      onError: (error) => {
        logger.captureException(error, { source: "safety-claim-detail/letter-send" });
        showApiErrorToast(error, "Couldn't send the letter");
      },
    });

  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-3 bg-surface-card px-3 py-2">
        <div className="flex min-w-0 flex-col text-sm/5">
          <span className="font-semibold text-label">{letterTitle(letter)}</span>
          {subline ? <span className="font-medium text-label-tertiary">{subline}</span> : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <TonePill tone={chip.tone}>{chip.label}</TonePill>
          {letter.uuid ? (
            <Button
              type="button"
              variant="outline"
              className={buttonClass}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Hide" : "View"}
            </Button>
          ) : null}
          {canSend && canSendLetter(letter) ? (
            <Button
              type="button"
              className={buttonClass}
              disabled={send.isPending}
              onClick={onSend}
            >
              {send.isPending ? "Sending…" : sendLetterLabel(letter)}
            </Button>
          ) : null}
        </div>
      </div>
      {letter.not_needed_reason ? (
        <p className="border-t border-line px-3 py-2 text-sm/5 font-medium text-label-secondary">
          {letter.not_needed_reason}
        </p>
      ) : null}
      {open && letter.uuid ? (
        <LetterPreview claimUuid={claimUuid} letterUuid={letter.uuid} fallback={letter} />
      ) : null}
    </li>
  );
}

/** The letter's text as drafted or sent, and its PDF. */
function LetterPreview({
  claimUuid,
  letterUuid,
  fallback,
}: {
  claimUuid: string;
  letterUuid: string;
  fallback: DocumentLetterRead;
}) {
  const letter = useClaimLetterQuery(claimUuid, letterUuid, true);
  const paragraphs = letterParagraphs(letter.data);
  const fileRef = letter.data?.file ?? fallback.file;
  const file =
    fileRef &&
    typeof fileRef === "object" &&
    typeof (fileRef as { uuid?: unknown }).uuid === "string"
      ? (fileRef as { uuid: string; name?: string | null })
      : null;

  const download = (fileUuid: string) =>
    void downloadStoredFile(fileUuid).catch((error: unknown) => {
      logger.captureException(error, { source: "safety-claim-detail/letter-download" });
      showApiErrorToast(error, "Couldn't download the letter");
    });

  return (
    <div className="flex flex-col gap-2 border-t border-line p-3">
      {letter.isLoading ? (
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : letter.isError ? (
        <p className="text-sm/5 font-medium text-label-tertiary">Couldn’t load the letter.</p>
      ) : paragraphs.length > 0 ? (
        <div className="flex max-w-150 flex-col gap-2">
          {paragraphs.map((text, index) => (
            <p
              key={index}
              className="text-sm/5 font-medium whitespace-pre-line text-label-secondary"
            >
              {text}
            </p>
          ))}
        </div>
      ) : (
        <p className="text-sm/5 font-medium text-label-tertiary">No text kept for this letter.</p>
      )}
      {file ? (
        <button
          type="button"
          className="inline-flex h-9 max-w-full cursor-pointer items-center gap-1.5 self-start rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium text-label-secondary hover:bg-surface-secondary"
          onClick={() => download(file.uuid)}
        >
          <IconFile06 className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{file.name ?? "Download the PDF"}</span>
        </button>
      ) : null}
    </div>
  );
}
