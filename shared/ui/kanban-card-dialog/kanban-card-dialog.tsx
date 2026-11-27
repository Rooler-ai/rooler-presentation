"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Spinner } from "@/shared/ui/components/spinner";

import { FormModal } from "../form-modal";
import { IconDotsHorizontal } from "../icons";
import { KANBAN_CARD_DIALOG_MOTION, KANBAN_CARD_DIALOG_OVERLAY_MOTION } from "./dialog-motion";

/** A field in the properties rail — a select, a date (Figma 5143:80937). */
export const kanbanCardDialogRailFieldClass =
  "h-8 w-full rounded-xl border-line bg-surface px-2 text-sm font-medium text-label-secondary shadow-none";

/* A value that opens a picker: the same content, with a hover wash to say it
   can be changed. Pulled out by its padding so its text lines up with the
   plain values above and below. */
export const kanbanCardDialogEditableValueClass =
  "-mx-1.5 -my-1 flex max-w-[calc(100%+0.75rem)] min-w-0 cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-1 text-left hover:bg-surface-tertiary focus-visible:bg-surface-tertiary focus-visible:outline-none data-[state=open]:bg-surface-tertiary";

export interface KanbanCardDialogProps {
  open: boolean;
  /** "Close", Cancel, Escape and a press outside. */
  onClose: () => void;
  /** Names the dialog — the card's number, or what it is. */
  title: string;
  /** Chips right after the title (who sees it, archived). */
  titleAddon?: ReactNode;
  /**
   * The footer's "…" menu — the `DropdownMenuItem`s it holds. Omitted → no "…",
   * only Cancel.
   */
  menu?: ReactNode;
  /**
   * The card is on screen: the body lays out its own scrolling columns
   * (`KanbanCardDialogLayout`). `false` while it loads or failed — the body then
   * holds a spinner or an error and scrolls as one.
   */
  loaded: boolean;
  /** Keep it open on a press outside — while text is being typed. */
  keepOnOutsidePress?: boolean;
  /** Before Escape closes it; `preventDefault()` keeps it open (an inline editor's own Escape). */
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  /** `xl` = the 880px board card; `2xl` = the 1200px record (a safety event, Figma 5949:98425). */
  size?: "xl" | "2xl";
  children: ReactNode;
}

/**
 * A board card's dialog (Figma 5143:80746, the company task board's): the
 * 880px, 640px-high record view — the title row, the body (lay it out with
 * `KanbanCardDialogLayout`: the card's text, what it holds and its Comments /
 * Activity on the left, the properties rail on the right) and a footer with
 * the "…" menu on the left and Cancel on the right. One height whatever the
 * card holds — a short card does not shrink it, a long one scrolls inside it —
 * from the first frame, so it does not jump when the card loads. It opens with
 * the boards' dialog motion.
 */
export function KanbanCardDialog({
  open,
  onClose,
  title,
  titleAddon,
  menu,
  loaded,
  keepOnOutsidePress = false,
  onEscapeKeyDown,
  size = "xl",
  children,
}: KanbanCardDialogProps) {
  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={title}
      titleAddon={titleAddon}
      // The "…" on the left, Cancel on the right (Figma 5143:80816).
      footer={
        <>
          {menu ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="More actions"
                  className="mr-auto flex h-9 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface px-3 text-label hover:bg-surface-tertiary data-[state=open]:bg-surface-tertiary"
                >
                  <IconDotsHorizontal className="size-4" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
                {menu}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          <Button type="button" variant="outline" className="h-9 w-25 rounded-xl" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
      size={size}
      contentClassName={`h-[640px] ${KANBAN_CARD_DIALOG_MOTION}`}
      overlayClassName={KANBAN_CARD_DIALOG_OVERLAY_MOTION}
      // The main column scrolls on its own (`KanbanCardDialogLayout`), so the body must not.
      bodyClassName={loaded ? "flex flex-col overflow-hidden" : undefined}
      keepOnOutsidePress={keepOnOutsidePress}
      onEscapeKeyDown={onEscapeKeyDown}
    >
      {children}
    </FormModal>
  );
}

/** The dialog's body while the card loads. */
export function KanbanCardDialogSpinner() {
  return (
    <div className="flex justify-center py-10">
      <Spinner className="size-6 text-label-tertiary" />
    </div>
  );
}

export interface KanbanCardDialogLayoutProps {
  /** The main column, top to bottom: the text block, any section, the Comments / Activity card. */
  children: ReactNode;
  /** The properties rail — one or more `KanbanCardDialogRailSection`s. */
  rail: ReactNode;
}

/**
 * The card laid out like an issue tracker's. The dialog's body does not scroll:
 * from `md` up the main column scrolls on its own and the properties stay
 * beside it (282px). Below `md` the two stack and scroll as one.
 */
export function KanbanCardDialogLayout({ children, rail }: KanbanCardDialogLayoutProps) {
  return (
    <div className="grid min-h-0 flex-1 gap-2 overflow-y-auto md:grid-cols-[minmax(0,1fr)_282px] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden">
      {/* Its blocks keep their height (`*:shrink-0`): a column that scrolls must
          never squeeze what is in it. */}
      <div className="flex min-w-0 flex-col gap-2 *:shrink-0 md:min-h-0 md:overflow-y-auto">
        {children}
      </div>

      {/* Scrolls on its own only where the window is too short to hold it. */}
      <div className="min-w-0 md:min-h-0 md:overflow-x-hidden md:overflow-y-auto">
        {/* As tall as the body at the least (Figma 5143:80771), its parts parted by a rule. */}
        <aside className="flex min-h-full flex-col divide-y divide-line rounded-2xl border border-line bg-surface-secondary">
          {rail}
        </aside>
      </div>
    </div>
  );
}

/** A part of the properties rail; `grow` on the last one fills the rail to its foot. */
export function KanbanCardDialogRailSection({
  children,
  grow = false,
}: {
  children: ReactNode;
  grow?: boolean;
}) {
  return <div className={cn("flex flex-col gap-1.5 p-3", grow && "flex-1")}>{children}</div>;
}

/* A row of the properties rail (Figma 5143:80851): the name on the left, the
   value in a 140px slot at the right edge. `top` keeps the name on the value's
   first line when the value runs to several. */
export function KanbanCardDialogProperty({
  label,
  children,
  top,
}: {
  label: string;
  children: ReactNode;
  top?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-h-8 items-center justify-between gap-2 text-sm/5 font-medium",
        top && "items-start",
      )}
    >
      <span className={cn("min-w-0 text-label-tertiary", top && "py-1.5")}>{label}</span>
      <div className="flex min-h-8 w-[140px] shrink-0 flex-col justify-center text-label">
        {children}
      </div>
    </div>
  );
}

/** The card's text in one grey block, each in a field of its own (Figma 5143:80987). */
export function KanbanCardDialogTextBlock({ children }: { children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface-secondary p-3">
      {children}
    </section>
  );
}

/**
 * A read-only field of the text block: a white box with its label over the
 * value — the frame the task board's editable title and description wear.
 */
export function KanbanCardDialogField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[50px] w-full min-w-0 flex-col rounded-[14px] border border-line bg-surface px-3 pt-1 pb-2 text-left">
      <span className="text-xs/[18px] font-medium text-label-secondary">{label}</span>
      <div className="text-sm/5 font-medium wrap-break-word text-label">{children}</div>
    </div>
  );
}

/** A white card in the main column — what the card holds, between its text and its Comments / Activity. */
export function KanbanCardDialogSection({
  title,
  children,
}: {
  /** A small heading over it. */
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
      {title ? <h3 className="text-xs/[18px] font-medium text-label-secondary">{title}</h3> : null}
      {children}
    </section>
  );
}
