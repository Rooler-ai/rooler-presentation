"use client";

import { useEffect, useRef, useState } from "react";

import type {
  ClaimDetailRead,
  DemandItemRead,
  RecoveryDemandRead,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatMoney } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DetailSideCard,
  DetailSideCardRow,
  OutlineStatusBadge,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconEdit02, IconPlus } from "@/shared/ui/icons";

import {
  useAcceptRecoveryOffer,
  useRecoveryDemandQuery,
  useRemoveRecoveryItem,
} from "../../hooks/use-recovery-demand";
import { reportDeleteError } from "../../lib/write-errors";
import { RemoveAction, railBoxClass } from "../primitives";
import {
  demandRecipient,
  RecoveryAnswerDialog,
  RecoveryLetterDialog,
  RecoverySendDialog,
} from "./recovery-dialogs";
import { RecoveryItemDialog, type RecoveryItemDialogState } from "./recovery-item-dialog";
import {
  ANSWER_LABELS,
  canCorrectItem,
  daysBetween,
  DEMAND_CHIP_CLASS,
  DEMAND_CHIP_LABELS,
  demandShortDate,
  lastContactLine,
  sentLine,
  type DemandItemValues,
} from "./recovery-rules";

/**
 * What the card can be asked to open from outside — a stage task ("Send the
 * demand", "Claim loss of use", "Record {insurer}'s answer") or the close
 * dialog's "Record their answer".
 */
export type RecoveryDemandAction = "send" | "answer" | "add_loss_of_use" | "add_item";

export interface RecoveryDemandCardProps {
  claim: ClaimDetailRead;
  /**
   * The dialog to open. Controlled when passed (with `onActionChange`, which
   * gets `null` when the dialog closes); the card keeps its own otherwise.
   */
  action?: RecoveryDemandAction | null;
  onActionChange?: (action: RecoveryDemandAction | null) => void;
}

const LABEL_CLASS = "w-[104px]";

/**
 * The rail's Recovery demand card (Part 3 S4.1, Claims canvas
 * `ClaimRecovery.dc.html`) on every claim where we're recovering: the chip,
 * To / Their claim / Sent / Last contact, what we're asking for (unsent items
 * marked "Not sent" and removable), the loss-of-use hint, the totals with a
 * progress bar, the offer, the actions (send / the letter / record their
 * answer) and their answers.
 */
export function RecoveryDemandCard({ claim, action, onActionChange }: RecoveryDemandCardProps) {
  const recovering = claim.direction === "recovery";
  const query = useRecoveryDemandQuery(claim.uuid, recovering);
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const cardRef = useRef<HTMLDivElement>(null);

  const [localAction, setLocalAction] = useState<RecoveryDemandAction | null>(null);
  const controlled = action !== undefined;
  const current = controlled ? action : localAction;
  const setAction = (next: RecoveryDemandAction | null) => {
    if (!controlled) setLocalAction(next);
    onActionChange?.(next);
  };

  const [itemDialog, setItemDialog] = useState<RecoveryItemDialogState>({
    open: false,
    item: null,
  });
  const [letter, setLetter] = useState<number | "draft" | null>(null);

  const demand = query.data;
  const canSend = canUpdate && Boolean(demand?.can_send);

  // An action asked for from outside: bring the card into view, then open it
  // (or drop it when this viewer can't do it).
  useEffect(() => {
    if (!current || !demand) return;
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (current === "send" && !canSend) {
      setAction(null);
      return;
    }
    if ((current === "add_item" || current === "add_loss_of_use") && canUpdate) {
      setItemDialog({
        open: true,
        item: null,
        preset: current === "add_loss_of_use" ? lossOfUsePreset(claim, demand) : undefined,
      });
      setAction(null);
    } else if (current !== "send" && current !== "answer") setAction(null);
    else if (current === "answer" && !canUpdate) setAction(null);
    // Runs when an action is asked for or the demand first arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, demand, canSend, canUpdate]);

  if (!recovering) return null;

  return (
    <div ref={cardRef}>
      <DetailSideCard
        title="Recovery demand"
        divider={false}
        action={
          demand ? (
            <OutlineStatusBadge
              label={demand.chip_label || DEMAND_CHIP_LABELS[demand.chip] || demand.chip}
              wide
              className={cn("shrink-0 rounded-md", DEMAND_CHIP_CLASS[demand.chip])}
            />
          ) : null
        }
      >
        {query.isPending ? (
          <p className="text-sm/5 font-medium text-label-tertiary">Loading…</p>
        ) : !demand ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            Couldn’t load the demand. Reload the page to try again.
          </p>
        ) : (
          <DemandBody
            claim={claim}
            demand={demand}
            canUpdate={canUpdate}
            canSend={canSend}
            onAction={setAction}
            onAddItem={(preset) => setItemDialog({ open: true, item: null, preset })}
            onEditItem={(item) => setItemDialog({ open: true, item })}
            onLetter={setLetter}
          />
        )}
      </DetailSideCard>

      {demand ? (
        <>
          <RecoveryItemDialog
            claim={claim}
            items={demand.items ?? []}
            state={itemDialog}
            onOpenChange={(open) => setItemDialog((s) => ({ ...s, open }))}
          />
          <RecoverySendDialog
            claimUuid={claim.uuid}
            demand={demand}
            open={current === "send" && canSend}
            onOpenChange={(open) => !open && setAction(null)}
          />
          <RecoveryAnswerDialog
            claimUuid={claim.uuid}
            demand={demand}
            open={current === "answer" && canUpdate}
            onOpenChange={(open) => !open && setAction(null)}
          />
          <RecoveryLetterDialog
            claimUuid={claim.uuid}
            version={letter ?? "draft"}
            open={letter !== null}
            onOpenChange={(open) => !open && setLetter(null)}
          />
        </>
      ) : null}
    </div>
  );
}

/** "Add loss of use" from the hint: its unit and its days. */
const lossOfUsePreset = (
  claim: ClaimDetailRead,
  demand: RecoveryDemandRead,
): Partial<DemandItemValues> => {
  const hint = demand.loss_of_use_hint;
  const preset: Partial<DemandItemValues> = { kind: "loss_of_use" };
  if (!hint) return preset;
  const kind =
    hint.unit_kind ?? (hint.unit_label?.toLowerCase().startsWith("truck") ? "truck" : "trailer");
  if (kind === "truck" && claim.truck) preset.unit = `truck:${claim.truck.uuid}`;
  if (kind === "trailer" && claim.trailer) preset.unit = `trailer:${claim.trailer.uuid}`;
  const from = (hint.from ?? hint.starts_on)?.slice(0, 10);
  const to = (hint.to ?? hint.ends_on)?.slice(0, 10);
  if (from) preset.startsOn = from;
  if (hint.days) preset.days = String(hint.days);
  else if (from && to) preset.days = String(daysBetween(from, to));
  return preset;
};

function DemandBody({
  claim,
  demand,
  canUpdate,
  canSend,
  onAction,
  onAddItem,
  onEditItem,
  onLetter,
}: {
  claim: ClaimDetailRead;
  demand: RecoveryDemandRead;
  canUpdate: boolean;
  canSend: boolean;
  onAction: (action: RecoveryDemandAction) => void;
  onAddItem: (preset?: Partial<DemandItemValues>) => void;
  onEditItem: (item: DemandItemRead) => void;
  onLetter: (version: number | "draft") => void;
}) {
  const items = demand.items ?? [];
  const totals = demand.totals ?? {};
  const answers = demand.answers ?? demand.responses ?? [];
  const versions = demand.versions ?? [];
  const lastVersion = versions.reduce<number | null>(
    (max, v) => (max === null || v.version > max ? v.version : max),
    null,
  );
  const sent = Boolean(demand.sent?.date) || lastVersion !== null;
  const updatePending = Boolean(demand.update_pending) || demand.chip === "update_not_sent";
  const recipient = demandRecipient(demand);
  const contact = lastContactLine(
    demand.last_contact_at,
    demand.last_contact_kind,
    demand.next_follow_up,
  );
  const hint = demand.loss_of_use_hint;
  const offer = demand.offer;
  const remove = useRemoveRecoveryItem(claim.uuid);
  const accept = useAcceptRecoveryOffer(claim.uuid);
  const replyEmail = demand.to?.contact?.email ?? demand.to?.email ?? null;
  const percent = Math.max(0, Math.min(100, totals.percent_received ?? 0));

  const headerRows: [string, string][] = [
    ["To", recipient],
    ["Their claim", demand.their_claim_number ?? demand.their_claim ?? ""],
    ["Sent", sentLine(demand.sent) || demand.sent_line || ""],
    ["Last contact", contact],
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        {headerRows.map(([label, value]) => (
          <DetailSideCardRow key={label} label={label} labelClassName={LABEL_CLASS}>
            {value || <span className="text-label-tertiary">—</span>}
          </DetailSideCardRow>
        ))}
      </div>

      <section aria-label="What we’re asking for" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm/5 font-semibold text-label">What we’re asking for</h4>
          {canUpdate ? (
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1 text-sm/5 font-medium text-primary hover:underline"
              onClick={() => onAddItem()}
            >
              <IconPlus className="size-4" />
              Add an item
            </button>
          ) : null}
        </div>
        {items.length === 0 ? (
          <p className="text-sm/5 font-medium text-label-tertiary">Nothing in the demand yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item) => {
              const unsent = item.not_sent ?? item.sent_in_version == null;
              const label = item.label ?? item.description ?? item.kind;
              return (
                <li
                  key={item.uuid}
                  className={cn(railBoxClass, "flex items-start justify-between gap-2 px-3 py-2")}
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="flex flex-wrap items-center gap-1.5 text-sm/5 font-semibold text-label">
                      {label}
                      {unsent ? (
                        <span className="rounded border border-line px-1.5 text-xs/4 font-medium text-accent-orange">
                          Not sent
                        </span>
                      ) : null}
                    </span>
                    {item.detail ? (
                      <span className="text-xs/4 font-medium text-label-tertiary">
                        {item.detail}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-sm/5 font-medium text-label tabular-nums">
                      {formatMoney(item.amount ?? null)}
                    </span>
                    {canUpdate && unsent ? (
                      <>
                        {canCorrectItem(item) ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Correct ${label}`}
                            title="Correct the item"
                            className="text-label-secondary"
                            onClick={() => onEditItem(item)}
                          >
                            <IconEdit02 />
                          </Button>
                        ) : null}
                        <RemoveAction
                          label={`Remove ${label}`}
                          title="Remove this item from the demand?"
                          description={[label, item.detail, formatMoney(item.amount ?? null)]
                            .filter(Boolean)
                            .join(" · ")}
                          isPending={remove.isPending}
                          onConfirm={(done) =>
                            remove.mutate(item.uuid, {
                              onSuccess: done,
                              onError: (error) => {
                                done();
                                reportDeleteError(error, "Couldn't remove the item");
                              },
                            })
                          }
                        />
                      </>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {hint ? (
          <div className="flex flex-col items-start gap-1 rounded-lg border border-line px-3 py-2">
            <p className="text-sm/5 font-medium text-accent-orange">
              {hint.text ||
                `Loss of use isn’t claimed. ${hint.unit_label ?? "The unit"} couldn’t work from ${demandShortDate(hint.from)} to ${demandShortDate(hint.to)}${hint.days ? ` (${hint.days} days)` : ""}.`}
            </p>
            {canUpdate ? (
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1 text-sm/5 font-medium text-primary hover:underline"
                onClick={() => onAction("add_loss_of_use")}
              >
                <IconPlus className="size-4" />
                Add loss of use
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      <section aria-label="Totals" className="flex flex-col gap-1.5">
        <DetailSideCardRow label="Asked" labelClassName={LABEL_CLASS}>
          <span className="tabular-nums">{formatMoney(totals.asked ?? null)}</span>
        </DetailSideCardRow>
        {updatePending && (totals.in_update_not_sent ?? totals.update_not_sent) != null ? (
          <DetailSideCardRow label="In the update, not sent" labelClassName={LABEL_CLASS}>
            <span className="text-accent-orange tabular-nums">
              {formatMoney(totals.in_update_not_sent ?? totals.update_not_sent ?? null)}
            </span>
          </DetailSideCardRow>
        ) : null}
        <DetailSideCardRow label="Received" labelClassName={LABEL_CLASS}>
          <span className="tabular-nums">{formatMoney(totals.received ?? 0)}</span>
        </DetailSideCardRow>
        <div
          role="progressbar"
          aria-label="Received of the amount asked"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary"
        >
          <div className="h-full rounded-full bg-accent-green" style={{ width: `${percent}%` }} />
        </div>
        <DetailSideCardRow label="Still owed" labelClassName={LABEL_CLASS}>
          <span className="font-semibold tabular-nums">
            {formatMoney(totals.still_owed ?? null)}
          </span>
        </DetailSideCardRow>
      </section>

      {offer?.line ? (
        <div className="flex flex-col items-start gap-2 rounded-lg border border-line px-3 py-2">
          <p className="text-sm/5 font-medium text-label">{offer.line}</p>
          {offer.accepted_at ? (
            <p className="text-xs/4 font-medium text-accent-green">
              Accepted {demandShortDate(offer.accepted_at)}
            </p>
          ) : canUpdate ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={accept.isPending}
                onClick={() =>
                  accept.mutate(offer.uuid, {
                    onSuccess: () => showSuccessToast("Offer accepted"),
                    onError: (e) => showApiErrorToast(e, "Couldn't accept the offer"),
                  })
                }
              >
                Accept the offer
              </Button>
              {replyEmail ? (
                <Button type="button" size="sm" variant="outline" asChild>
                  <a
                    href={`mailto:${replyEmail}${demand.their_claim_number ? `?subject=${encodeURIComponent(`Claim ${demand.their_claim_number}`)}` : ""}`}
                  >
                    Reply by email
                  </a>
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {canSend && (updatePending || !sent) && items.length > 0 ? (
          <Button type="button" size="sm" onClick={() => onAction("send")}>
            {sent ? "Send the update" : "Send the demand"}
          </Button>
        ) : null}
        {sent && lastVersion !== null ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onLetter(lastVersion)}>
            View the letter
          </Button>
        ) : null}
        {(updatePending || !sent) && items.length > 0 ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onLetter("draft")}>
            {sent ? "Preview the update" : "Preview the letter"}
          </Button>
        ) : null}
        {canUpdate && sent && demand.chip !== "closed" ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onAction("answer")}>
            Record their answer
          </Button>
        ) : null}
      </div>

      {answers.length > 0 ? (
        <section aria-label="Their answers" className="flex flex-col gap-2">
          <h4 className="text-sm/5 font-semibold text-label">Their answers</h4>
          <ul className="flex flex-col divide-y divide-line">
            {answers.map((answer) => (
              <li key={answer.uuid} className="flex flex-col py-1.5 first:pt-0">
                <span className="flex items-baseline justify-between gap-2 text-sm/5 font-medium text-label">
                  <span>
                    {ANSWER_LABELS[answer.kind] ?? answer.kind}
                    {answer.kind === "offer" && answer.offer_accepted_at ? " · accepted" : ""}
                  </span>
                  {answer.amount != null ? (
                    <span className="tabular-nums">{formatMoney(answer.amount)}</span>
                  ) : null}
                </span>
                <span className="text-xs/4 font-medium text-label-tertiary">
                  {[
                    demandShortDate(answer.received_on ?? answer.created_at),
                    answer.reference,
                    answer.percent_of_asked != null
                      ? `${answer.percent_of_asked}% of the amount asked`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {answer.note ? (
                  <span className="text-xs/4 font-medium text-label-secondary">{answer.note}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
