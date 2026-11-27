"use client";

import { useEffect, useId, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { DetailSideCard } from "@/shared/ui/detail-side-card";
import { EditDateField, EditTextareaField } from "@/shared/ui/edit-fields";
import { FormModal, FormModalFooter } from "@/shared/ui/form-modal";
import { IconCheck, IconEdit02 } from "@/shared/ui/icons";
import { TruncatedText } from "@/shared/ui/truncated-text";

import { formatLongDate, todayIso } from "../../lib/dates";
import { SafetyInlineError } from "../safety-inline-error";
import { safetyPanelButtonClass } from "./safety-main-panels";

/*
 * The Next action card of a Safety record's rail (inspection 5985:72530; the
 * claim page's card, lifted here so both read the same): what to do next and
 * by when — set by hand (Mark done applies) or worked out by the server from
 * the record's deadlines (then the ✎ sets your own). The page owns the write:
 * it maps the card's `onDone` / the dialog's `onSubmit` onto its PATCH.
 */

export interface SafetyNextActionView {
  /** The day, `yyyy-mm-dd`; null for a step without one. */
  date: string | null;
  text: string;
  /** Where a worked-out action comes from ("The repairs' sign-by date"); none for one set by hand. */
  sub?: string | null;
  /** Set by hand: Mark done applies. A worked-out one offers only the ✎. */
  manual: boolean;
  /** The day is past: the date reads red. */
  late?: boolean;
}

export function SafetyNextActionCard({
  action,
  canUpdate,
  busy = false,
  onEdit,
  onDone,
  emptyText = "Nothing to do.",
}: {
  action: SafetyNextActionView | null;
  /** The viewer may change it: the ✎ and Mark done show. */
  canUpdate: boolean;
  /** A write is on its way: Mark done waits. */
  busy?: boolean;
  /** The ✎: change the hand-set action, or set one over a worked-out one. */
  onEdit: () => void;
  /** Mark done — the page clears the hand-set date and text. */
  onDone: () => void;
  emptyText?: string;
}) {
  const editLabel = action?.manual ? "Change the next action" : "Set the next action";
  return (
    <DetailSideCard
      title="Next action"
      divider={false}
      contentClassName="gap-2.5"
      action={
        canUpdate ? (
          <button
            type="button"
            aria-label={editLabel}
            title={editLabel}
            onClick={onEdit}
            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-primary outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <IconEdit02 className="size-5" aria-hidden />
          </button>
        ) : null
      }
    >
      {action ? (
        <>
          {/* The frame (5985:72530): what to do in bold, the day under it. */}
          <div className="flex flex-col gap-0.5">
            <TruncatedText lines={3} className="text-sm/5 font-semibold text-label">
              {action.text}
            </TruncatedText>
            {action.date ? (
              <span
                className={cn(
                  "text-sm/5 font-medium",
                  action.late ? "text-accent-red" : "text-label-secondary",
                )}
              >
                {formatLongDate(action.date)}
                {action.late ? " · late" : ""}
              </span>
            ) : null}
            {action.sub ? (
              <TruncatedText className="text-xs/4 font-medium text-label-tertiary">
                {action.sub}
              </TruncatedText>
            ) : null}
          </div>
          {canUpdate && action.manual ? (
            <Button
              type="button"
              variant="outline"
              className={cn(safetyPanelButtonClass, "self-start")}
              disabled={busy}
              onClick={onDone}
            >
              <IconCheck aria-hidden />
              Mark done
            </Button>
          ) : null}
        </>
      ) : (
        <p className="text-sm/5 font-medium text-label-tertiary">{emptyText}</p>
      )}
    </DetailSideCard>
  );
}

/** The record's own limit on the text — the dispute's backend takes 255, the inspection's more. */
const DEFAULT_TEXT_MAX_LENGTH = 500;

const nextActionSchema = (textMaxLength: number) =>
  z.object({
    date: z.string().min(1, "Pick a day"),
    text: z.string().max(textMaxLength, `Keep it under ${textMaxLength} characters`),
  });

export type SafetyNextActionValues = z.infer<ReturnType<typeof nextActionSchema>>;

/**
 * The ✎'s dialog: the day and what to do. Opens on the hand-set action to
 * change it, or on today with an empty text to schedule one. `error` is the
 * server's 422 sentence, shown inline under the fields.
 */
export function SafetyNextActionDialog({
  open,
  onOpenChange,
  initial,
  onSubmit,
  isPending = false,
  error = null,
  textMaxLength = DEFAULT_TEXT_MAX_LENGTH,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The hand-set action to change; null to schedule a new one. */
  initial: { date: string | null; text: string | null } | null;
  /** The trimmed values; an empty text comes through as "". */
  onSubmit: (values: SafetyNextActionValues) => void;
  isPending?: boolean;
  error?: string | null;
  /** The backend's limit on the text (`max_length` of the record's update schema); 500 unless told. */
  textMaxLength?: number;
}) {
  const formId = useId();
  const schema = useMemo(() => nextActionSchema(textMaxLength), [textMaxLength]);
  const form = useForm<SafetyNextActionValues>({
    resolver: zodResolver(schema),
    defaultValues: { date: "", text: "" },
  });
  // Reset on open from the primitives, not the object: a refetch mid-edit
  // must not wipe what's typed.
  const initialDate = initial?.date ?? null;
  const initialText = initial?.text ?? null;
  useEffect(() => {
    if (open)
      form.reset({ date: initialDate?.slice(0, 10) || todayIso(), text: initialText ?? "" });
  }, [open, initialDate, initialText, form]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => onSubmit({ date: values.date, text: values.text.trim() }))(
      event,
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
      title={initial ? "Change the next action" : "Schedule a follow-up"}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <EditDateField control={form.control} name="date" label="Follow up on" required />
          <EditTextareaField
            control={form.control}
            name="text"
            label="What to do"
            placeholder="Call the shop about the brake…"
          />
          <SafetyInlineError>{error}</SafetyInlineError>
        </form>
      </Form>
    </FormModal>
  );
}
