"use client";

import { useRef, useState } from "react";

import { Input } from "@/shared/ui/components/input";
import { IconEdit02 } from "@/shared/ui/icons";

export interface InlineNoteCellProps {
  note: string | null | undefined;
  /** The viewer may change the note here. Without it the note is plain text. */
  canEdit: boolean;
  /** Save the note (`null` clears it) and say whether it was saved — `false` keeps the input open. */
  onSave: (note: string | null) => Promise<boolean>;
  /** The input's name for assistive technology, e.g. "Run note". */
  ariaLabel?: string;
  placeholder?: string;
}

/**
 * A short note in a table cell, edited in place: the whole cell is the button —
 * the note (or "—") with a pen — and a click anywhere in it turns the cell into
 * an input; Enter or clicking away saves, Escape cancels. Clicks and keys stay
 * in the cell, so a row that opens on click does not open from here.
 */
export function InlineNoteCell({
  note,
  canEdit,
  onSave,
  ariaLabel = "Note",
  placeholder = "Add a note",
}: InlineNoteCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  // Enter saves and then blurs the input — the ref keeps that from saving twice.
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const current = note ?? null;

  const save = async () => {
    if (savingRef.current) return;
    const next = draft.trim() || null;
    if (next === current) {
      setEditing(false);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    const saved = await onSave(next);
    savingRef.current = false;
    setSaving(false);
    // On failure the cell stays open so the typed note isn't lost.
    if (saved) setEditing(false);
  };

  if (editing) {
    return (
      <Input
        autoFocus
        value={draft}
        disabled={saving}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") void save();
          if (event.key === "Escape") setEditing(false);
        }}
        onBlur={() => void save()}
        className="h-8 rounded-lg text-sm"
      />
    );
  }

  if (!canEdit) {
    return (
      <span
        className="block min-w-0 truncate text-sm text-label-secondary"
        title={current ?? undefined}
      >
        {current || "—"}
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-label={current ? `Edit the note: ${current}` : "Add a note"}
      title={current ?? undefined}
      onClick={(event) => {
        event.stopPropagation();
        setDraft(current ?? "");
        setEditing(true);
      }}
      className="group/note -mx-1.5 flex w-[calc(100%+0.75rem)] min-w-0 cursor-text items-center gap-1 rounded-md px-1.5 py-1 text-left outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-primary/30"
    >
      <span className="block min-w-0 flex-1 truncate text-sm text-label-secondary">
        {current || "—"}
      </span>
      <IconEdit02
        className="size-4 shrink-0 text-label-tertiary group-hover/note:text-label"
        aria-hidden
      />
    </button>
  );
}
