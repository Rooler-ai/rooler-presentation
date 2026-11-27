"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Spinner } from "@/shared/ui/components/spinner";

export interface FormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Sits right after the title — a count badge, a status pill. */
  titleAddon?: ReactNode;
  /**
   * `sm` = the 440px form modal; `md` = the 660px one every file-upload modal
   * uses (Figma 5538:80359); `lg` = the 733px one that holds a table;
   * `xl` = the 880px record view (a load task's dialog, Figma 4890:68348; a
   * board task's two-column one, 5143:80746); `2xl` = the 1200px one (a safety
   * event, 5949:98425).
   */
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
  /** Body — rendered in `p-4` above the footer rule; scrolls when it outgrows the viewport. */
  children: ReactNode;
  /**
   * Footer actions (Cancel / Save), right-aligned. Omitted → no footer band: a
   * view with nothing to confirm closes by "Close", Escape or a press outside.
   */
  footer?: ReactNode;
  /**
   * Keep the modal open when the user presses outside it — for a form whose
   * typed-in values a stray click must not throw away. "Close", Cancel and
   * Escape still close it.
   */
  keepOnOutsidePress?: boolean;
  /**
   * Classes for the body band. By default the body scrolls as one; a view with
   * columns that scroll on their own passes `"flex flex-col overflow-hidden"`
   * and lays the body out itself (`min-h-0 flex-1` on its root).
   */
  bodyClassName?: string;
  /**
   * Classes for the modal itself — a fixed height (`h-[640px]`) for a view that
   * must not resize with its content. The modal never outgrows the window
   * whatever is passed.
   */
  contentClassName?: string;
  /** Classes for the backdrop behind the modal — e.g. to change how it leaves. */
  overlayClassName?: string;
  /**
   * Called before Escape closes the modal; `event.preventDefault()` keeps it
   * open — for a view with an inline editor, whose Escape cancels the edit.
   */
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  /**
   * Called as the modal closes, before focus moves. Radix returns focus only to
   * its own `DialogTrigger`, which a `FormModal` doesn't have — a modal opened
   * by an outside button passes `(e) => { e.preventDefault(); opener.focus() }`
   * so keyboard users land back on that button.
   */
  onCloseAutoFocus?: (event: Event) => void;
}

const SIZE_CLASS = {
  // `sm:max-w-*` outrides the dialog base's own `sm:max-w` — a bare width would be clamped by it.
  sm: "sm:max-w-[440px]",
  md: "sm:max-w-[660px]",
  lg: "sm:max-w-[733px]",
  xl: "sm:max-w-[880px]",
  "2xl": "sm:max-w-[1200px]",
} as const;

/**
 * The design-refresh modal chrome (Figma 3693:67525, 4323:86026, 4334:86142):
 * `rounded-3xl`, three bands — a 54px title row whose dismiss affordance is a red
 * text "Close" instead of the default X, the body, a right-aligned footer (which
 * a view with nothing to confirm leaves out).
 * Body and footer are the caller's; wrap them in a `<form>` from outside via
 * `form=` on the submit button, or put the whole `FormModal` content inside one.
 */
export function FormModal({
  open,
  onOpenChange,
  title,
  titleAddon,
  size = "sm",
  children,
  footer,
  keepOnOutsidePress = false,
  bodyClassName,
  contentClassName,
  overlayClassName,
  onEscapeKeyDown,
  onCloseAutoFocus,
}: FormModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        overlayClassName={overlayClassName}
        onInteractOutside={keepOnOutsidePress ? (event) => event.preventDefault() : undefined}
        onEscapeKeyDown={onEscapeKeyDown}
        onCloseAutoFocus={onCloseAutoFocus}
        className={cn(
          "flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0",
          SIZE_CLASS[size],
          contentClassName,
        )}
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
          <div className="flex min-w-0 items-center gap-2">
            <DialogTitle className="truncate text-xl leading-8 font-medium text-label">
              {title}
            </DialogTitle>
            {titleAddon}
          </div>
          <DialogClose className="shrink-0 cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto p-4",
            footer ? "border-b border-line" : null,
            bodyClassName,
          )}
        >
          {children}
        </div>
        {footer ? (
          <div className="flex shrink-0 items-center justify-end gap-2 p-4">{footer}</div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The standard `footer` for a `FormModal` holding a form: Cancel plus a submit
 * that spins and relabels while the write runs (both disabled meanwhile, so a
 * mid-save press can't double-submit or close). Point `formId` at the body's
 * `<form id>`; a submit-by-click dialog passes `onSubmit` instead.
 */
export function FormModalFooter({
  formId,
  onCancel,
  onSubmit,
  submitLabel = "Save",
  pendingLabel = "Saving…",
  cancelLabel = "Cancel",
  isPending = false,
  submitDisabled = false,
  destructive = false,
}: {
  /** The body form's `id` — the submit button targets it via `form=`. */
  formId?: string;
  onCancel: () => void;
  /** Instead of a form submit — for a dialog that saves on click. */
  onSubmit?: () => void;
  submitLabel?: ReactNode;
  pendingLabel?: ReactNode;
  cancelLabel?: ReactNode;
  isPending?: boolean;
  /** Extra guard beyond `isPending` (nothing picked yet, no changes). */
  submitDisabled?: boolean;
  /** A destructive confirm (withdraw, void) — red submit. */
  destructive?: boolean;
}) {
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 min-w-20 rounded-xl border-line shadow-none"
        disabled={isPending}
        onClick={onCancel}
      >
        {cancelLabel}
      </Button>
      <Button
        type={onSubmit ? "button" : "submit"}
        form={onSubmit ? undefined : formId}
        variant={destructive ? "destructive" : "default"}
        className="h-9 min-w-20 gap-1.5 rounded-xl px-4 shadow-none"
        disabled={isPending || submitDisabled}
        onClick={onSubmit}
      >
        {isPending ? <Spinner className="size-4" /> : null}
        {isPending ? pendingLabel : submitLabel}
      </Button>
    </>
  );
}
