"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type {
  AppSafetyDisputesSchemasDisputesCandidateRead as CandidateRead,
  DisputeCandidateUpdate,
} from "@/shared/api/generated/models";
import { EditDateField, EditTextField, FormModal, FormModalFooter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useUpdateCandidateMutation } from "../../hooks/use-dispute-mutations";
import { candidateStepSchema, type CandidateStepValues } from "../../model/new-dispute-schema";
import { DisputeOwnerField } from "../dispute-fields";

const FORM_ID = "candidate-step-form";

/**
 * Owner and next step of a "Not disputed" candidate (BAC-505): who looks at
 * it, and when and what — `PATCH /disputes/candidates/{uuid}`. Only what
 * changed is sent; clearing the day and the words clears the step, "No owner"
 * clears the owner. A refused write is toasted by the hook; the dialog stays.
 */
export function CandidateStepDialog({
  candidate,
  open,
  onOpenChange,
}: {
  candidate: CandidateRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateCandidateMutation();
  const initial: CandidateStepValues = {
    ownerUuid: candidate.owner?.uuid ?? null,
    nextDate: candidate.next_action?.date ?? "",
    nextText: candidate.next_action?.text ?? "",
  };
  const form = useForm<CandidateStepValues>({
    resolver: zodResolver(candidateStepSchema),
    defaultValues: initial,
  });

  useEffect(() => {
    if (open) form.reset(initial);
    // Reset only when the dialog opens; `initial` is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onSubmit = form.handleSubmit((values) => {
    const body: DisputeCandidateUpdate = {};
    if (values.ownerUuid !== (candidate.owner?.uuid ?? null)) {
      body.owner_user_uuid = values.ownerUuid;
    }
    const nextText = values.nextText.trim();
    if (
      values.nextDate !== (candidate.next_action?.date ?? "") ||
      nextText !== (candidate.next_action?.text ?? "")
    ) {
      body.next_action_date = values.nextDate || null;
      body.next_action_text = values.nextDate ? nextText || null : null;
    }
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    update.mutate({ uuid: candidate.uuid, body }, { onSuccess: () => onOpenChange(false) });
  });

  const pending = update.isPending;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Owner and next step"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-2" noValidate>
          <p className="text-sm/5 text-label-secondary">{candidate.title}</p>
          <DisputeOwnerField
            control={form.control}
            name="ownerUuid"
            noneLabel="No owner"
            disabled={pending}
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <EditDateField
              control={form.control}
              name="nextDate"
              label="Next step on"
              disabled={pending}
            />
            <EditTextField control={form.control} name="nextText" label="What" disabled={pending} />
          </div>
        </form>
      </Form>
    </FormModal>
  );
}
