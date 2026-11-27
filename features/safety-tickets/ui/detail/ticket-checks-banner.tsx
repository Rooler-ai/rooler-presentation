"use client";

import { useState } from "react";

import type { CitationAction, CitationRead } from "@/shared/api/generated/models";
import { ConfirmDialog, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle } from "@/shared/ui/icons";

import {
  useDeleteCitationMutation,
  useUpdateCitationMutation,
} from "../../hooks/use-citation-mutations";
import { reviewReasonLabel, ticketHref } from "../../lib/citation-display";
import type { CitationActionKey } from "../../model/citation-actions";
import { ticketReviewItems, type TicketReviewItem } from "../../model/ticket-review";

const BANNER_BUTTON = "h-8 rounded-[10px] px-3 shadow-none";

/** The dialogs a review check opens on the ticket's page. */
export type ReviewDialog = "seriousness" | "license_action" | "confirm_mvr" | "edit";

/** A tinted check box: an icon, the question, then its buttons. */
function CheckBox({
  title,
  children,
  buttons,
}: {
  title: string;
  children: React.ReactNode;
  buttons: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-secondary p-3"
    >
      <div className="flex items-start gap-2">
        <IconAlertTriangle className="mt-0.5 size-5 shrink-0 text-accent-orange" aria-hidden />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm/5 font-semibold text-label">{title}</p>
          <div className="text-sm/5 text-label-secondary">{children}</div>
        </div>
      </div>
      {buttons ? <div className="flex flex-wrap gap-2 pl-7">{buttons}</div> : null}
    </div>
  );
}

/** What each check says, in plain words. */
function ReasonText({ item, citation }: { item: TicketReviewItem; citation: CitationRead }) {
  switch (item.reason) {
    case "possible_duplicate": {
      const other = citation.possible_duplicate_of;
      return (
        <>
          This ticket came from an MVR and may be the same as{" "}
          {other ? (
            <ScopedLink
              href={ticketHref(other.uuid)}
              className="font-medium text-primary underline [text-underline-position:from-font]"
            >
              {other.name || "another ticket"}
            </ScopedLink>
          ) : (
            "another ticket"
          )}
          . It doesn’t count toward 383.51 until you decide.
        </>
      );
    }
    case "unclear_charge":
      return (
        <>
          Rooler couldn’t tell from the charge whether it is a serious violation. The ticket’s owner
          decides.
        </>
      );
    case "suspension_unknown":
      return (
        <>
          A serious conviction in a personal vehicle counts toward a CDL disqualification only if it
          led to a suspension, revocation or cancellation. Nobody has answered yet, so it isn’t
          counted.
        </>
      );
    case "confirm_on_mvr":
      return (
        <>
          Traffic school or a deferral for a CDL or CLP holder counts as a conviction of the
          original charge. Check the driver’s next MVR: if it shows no conviction, clear it.
        </>
      );
    case "court_timezone_needed":
      return (
        <>
          {citation.state
            ? `${citation.state} has two time zones`
            : "The court's time zone isn't set"}
          . Pick the court’s, so the court-date reminders go out at the right time.
        </>
      );
  }
}

/**
 * "Needs review" over Main: one check per `review_reasons[]` entry the server
 * sent, each with the button its `actions[]` offer (`model/ticket-review.ts`):
 * - possible duplicate → "Not the same ticket: count it" (`PATCH
 *   {not_a_duplicate: true}`) / "It's the same ticket" (`DELETE`, only while
 *   `delete` is listed);
 * - unclear charge → Decide the seriousness;
 * - license action not known → the Yes / No question (`answer_license_action`);
 * - confirm on the MVR → "The MVR shows no conviction: clear it" (the
 *   conviction call);
 * - court time zone → Edit ticket.
 */
export function TicketChecksBanner({
  citation,
  actions,
  onOpen,
  onDeleted,
}: {
  citation: CitationRead;
  actions: ReadonlyMap<CitationActionKey, CitationAction>;
  onOpen: (dialog: ReviewDialog) => void;
  onDeleted: () => void;
}) {
  const items = ticketReviewItems(citation, actions);
  const deleteAction = actions.get("delete");
  const count = useUpdateCitationMutation(citation.uuid, "Counted as its own ticket");
  const remove = useDeleteCitationMutation(citation.uuid);
  const [confirmSame, setConfirmSame] = useState(false);

  if (items.length === 0) return null;

  const buttonsFor = (item: TicketReviewItem) => {
    const action = item.action;
    switch (item.reason) {
      case "possible_duplicate":
        if (!action && !deleteAction) return null;
        return (
          <>
            {action ? (
              <Button
                type="button"
                className={BANNER_BUTTON}
                disabled={count.isPending || remove.isPending}
                onClick={() => count.mutate({ not_a_duplicate: true })}
              >
                {action.label}
              </Button>
            ) : null}
            {deleteAction ? (
              <Button
                type="button"
                variant="outline"
                className={BANNER_BUTTON}
                disabled={count.isPending || remove.isPending}
                onClick={() => setConfirmSame(true)}
              >
                It’s the same ticket
              </Button>
            ) : null}
          </>
        );
      case "unclear_charge":
      case "suspension_unknown":
      case "confirm_on_mvr":
      case "court_timezone_needed": {
        if (!action) return null;
        const dialog: ReviewDialog =
          item.reason === "unclear_charge"
            ? "seriousness"
            : item.reason === "suspension_unknown"
              ? "license_action"
              : item.reason === "confirm_on_mvr"
                ? "confirm_mvr"
                : "edit";
        return (
          <Button type="button" className={BANNER_BUTTON} onClick={() => onOpen(dialog)}>
            {item.reason === "court_timezone_needed" ? "Pick the time zone" : action.label}
          </Button>
        );
      }
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => (
        <CheckBox
          key={item.reason}
          title={reviewReasonLabel(item.reason)}
          buttons={buttonsFor(item)}
        >
          <ReasonText item={item} citation={citation} />
        </CheckBox>
      ))}
      <ConfirmDialog
        open={confirmSame}
        onOpenChange={setConfirmSame}
        title="It’s the same ticket?"
        description="This copy from the MVR will be deleted. The other ticket stays as it is."
        confirmLabel="Delete this copy"
        variant="destructive"
        isPending={remove.isPending}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              setConfirmSame(false);
              onDeleted();
            },
          })
        }
      />
    </div>
  );
}
