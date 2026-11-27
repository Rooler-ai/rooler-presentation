"use client";

import { useMemo, useState } from "react";

import { SafetyNextActionCard, SafetyNextActionDialog } from "@/entities/safety";
import type { DisputeDetail, DisputeUpdate } from "@/shared/api/generated/models";
import { showSuccessToast } from "@/shared/ui";

import { usePatchDisputeMutation } from "../../../hooks/use-dispute-mutations";
import { disputeNextActionView } from "../../../lib/dispute-display";

/**
 * Next action (Figma 6258:102903, BAC-502): the step set by hand and its day,
 * the ✎ to set or change it, Mark done to clear it (`PATCH {next_action_date:
 * null, next_action_text: null}`). Nothing is worked out for a dispute — the
 * stage's status label says where it stands. A closed dispute has none and
 * takes none (the backend answers 409), so the card only reads then. A
 * refused write is toasted by the patch hook; the dialog stays open.
 */
export function DisputeNextActionCard({
  dispute,
  canWrite,
}: {
  dispute: DisputeDetail;
  canWrite: boolean;
}) {
  const patch = usePatchDisputeMutation(dispute.uuid);
  const [open, setOpen] = useState(false);
  const view = useMemo(() => disputeNextActionView(dispute), [dispute]);
  const closed = dispute.status !== "open";
  const canUpdate = canWrite && !closed;

  const write = (body: DisputeUpdate, done: string) =>
    patch.mutate(body, {
      onSuccess: () => {
        showSuccessToast(done);
        setOpen(false);
      },
    });

  return (
    <>
      <SafetyNextActionCard
        action={view}
        canUpdate={canUpdate}
        busy={patch.isPending}
        onEdit={() => setOpen(true)}
        onDone={() => write({ next_action_date: null, next_action_text: null }, "Next action done")}
        emptyText={closed ? "A closed dispute has no next action." : "Nothing scheduled."}
      />
      {canUpdate ? (
        <SafetyNextActionDialog
          open={open}
          onOpenChange={setOpen}
          initial={view ? { date: view.date, text: dispute.next_action?.text ?? null } : null}
          onSubmit={(values) =>
            write(
              { next_action_date: values.date, next_action_text: values.text || null },
              "Next action saved",
            )
          }
          isPending={patch.isPending}
          // `DisputeUpdate.next_action_text` is 255 at most — the form says so before the backend's 422.
          textMaxLength={255}
        />
      ) : null}
    </>
  );
}
