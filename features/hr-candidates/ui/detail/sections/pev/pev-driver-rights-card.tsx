"use client";

import type { PevRightsRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { DetailSideCard, showApiErrorToast, showInfoToast, showSuccessToast } from "@/shared/ui";

import { useSharePevWithDriverMutation } from "../../../../hooks/use-candidate-pev-actions";
import { PevActionButton } from "./pev-action-button";

/** Why the answers can't go to the driver now — the backend's 409s, checked before asking. */
const shareBlockedBy = (rights: PevRightsRead) => {
  if (rights.can_share) return null;
  return rights.shared_at
    ? "They already have a link to these answers. You can send again when a new answer arrives."
    : "There are no answers to send yet.";
};

/**
 * The PEV rail's "…’s rights" (Figma 5615:85015), under "How this works":
 * what the driver may do with the answers (see them, ask for a correction,
 * add a statement) and when the consent forms told them, then "Send … the
 * answers" — a link by text, once per new answer set, for who can write.
 * The frame's button reads "Add and send request", a copy slip; the frame's
 * "he" is "they".
 */
export function PevDriverRightsCard({
  candidateUuid,
  rights,
  firstName,
  canWrite,
  className,
}: {
  candidateUuid: string;
  rights: PevRightsRead | undefined;
  firstName: string | null | undefined;
  /** `hiring_case:update` on a case that isn't archived. */
  canWrite: boolean;
  className?: string;
}) {
  const share = useSharePevWithDriverMutation(candidateUuid);
  const name = firstName?.trim();
  const told = rights?.notified_on
    ? ` They were told this in the consent forms on ${formatDate(rights.notified_on)}.`
    : "";

  const send = () => {
    share.mutate(undefined, {
      onSuccess: (result) => {
        const how = result.channel === "sms" ? "by text" : "by email";
        if (result.status === "queued")
          showInfoToast(`The link goes to ${name || "the driver"} ${how} after quiet hours`);
        else if (result.status === "skipped")
          showInfoToast(`The link to ${name || "the driver"} was not sent`);
        else showSuccessToast(`Sent ${name || "the driver"} the answers ${how}`);
      },
      onError: (error) => showApiErrorToast(error, "Could not send the answers"),
    });
  };

  return (
    <DetailSideCard
      title={name ? `${name}’s rights` : "The driver’s rights"}
      divider={false}
      className={cn("gap-2", className)}
    >
      <p className="text-sm/5 font-medium text-label-secondary">
        They can see what previous employers send, ask them to correct it, and add their own
        statement.{told}
      </p>
      {canWrite ? (
        <div className="flex">
          <PevActionButton
            onClick={send}
            blockedBy={shareBlockedBy(rights ?? {})}
            pending={share.isPending}
          >
            {share.isPending ? "Sending…" : `Send ${name || "the driver"} the answers`}
          </PevActionButton>
        </div>
      ) : null}
    </DetailSideCard>
  );
}
