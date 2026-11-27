"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { AssistantFormValues } from "@/features/voice-assistants";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { ResponsiveDetailShell } from "@/shared/ui/detail-shell";

import type { PipelineLeg } from "../../model/pipeline-estimates";
import { LEG_COLOR, LEG_LABEL } from "../../model/pipeline-legs";

const DRAWER_INTRO: Partial<Record<PipelineLeg, string>> = {
  transcriber:
    "Configure the speech-to-text transcriber that converts caller speech into text for the LLM.",
  model:
    "Configure the LLM that powers your assistant's intelligence, reasoning and conversation abilities.",
  voice: "Configure the voice that speaks the assistant's replies back to the caller.",
};

/**
 * One shell for all three pipeline legs: `leg` picks which body renders, and
 * the body is keyed by leg so a switch never leaks the previous leg's open
 * disclosures or scroll position.
 *
 * `ResponsiveDetailShell` is the house drawer and already runs without an
 * overlay, which is the point here — the page stays readable behind the panel
 * while you tune a setting, and nothing shifts (the tenant shell owns the
 * scroll, so opening a sheet cannot reflow the page).
 *
 * The shell stays MODAL on purpose. Every control in these drawers is a Radix
 * Select; a non-modal sheet would close on the first click inside one of their
 * popovers unless each outside-interaction is guarded.
 *
 * Cancel and Save act on the DRAFT, not the server: every control here writes
 * straight into the pane's one form, so Save only closes the panel and Cancel
 * puts the form back where it stood when the panel opened. The server write is
 * still the header's Publish — one commit point for the whole assistant.
 */
export function PipelineDrawer({
  leg,
  form,
  onClose,
  children,
}: {
  leg: PipelineLeg | null;
  form: UseFormReturn<AssistantFormValues>;
  onClose: () => void;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();
  const label = leg ? LEG_LABEL[leg] : "Settings";

  /* The whole form, not just this leg's fields: the panel is modal, so nothing
     else can change while it is open, and restoring the lot avoids naming
     every field a leg owns (and silently missing one the next time a field is
     added). `keepDefaultValues` leaves the server-seeded baseline alone, so
     edits made on other tabs before opening stay dirty exactly as they were. */
  const openingValues = useRef<AssistantFormValues | null>(null);
  useEffect(() => {
    // Deep: `getValues()` copies only the top level, and RHF mutates nested
    // rows (the fallback lists) in place — a shallow snapshot would restore
    // the very edit it exists to undo.
    openingValues.current = leg ? structuredClone(form.getValues()) : null;
  }, [leg, form]);

  const cancel = () => {
    if (openingValues.current)
      form.reset(openingValues.current, {
        keepDefaultValues: true,
        /* Values only: a leg's Cancel must not clear validation errors or
           submit state belonging to fields on the other tabs. */
        keepErrors: true,
        keepTouched: true,
        keepIsSubmitted: true,
        keepSubmitCount: true,
      });
    onClose();
  };

  return (
    <ResponsiveDetailShell
      isMobile={isMobile}
      open={leg !== null}
      onCloseAction={onClose}
      sheetAriaTitle={`${label} settings`}
      sheetShowClose={false}
      sheetClassName="!w-full bg-surface p-0 gap-0 sm:!w-[440px] sm:!max-w-[440px] flex flex-col overflow-hidden"
      sheetBodyClassName="flex min-h-0 flex-1 flex-col"
      drawerBodyClassName="flex flex-col p-0"
    >
      <header className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4">
        {leg ? (
          <span
            className={cn(
              "rounded-[10px] border border-line bg-surface px-3 py-1 text-sm font-medium",
              LEG_COLOR[leg].text,
            )}
          >
            {label}
          </span>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer text-base font-medium text-status-red"
        >
          Close
        </button>
      </header>

      <div key={leg ?? "none"} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
        {leg ? <p className="text-sm text-label-secondary">{DRAWER_INTRO[leg]}</p> : null}
        {children}
      </div>

      <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 py-3">
        <Button
          type="button"
          variant="outline"
          onClick={cancel}
          className="h-9 w-25 cursor-pointer rounded-xl shadow-none"
        >
          Cancel
        </Button>
        <Button type="button" onClick={onClose} className="h-9 w-25 cursor-pointer rounded-xl">
          Save
        </Button>
      </footer>
    </ResponsiveDetailShell>
  );
}
