"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

export type SettingsSaveBarProps = {
  isDirty: boolean;
  isSaving: boolean;
  onDiscard: () => void;
  /** Save as a click handler. Omit it and pass `formId` to submit a `<form id>` instead. */
  onSave?: () => void;
  /** The Save button submits this form (`<form id>`) — the bar may render outside it. */
  formId?: string;
  /** Extra condition that keeps Save off (e.g. a client-side check failed). */
  saveDisabled?: boolean;
  /** Defaults: "Save changes", "Discard", "Unsaved changes". */
  saveLabel?: ReactNode;
  discardLabel?: ReactNode;
  dirtyLabel?: ReactNode;
  /**
   * A floating card centred over the window's bottom edge instead of the
   * full-width band: out of sight while nothing changed, it slides up on the
   * first change and goes once the save lands. For a page that is read more
   * than edited (a record's own page); the band stays for a form page. Give
   * the page's last panel `pb-20` so the card never covers its last row.
   */
  floating?: boolean;
};

/**
 * "Discard" + "Save changes" at the bottom of a settings page (Figma 5772:95438).
 * Both buttons are off while nothing changed or a save is in flight. By default a
 * sticky band: render it as the last child of the page's `flex min-h-full flex-col
 * px-4` column — it bleeds over the page's 16px gutter (`-mx-4`) and sticks to the
 * pane's bottom. `floating` swaps the band for the card that appears on change.
 */
export const SettingsSaveBar = ({
  isDirty,
  isSaving,
  onDiscard,
  onSave,
  formId,
  saveDisabled = false,
  saveLabel = "Save changes",
  discardLabel = "Discard",
  dirtyLabel = "Unsaved changes",
  floating = false,
}: SettingsSaveBarProps) => {
  const buttons = (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn("h-9 px-4", floating && "rounded-[10px] border-line shadow-none")}
        disabled={!isDirty || isSaving}
        onClick={onDiscard}
      >
        {discardLabel}
      </Button>
      <Button
        type={formId && !onSave ? "submit" : "button"}
        form={formId}
        className="h-9 rounded-[10px] px-4"
        disabled={!isDirty || isSaving || saveDisabled}
        onClick={onSave}
      >
        {isSaving ? <Spinner className="size-4" /> : null}
        {saveLabel}
      </Button>
    </>
  );

  if (floating) {
    const shown = isDirty || isSaving;
    return (
      // Fixed to the window, not the pane: nothing in the flow (no empty band
      // under the page, no scroll room for the hidden card) and centred on the
      // screen whatever rails the page has.
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
        <div
          role="region"
          aria-label="Unsaved changes"
          aria-hidden={!shown}
          inert={!shown}
          className={cn(
            "pointer-events-auto flex max-w-full items-center gap-3 rounded-2xl border border-line bg-surface py-2 pr-2 pl-4 shadow-[0px_8px_24px_0px_rgba(28,27,31,0.14)] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none",
            shown ? "translate-y-0 opacity-100" : "translate-y-[calc(100%+1.5rem)] opacity-0",
          )}
        >
          <span className="text-sm text-label-secondary" aria-live="polite">
            {isSaving ? "Saving…" : dirtyLabel}
          </span>
          <span className="flex items-center gap-2">{buttons}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto flex items-center justify-end gap-2 border-t border-line bg-surface px-4 py-3">
      {isDirty ? (
        <span className="mr-auto text-sm text-label-secondary" aria-live="polite">
          {dirtyLabel}
        </span>
      ) : null}
      {buttons}
    </div>
  );
};
