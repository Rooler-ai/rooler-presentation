"use client";

import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { HiringStage } from "@/entities/hr-pipeline";
import type { CaseDetailRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditSelectField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconPhone } from "@/shared/ui/icons";

import { useCandidateAiCallMutation } from "../../hooks/use-candidate-ai-call";
import {
  AI_CALL_PURPOSE_OPTIONS,
  EMPTY_AI_CALL_VALUES,
  aiCallSchema,
  aiCallToastOf,
  toAiCallBody,
  type AiCallInput,
  type AiCallValues,
} from "../../lib/ai-call-now";

const CALLING_HINT = "A call is in progress";
const CANCEL_CLASS = "h-9 min-w-20 rounded-xl border-line shadow-none";
const CONFIRM_CLASS = "h-9 min-w-20 gap-1.5 rounded-xl px-4 shadow-none";

/**
 * The header's "AI call" (FRONTEND-306): opens a small dialog — what the call
 * is about (Automatic by default) and the recruiter's own questions — and
 * calls the driver now. Offered on an open case to someone with
 * `hiring_case:update`; while the case's call is in progress the button stays
 * focusable but inert (`aria-disabled`, so the tooltip can still say why).
 */
export function CandidateAiCallButton({ hiringCase }: { hiringCase?: CaseDetailRead }) {
  const [open, setOpen] = useState(false);
  const canUpdate = useCan(PERMISSIONS.HIRING_CASE_UPDATE);

  if (!hiringCase || !canUpdate) return null;
  // Closed = archived (`archived_at`, a closed case keeps its stage) or hired.
  const isClosed =
    hiringCase.archived_at != null ||
    hiringCase.stage === HiringStage.hired ||
    hiringCase.hired_at != null;
  if (isClosed) return null;

  const calling = hiringCase.ai_call?.status === "calling";
  const button = (
    <Button
      variant="outline"
      className={cn(
        "h-9 gap-1.5 rounded-[10px] px-3",
        calling && "cursor-default opacity-50 hover:bg-surface",
      )}
      aria-disabled={calling || undefined}
      onClick={(event) => {
        if (calling) {
          event.preventDefault();
          return;
        }
        setOpen(true);
      }}
    >
      <IconPhone className="size-4" aria-hidden="true" />
      AI call
    </Button>
  );

  return (
    <>
      {calling ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent>{CALLING_HINT}</TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
      <CandidateAiCallDialog caseUuid={hiringCase.uuid} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** The AI call dialog on its own — the header button, a board card's ⋯ and a table row's ⋯ open it. */
export function CandidateAiCallDialog({
  caseUuid,
  open,
  onOpenChange,
}: {
  caseUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const call = useCandidateAiCallMutation(caseUuid);
  const form = useForm<AiCallInput, unknown, AiCallValues>({
    resolver: zodResolver(aiCallSchema),
    defaultValues: EMPTY_AI_CALL_VALUES,
  });

  // A fresh form each time it opens.
  useEffect(() => {
    if (open) form.reset(EMPTY_AI_CALL_VALUES);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on open only
  }, [open]);

  const pending = call.isPending;

  const submit = form.handleSubmit(async (values) => {
    try {
      const answer = await call.mutateAsync(toAiCallBody(values));
      showSuccessToast(aiCallToastOf(answer));
      onOpenChange(false);
    } catch (error) {
      // A 409's `detail` says why (no consent, opted out, case closed, a call in progress…), as sent.
      showApiErrorToast(error, "Couldn't place the call.");
    }
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="AI call"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={CANCEL_CLASS}
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} className={CONFIRM_CLASS} disabled={pending}>
            {pending ? <Spinner className="size-4" /> : null}
            Call
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-1.5"
        >
          <p className="pb-1.5 text-sm/5 font-medium text-label-secondary">
            Calls go out 8 AM–8 PM in the driver&apos;s time zone. Outside that, it&apos;s scheduled
            for 8 AM.
          </p>
          <EditSelectField
            control={form.control}
            name="purpose"
            label="Purpose"
            options={AI_CALL_PURPOSE_OPTIONS}
            disabled={pending}
          />
          <EditTextareaField
            control={form.control}
            name="instructions"
            label="Anything else to ask?"
            placeholder="Ask if they can start Monday and whether they have hazmat"
            disabled={pending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
