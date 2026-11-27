"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Textarea } from "@/shared/ui/components/textarea";
import { TruncatedText } from "@/shared/ui/truncated-text";

/** The backend's limit for an accounting note on a payout grid (drivers' and employees'). */
export const PAYOUT_NOTE_MAX_LENGTH = 2000;

export const payoutNoteSchema = z.object({
  note: z
    .string()
    .max(PAYOUT_NOTE_MAX_LENGTH, `A note can be at most ${PAYOUT_NOTE_MAX_LENGTH} characters`),
});

export type PayoutNoteValues = z.infer<typeof payoutNoteSchema>;

/** What the save sends: the trimmed text, or `null` — an empty note clears it. */
export const payoutNoteToSave = (values: PayoutNoteValues): string | null =>
  values.note.trim() || null;

export interface PayoutNoteCellProps {
  /** Who the note is about, for the editor's label and the button's name. */
  name: string;
  note: string | null | undefined;
  /** The viewer may change the note. Without it the note is plain text. */
  canEdit: boolean;
  /**
   * Save the note (`null` clears it) and say whether it was saved: `false`
   * keeps the editor open with the text — the caller's mutation has said what
   * went wrong.
   */
  onSave: (note: string | null) => Promise<boolean>;
  /** What the note is for, as the editor's placeholder. */
  placeholder?: string;
}

/**
 * The accounting note of a payout-grid row ("pays by Zelle"). With the
 * permission the cell is a button that opens a small editor on the spot;
 * saving an empty note clears it.
 */
export function PayoutNoteCell({
  name,
  note,
  canEdit,
  onSave,
  placeholder = "How this person is paid, what to check…",
}: PayoutNoteCellProps) {
  const [open, setOpen] = useState(false);
  const text = note?.trim() ?? "";

  if (!canEdit) {
    return text ? (
      <TruncatedText lines={2} className="text-label">
        {text}
      </TruncatedText>
    ) : (
      <span className="text-label-tertiary">—</span>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={text ? `Edit the note for ${name}` : `Add a note for ${name}`}
          title={text || undefined}
          className="-mx-2 -my-1 block w-[calc(100%+1rem)] cursor-pointer rounded-md px-2 py-1 text-left outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          {text ? (
            <span className="line-clamp-2 text-label">{text}</span>
          ) : (
            // Shown on the row being pointed at (or tabbed to, or edited): a column of
            // "Add note" on every row reads as noise.
            <span className="text-label-tertiary opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 in-data-[state=open]:opacity-100">
              Add note
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] p-3">
        {/* Mounted with the popover, so every opening starts from the saved note. */}
        <PayoutNoteForm
          name={name}
          note={text}
          placeholder={placeholder}
          onSave={onSave}
          onDone={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

function PayoutNoteForm({
  name,
  note,
  placeholder,
  onSave,
  onDone,
}: {
  name: string;
  note: string;
  placeholder: string;
  onSave: (note: string | null) => Promise<boolean>;
  onDone: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const form = useForm<PayoutNoteValues>({
    resolver: zodResolver(payoutNoteSchema),
    defaultValues: { note },
    mode: "onChange",
  });
  const length = form.watch("note").length;

  const onSubmit = async (values: PayoutNoteValues) => {
    const next = payoutNoteToSave(values);
    if ((next ?? "") === note) {
      onDone();
      return;
    }
    setSaving(true);
    const saved = await onSave(next);
    setSaving(false);
    if (saved) onDone();
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-2">
        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-sm font-medium text-label">
                Accounting note · {name}
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  autoFocus
                  rows={4}
                  placeholder={placeholder}
                  className="max-h-[240px] resize-y"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex items-center gap-2">
          <span className="mr-auto text-xs text-label-tertiary tabular-nums">
            {length} / {PAYOUT_NOTE_MAX_LENGTH}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
        <p className="text-xs text-label-tertiary">Save an empty note to clear it.</p>
      </form>
    </Form>
  );
}
