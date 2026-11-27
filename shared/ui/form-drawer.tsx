"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/shared/ui/components/sheet";

export interface FormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Scrolling body, `p-4`. */
  children: ReactNode;
  /**
   * Footer actions (Cancel / Create), right-aligned above a top rule. Omitted →
   * no footer band: a read-only view closes by "Close", Escape or a press outside.
   */
  footer?: ReactNode;
  /** Sits right after the title — a status pill, a count badge. */
  titleAddon?: ReactNode;
  /** `sm` = the 440px form drawer; `md` = a 600px one for a read-only record with figures. */
  size?: "sm" | "md";
}

// `sm:max-w-*` outrides the sheet variant's own `sm:max-w-sm`.
const SIZE_CLASS = { sm: "sm:max-w-[440px]", md: "sm:max-w-[600px]" } as const;

/**
 * The design-refresh create / edit drawer (Figma 4323:84595): a 440px sheet from
 * the right with the same chrome as {@link FormModal} — 54px title row with a red
 * text "Close", a scrolling body, a pinned footer. Use it for a form too long for
 * a modal; a short one belongs in `FormModal`. Without a `footer` it is a
 * read-only record view (`size="md"` gives its figures room).
 */
export function FormDrawer({
  open,
  onOpenChange,
  title,
  children,
  footer,
  titleAddon,
  size = "sm",
}: FormDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className={cn("flex w-full flex-col gap-0 border-line bg-surface p-0", SIZE_CLASS[size])}
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
          <div className="flex min-w-0 items-center gap-2">
            <SheetTitle className="truncate text-xl leading-8 font-medium text-label">
              {title}
            </SheetTitle>
            {titleAddon}
          </div>
          <SheetClose className="shrink-0 cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </SheetClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        {footer ? (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 py-3">
            {footer}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
