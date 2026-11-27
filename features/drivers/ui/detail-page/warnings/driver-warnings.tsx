"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";

import { StackedWarningsBanner } from "@/entities/safety";
import { ReportingBoundary } from "@/shared/ui";

import type { DriverWarning } from "../../../lib/qualification";
import { DriverWarningsDialog } from "./driver-warnings-dialog";

/** How the banner grows into place, and shrinks out. */
const REVEAL = { duration: 0.3, ease: "easeOut" } as const;
const NO_MOTION = { duration: 0 } as const;

export type DriverWarningsProps = {
  /** `driverWarningsOf(driver.qualification)` — most urgent first. */
  warnings: DriverWarning[];
  /** False hides the banner (edit mode, a failed read); it also stays away while there are no warnings. */
  visible: boolean;
  /** The driver's Documents tab, for the dialog's CDL / medical card arrows; null when hidden. */
  documentsHref: string | null;
};

/**
 * The driver page's warnings: the banner under the header, the "Warning"
 * dialog it opens, and the rule that parts them from the tab strip.
 *
 * The qualification arrives with the driver, after the page has drawn, so the
 * banner grows into place — its height from 0 — and the tabs slide down
 * instead of jumping; it shrinks the same way when it leaves (edit mode).
 * Already there on the first render (a cached driver), it just shows; reduced
 * motion → no animation. The rule sits outside the growing box: on arrival it
 * takes the header's rule's place at once and rides down with the banner.
 *
 * The dialog lives only while the banner does — a refetch that clears the
 * warnings, or Edit, closes it, and a click on the banner while it shrinks
 * opens nothing. Closing returns focus to the banner.
 */
export function DriverWarnings({ warnings, visible, documentsHref }: DriverWarningsProps) {
  const show = visible && warnings.length > 0;
  const [dialogOpen, setDialogOpen] = useState(false);
  // Adjusted while rendering, not in an effect: the dialog never draws a frame without the banner.
  if (dialogOpen && !show) setDialogOpen(false);

  const bannerButtonRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();

  return (
    <>
      <AnimatePresence initial={false}>
        {show ? (
          <motion.div
            key="driver-warnings"
            // Clipped only while it moves: the front card's focus ring sits outside its box.
            initial={{ height: 0, opacity: 0, overflow: "hidden" }}
            animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}
            exit={{ height: 0, opacity: 0, overflow: "hidden" }}
            transition={reduceMotion ? NO_MOTION : REVEAL}
          >
            <ReportingBoundary name="driver-warnings" variant="compact">
              <StackedWarningsBanner
                warnings={warnings}
                onOpen={() => setDialogOpen(true)}
                expanded={dialogOpen}
                buttonRef={bannerButtonRef}
              />
              <DriverWarningsDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                warnings={warnings}
                documentsHref={documentsHref}
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  bannerButtonRef.current?.focus();
                }}
              />
            </ReportingBoundary>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {show ? (
        <div aria-hidden className="bg-surface px-3">
          <div className="h-px bg-line" />
        </div>
      ) : null}
    </>
  );
}
