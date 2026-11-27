"use client";

import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";

import { EdiSetupRequestForm } from "../status/edi-setup-request-form";

export interface CreateEdiSetupRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Onboard another partner (Figma 3457:45538) — the same form the empty-state
 * landing page uses, in the design-refresh modal shell: a 54px title bar with
 * the red Close, and the form's own footer pinned under a scrolling body.
 *
 * 880px wide because the body is two 418px columns — the terms a company is
 * agreeing to sit beside the fields rather than above them.
 */
export function CreateEdiSetupRequestDialog({
  open,
  onOpenChange,
}: CreateEdiSetupRequestDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        /* 880px is the design's own width (3457:45538). Three overrides of
           `DialogContent`'s own classes, each of which it wins on its own:
           the cap has to be a `sm:` utility (it ships `sm:max-w-100`), and
           `display` / `overflow` need `!` — Tailwind emits its `grid` and
           `overflow-y-auto` after ours whatever order we write them in, and a
           grid body would not scroll under the pinned header and footer. */
        className="flex! max-h-[90vh] w-[880px] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden! rounded-3xl border-line p-0 sm:max-w-[calc(100vw-2rem)]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4">
          <DialogTitle className="text-xl/8 font-medium text-label">Set up new partner</DialogTitle>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer text-base font-medium text-status-red hover:opacity-80"
          >
            Close
          </button>
        </div>

        <EdiSetupRequestForm
          showHeading={false}
          onCancel={() => onOpenChange(false)}
          onSubmitted={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
