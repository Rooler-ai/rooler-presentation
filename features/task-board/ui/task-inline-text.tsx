"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import ReactMarkdown from "react-markdown";

import { Button } from "@/shared/ui/components/button";
import { Textarea } from "@/shared/ui/components/textarea";

/** The API's limit on a title. */
const MAX_TITLE_LENGTH = 255;

/* A field of the card's text block (Figma 5143:80987): a white box with its
   label over the value — the same frame whether it shows the text or is being
   typed in, so nothing moves between the two. */
const fieldBoxClass = "flex w-full flex-col rounded-[14px] border bg-surface px-3 text-left";
/* The title's box is one 50px line; the description's a 110px block. Both grow
   with their text. */
const titleBoxClass = `${fieldBoxClass} min-h-[50px] pt-1 pb-2`;
const descriptionBoxClass = `${fieldBoxClass} min-h-[110px] pt-2 pb-3`;
const fieldLabelClass = "text-xs/[18px] font-medium text-label-secondary";
/* The value line — the text shown and the text typed. */
const fieldValueClass = "text-sm/5 font-medium wrap-break-word text-label";
const fieldEmptyClass = "text-sm/5 font-medium text-label-tertiary";

/* Markdown as the description renders it. */
const descriptionClass = `${fieldValueClass} [&_a]:text-primary [&_a]:underline [&_code]:rounded [&_code]:bg-surface-tertiary [&_code]:px-1 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:list-disc [&_ol]:mt-1 [&_ol]:pl-5 [&_ol>li]:list-decimal [&_p+p]:mt-2 [&_strong]:font-semibold [&_ul]:mt-1 [&_ul]:pl-5`;

/** A task's description (markdown) as the card's dialog renders it — read-only, for a List row's panel. */
export function TaskDescriptionMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className={descriptionClass}>
      <ReactMarkdown>{markdown}</ReactMarkdown>
    </div>
  );
}

/* A box that turns into its editor on a press: its border says so on hover. */
const pressToEditClass =
  "cursor-text border-line hover:border-primary-disabled focus-visible:border-primary focus-visible:outline-none";

/* The box of an open editor wears the focus — its primary border alone. The
   stock 3px glow would be cut off by the column that scrolls around it. */
const editingBoxClass = "border-primary";

/* The textarea inside a box: the box is its frame. */
const bareTextareaClass =
  "min-h-0 resize-none rounded-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0";

/* The description's Save / Cancel fade in with a hair of zoom — the dialog's
   own motion, smaller — as the editor opens. */
const swapInClass =
  "animate-in fade-in-0 zoom-in-98 duration-200 ease-out motion-reduce:animate-none";

/* A press on the box around an editor, not in it, leaves the caret where it is
   — it would blur the editor, which for the title saves and closes it. */
const keepEditorFocus = (event: MouseEvent<HTMLElement>) => {
  if (!(event.target instanceof HTMLTextAreaElement)) event.preventDefault();
};

export interface InlineTitleProps {
  value: string;
  /** `task:update`. Without it the title is plain text. */
  canEdit: boolean;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  /** Called with a new, non-empty title — never with the same one. */
  onSave: (title: string) => void;
}

/**
 * The card's title, edited where it stands: press it, type, Enter (or a press
 * elsewhere) saves, Escape puts the old one back. An empty title is not saved.
 */
export function InlineTitle({
  value,
  canEdit,
  editing,
  onEditingChange,
  onSave,
}: InlineTitleProps) {
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // The caret starts at the end of the title, not before it.
  useEffect(() => {
    if (!editing) return;
    const input = inputRef.current;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, [editing]);

  if (!canEdit) {
    return (
      <div className={`${titleBoxClass} border-line`}>
        <span className={fieldLabelClass}>Title</span>
        <h3 className={fieldValueClass}>{value}</h3>
      </div>
    );
  }

  const commit = () => {
    const next = draft.trim();
    onEditingChange(false);
    if (next && next !== value) onSave(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter saves — a title is one line. Escape is the dialog's (see `TaskDialog`).
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      commit();
    }
  };

  if (editing) {
    return (
      <label onMouseDown={keepEditorFocus} className={`${titleBoxClass} ${editingBoxClass}`}>
        <span className={fieldLabelClass}>Title</span>
        <Textarea
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={commit}
          maxLength={MAX_TITLE_LENGTH}
          rows={1}
          className={`field-sizing-content ${bareTextareaClass} ${fieldValueClass}`}
        />
      </label>
    );
  }

  return (
    <h3>
      <button
        type="button"
        aria-label={`${value}. Edit title`}
        onClick={() => {
          setDraft(value);
          onEditingChange(true);
        }}
        className={`${titleBoxClass} ${pressToEditClass}`}
      >
        <span className={fieldLabelClass}>Title</span>
        <span className={fieldValueClass}>{value}</span>
      </button>
    </h3>
  );
}

export interface InlineDescriptionProps {
  /** Markdown; `null` / empty = none. */
  value: string | null | undefined;
  /** `task:update`. Without it the description is only shown. */
  canEdit: boolean;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  /** Called with the new text (`""` clears it) — never with the same one. */
  onSave: (description: string) => void;
}

/**
 * The card's description, edited where it stands: press its box (or the empty
 * box's "Add a description") to get its markdown to type in, with Save and
 * Cancel under it.
 * ⌘/Ctrl+Enter saves too; Escape cancels. A press elsewhere does neither — a
 * paragraph in progress is not saved or dropped by accident. A link in the
 * rendered text still opens as a link.
 */
export function InlineDescription({
  value,
  canEdit,
  editing,
  onEditingChange,
  onSave,
}: InlineDescriptionProps) {
  const current = value?.trim() ?? "";
  const [draft, setDraft] = useState(current);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) return;
    const input = inputRef.current;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, [editing]);

  const startEditing = () => {
    setDraft(current);
    onEditingChange(true);
  };

  const save = () => {
    const next = draft.trim();
    onEditingChange(false);
    if (next !== current) onSave(next);
  };

  const label = <span className={fieldLabelClass}>Description</span>;

  if (editing) {
    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        save();
      }
    };
    return (
      <div className="flex flex-col gap-2">
        <label
          onMouseDown={keepEditorFocus}
          className={`${descriptionBoxClass} ${editingBoxClass}`}
        >
          {label}
          <Textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Describe the task. Markdown works: **bold**, - lists, [links](https://…)"
            className={`field-sizing-content max-h-96 flex-1 ${bareTextareaClass} ${fieldValueClass} placeholder:text-label-tertiary`}
          />
        </label>
        <div className={`flex items-center gap-2 ${swapInClass}`}>
          <Button type="button" className="h-8 rounded-[10px] px-3 shadow-none" onClick={save}>
            Save
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-[10px] border-line px-3 shadow-none"
            onClick={() => onEditingChange(false)}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  if (!current) {
    return canEdit ? (
      <button
        type="button"
        onClick={startEditing}
        className={`${descriptionBoxClass} ${pressToEditClass}`}
      >
        {label}
        <span className={fieldEmptyClass}>Add a description</span>
      </button>
    ) : (
      <div className={`${descriptionBoxClass} border-line`}>
        {label}
        <p className={fieldEmptyClass}>No description</p>
      </div>
    );
  }

  const markdown = (
    <div className={descriptionClass}>
      <ReactMarkdown>{current}</ReactMarkdown>
    </div>
  );
  if (!canEdit) {
    return (
      <div className={`${descriptionBoxClass} border-line`}>
        {label}
        {markdown}
      </div>
    );
  }

  // A link in the text opens; a press anywhere else starts the edit.
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest("a")) return;
    startEditing();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      startEditing();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Edit description"
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`${descriptionBoxClass} ${pressToEditClass}`}
    >
      {label}
      {markdown}
    </div>
  );
}
