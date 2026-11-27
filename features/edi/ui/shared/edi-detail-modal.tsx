"use client";

import type { ReactNode } from "react";

import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";

export interface EdiDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Left of the title — a mark or avatar for the record. */
  titleLeading?: ReactNode;
  /** Right of the title, before Close — a status pill. */
  titleAdornment?: ReactNode;
  /** Right-aligned actions in the footer. Omit for a body-only modal. */
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * The EDI detail modal (Figma 3446:43922): 880px, 24px radius, a 54px title bar
 * with the red Close, a scrolling body and a pinned footer.
 *
 * Three of `DialogContent`'s own classes have to be overridden and each wins on
 * its own: the width cap must be a `sm:` utility (it ships `sm:max-w-100`),
 * while `display` and `overflow` need `!` — Tailwind emits its `grid` and
 * `overflow-y-auto` after ours whatever order they are written in, and a grid
 * body would not scroll under the pinned header and footer.
 *
 * `data-print-region` marks the sheet as the only thing a print should carry —
 * see the `@media print` block in `globals.css`.
 */
export function EdiDetailModal({
  open,
  onOpenChange,
  title,
  titleLeading,
  titleAdornment,
  footer,
  children,
}: EdiDetailModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-print-region
        className="flex! max-h-[90vh] w-[880px] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden! rounded-3xl border-line p-0 sm:max-w-[calc(100vw-2rem)]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            {titleLeading}
            <DialogTitle className="truncate text-xl/8 font-medium text-label">{title}</DialogTitle>
            {titleAdornment}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="shrink-0 cursor-pointer text-base font-medium text-status-red hover:opacity-80"
          >
            Close
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="flex flex-col gap-2">{children}</div>
        </div>

        {footer ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line p-4 print:hidden">
            {footer}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
