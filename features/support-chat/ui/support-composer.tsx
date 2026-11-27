"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

import { cn } from "@/shared/lib/cn";
import { IconAttachment01, IconSend01 } from "@/shared/ui/icons";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useSupportAttachments } from "../hooks/use-support-attachments";
import { withAttachments } from "../model/support-attachments";
import { ComposerAttachments } from "./support-attachments";

/** The SDK sends text only; past this the textarea scrolls instead of growing. */
const MAX_HEIGHT_PX = 140;

export interface SupportComposerProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /**
   * `"always"` focuses the box when it appears; `"with-keyboard"` only where typing
   * needs no on-screen keyboard — on a phone focus would raise one over the thread.
   */
  autoFocus?: "always" | "with-keyboard";
}

/**
 * A touch device, where the keyboard is on the screen and has no Shift+Enter:
 * read when it matters (a tablet gains and loses a keyboard), not once.
 */
const typesOnScreen = () =>
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/**
 * Whether a key press sends the message: Enter on its own, outside an IME
 * composition (there Enter picks a candidate), and not on a touch keyboard
 * (no Shift+Enter to break a line with). Pure, for tests.
 */
export const isSendKey = (
  event: { key: string; shiftKey: boolean; isComposing: boolean },
  touchKeyboard: boolean,
): boolean => event.key === "Enter" && !event.shiftKey && !event.isComposing && !touchKeyboard;

/**
 * Enter sends, Shift+Enter breaks the line; the box grows with its text. On a
 * touch keyboard Enter breaks the line and the button sends.
 *
 * Files — the paperclip, or pasted straight in (a screenshot) — upload as they
 * are picked and sit above the text; `onSend` gets the message with their
 * links already written into it (`withAttachments`). A message may be files
 * alone, and waits for an upload that is still running.
 */
export function SupportComposer({
  onSend,
  disabled,
  placeholder = "Write a message…",
  autoFocus,
}: SupportComposerProps) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const attachments = useSupportAttachments();
  const canSend =
    (text.trim().length > 0 || attachments.ready.length > 0) &&
    !attachments.isUploading &&
    !disabled;

  // What the picker refused — too many files, one too large, a type it does not take.
  const { errors: refusals, clearErrors: clearRefusals } = attachments;
  useEffect(() => {
    if (refusals.length === 0) return;
    for (const refusal of new Set(refusals)) showErrorToast(refusal);
    clearRefusals();
  }, [refusals, clearRefusals]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [text]);

  useEffect(() => {
    if (autoFocus === "always" || (autoFocus === "with-keyboard" && !typesOnScreen())) {
      ref.current?.focus();
    }
  }, [autoFocus]);

  const submit = () => {
    if (!canSend) return;
    onSend(withAttachments(text, attachments.ready));
    setText("");
    attachments.clear();
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.files);
    if (files.length === 0) return;
    // A pasted screenshot is a file to send, not text to insert.
    event.preventDefault();
    attachments.add(files);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isSendKey(event.nativeEvent, typesOnScreen())) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form
      className="border-t border-line bg-surface p-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="rounded-2xl border border-line bg-surface px-2 py-2 transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
        <ComposerAttachments items={attachments.items} onRemove={attachments.remove} />
        <div className="flex items-end gap-1">
          <input {...attachments.getInputProps()} className="hidden" tabIndex={-1} aria-hidden />
          <button
            type="button"
            onClick={attachments.openFileDialog}
            disabled={disabled}
            aria-label="Attach files"
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
          >
            <IconAttachment01 className="size-4.5" aria-hidden />
          </button>
          <textarea
            ref={ref}
            rows={1}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            placeholder={placeholder}
            aria-label="Message"
            className="max-h-[140px] min-h-6 flex-1 resize-none bg-transparent px-1 py-1 text-sm text-label outline-none placeholder:text-label-secondary"
          />
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full transition-colors",
              canSend
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-surface-secondary text-label-tertiary",
            )}
          >
            <IconSend01 className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      {/* A touch keyboard has neither shortcut. */}
      <p className="mt-1.5 px-1 text-[11px] text-label-secondary pointer-coarse:hidden">
        Enter to send · Shift + Enter for a new line
      </p>
    </form>
  );
}
