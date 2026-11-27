"use client";

import type { MouseEvent } from "react";

import { WarningCardText, warningCardClass } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";
import { FormModal, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconArrowNarrowRight } from "@/shared/ui/icons";

import { warningOpensDocuments, type DriverWarning } from "../../../lib/qualification";

export type DriverWarningsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `driverWarningsOf(driver.qualification)` — most urgent first. */
  warnings: DriverWarning[];
  /** The driver's Documents tab (`?tab=documents`); null when the member can't see it. */
  documentsHref: string | null;
  /** Where focus goes on close (`FormModal.onCloseAutoFocus`) — the banner that opened it. */
  onCloseAutoFocus?: (event: Event) => void;
};

/** A plain left click follows the link here; a modified one opens a new tab and leaves the dialog be. */
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * The driver page's "Warning" dialog (Figma 6982:125766), opened from the
 * warnings banner: every warning as a tinted card, most urgent first, with an
 * arrow to the page that fixes it where there is one (`warningOpensDocuments`).
 * Following an arrow closes the dialog (it may stay on this page, on another
 * tab). A detail runs to three lines here — the dialog is the place to read it all.
 */
export function DriverWarningsDialog({
  open,
  onOpenChange,
  warnings,
  documentsHref,
  onCloseAutoFocus,
}: DriverWarningsDialogProps) {
  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Warning"
      size="xl"
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <ul className="flex flex-col gap-1.5">
        {warnings.map((warning) => {
          const href = warningOpensDocuments(warning) ? documentsHref : null;
          return (
            <li
              key={warning.key}
              className={cn(
                // 7px + the 1px border: Figma's 8px padding inside a 54px card.
                "flex min-h-[54px] items-center justify-between gap-4 py-[7px] pr-2 pl-3",
                warningCardClass(warning.tone),
              )}
            >
              <WarningCardText warning={warning} detailLines={3} />
              {href ? (
                <Button
                  asChild
                  variant="outline"
                  className="size-9 shrink-0 rounded-xl p-0 text-label"
                >
                  <ScopedLink
                    href={href}
                    aria-label={`${warning.title}: open Documents`}
                    onClick={(event) => {
                      if (isPlainClick(event)) onOpenChange(false);
                    }}
                  >
                    <IconArrowNarrowRight className="size-4" aria-hidden="true" />
                  </ScopedLink>
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </FormModal>
  );
}
