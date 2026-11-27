"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";

import { TriggerCallForm } from "@/entities/voice-assistant";

export interface TriggerCallPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggered: () => void;
}

/** Side panel hosting the full trigger-call form (main /voice/calls entry). */
export function TriggerCallPanel({ isOpen, onClose, onTriggered }: TriggerCallPanelProps) {
  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {/* Full-bleed, like the dialog host: the form owns its body padding and a
          footer band meant to span the panel, so the sheet's own `p-6` would
          both double the gutter and leave that band's rule floating short of
          both edges. */}
      <SheetContent
        showCloseButton={false}
        className="flex !max-w-lg flex-col gap-0 overflow-hidden p-0"
      >
        <SheetHeader className="flex h-[54px] shrink-0 flex-row items-center justify-between space-y-0 border-b border-line px-4 text-left">
          <SheetTitle className="text-xl font-medium text-label">Trigger AI call</SheetTitle>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer text-base font-medium text-status-red"
          >
            Close
          </button>
        </SheetHeader>
        <SheetDescription className="sr-only">
          Pick a call type, phone number, and any variable values.
        </SheetDescription>
        <TriggerCallForm onCancel={onClose} onTriggered={onTriggered} />
      </SheetContent>
    </Sheet>
  );
}
