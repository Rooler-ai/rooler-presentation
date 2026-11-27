"use client";

import type { ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowRight } from "@/shared/ui/icons";

/**
 * The grey 848px card of a create page's Auto / Manual tab (Figma 2602:50371
 * create-claim, 2144:175495 create-load). Its horizontal padding sets the field
 * column — 120px a side, a 608px column — and collapses below `lg` so the card
 * still works on a narrow screen.
 *
 * The card takes the height between the page header and the footer and scrolls
 * inside itself, so a form longer than the viewport never pushes the footer's
 * buttons off the bottom of the page. Lay its children out with `w-full`: the
 * card is `items-start` so the tab switcher keeps its own width.
 */
export function CreatePageCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface-card">
      <div className="flex min-h-0 flex-1 flex-col items-start gap-4 overflow-y-auto px-8 py-6 lg:px-[120px]">
        {children}
      </div>
    </div>
  );
}

export interface CreatePageFooterProps {
  /** Label of the primary button — e.g. "Next" on Auto, "Create" on Manual. */
  submitLabel: string;
  /** Trailing arrow, as the Auto tab's "Next →" draws it. */
  withArrow?: boolean;
  disabled: boolean;
  isSubmitting: boolean;
  /** Omit to leave the row with the primary button alone. */
  onCancel?: () => void;
}

/**
 * Cancel + primary row under the card, right-aligned (Figma 2602:50323). The
 * primary is a plain `type="submit"`, so the footer belongs inside the tab's
 * `<form>`.
 */
export function CreatePageFooter({
  submitLabel,
  withArrow = false,
  disabled,
  isSubmitting,
  onCancel,
}: CreatePageFooterProps) {
  return (
    <div className="flex w-full shrink-0 items-center justify-end gap-2 py-4">
      {onCancel ? (
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
          className="h-9 w-[120px] cursor-pointer rounded-xl border-line shadow-none"
        >
          Cancel
        </Button>
      ) : null}
      <Button
        type="submit"
        disabled={disabled}
        className="h-9 w-[120px] cursor-pointer gap-1.5 rounded-xl shadow-none"
      >
        {isSubmitting ? (
          <Spinner className="size-4" />
        ) : (
          <>
            {submitLabel}
            {withArrow ? <IconArrowNarrowRight className="size-4" aria-hidden="true" /> : null}
          </>
        )}
      </Button>
    </div>
  );
}
