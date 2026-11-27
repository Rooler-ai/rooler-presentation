"use client";

import { useEffect, useState } from "react";

import type { SafetyEventDetail } from "@/shared/api/generated/models";
import { FormModal, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { EntitySelect } from "@/shared/ui/entity-select";

import { coachableToastMessage } from "../model/review";

const FOOTER_BUTTON = "h-9 rounded-[10px]";

/**
 * "Needs coaching": who coaches (handoff 10 "Coaching"). Left empty, the
 * backend picks the company's coaching owner, then the safety manager, then the
 * person who clicked; the due day is the company's coaching days from today.
 * The toast is read from the returned detail. Rejections stay open (the hook toasts).
 */
export function MarkCoachableDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
  alertCount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (assigneeUuid: string | null) => Promise<SafetyEventDetail>;
  isPending: boolean;
  alertCount: number;
}) {
  const [assigneeUuid, setAssigneeUuid] = useState<string | null>(null);

  useEffect(() => {
    if (!open) setAssigneeUuid(null);
  }, [open]);

  const submit = () =>
    onSubmit(assigneeUuid).then(
      (detail) => {
        showSuccessToast(coachableToastMessage(detail));
        onOpenChange(false);
      },
      () => undefined,
    );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Mark as needs coaching"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={FOOTER_BUTTON}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className={FOOTER_BUTTON}
            disabled={isPending}
            onClick={() => void submit()}
          >
            {isPending ? "Saving…" : "Needs coaching"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="safety-event-coach" className="text-sm/5 font-medium text-label">
          Coach
        </label>
        <EntitySelect
          entityType="user"
          triggerId="safety-event-coach"
          value={assigneeUuid}
          onChange={(uuid) => setAssigneeUuid(uuid ?? null)}
          placeholder="Default coach"
          allowNone
        />
        <p className="text-sm/5 text-label-tertiary">
          Left empty, it goes to the company&apos;s default coach (or safety personnel). Due in the
          company&apos;s coaching days.
          {alertCount > 1 ? ` This applies to all ${alertCount} alerts of this event.` : null}
        </p>
      </div>
    </FormModal>
  );
}
