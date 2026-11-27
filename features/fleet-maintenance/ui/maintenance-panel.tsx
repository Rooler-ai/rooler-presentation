"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";

import { MaintenanceForm } from "./maintenance-form";

export interface MaintenancePanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  /** `yyyy-MM-dd` to pre-fill "Next due" (the calendar's per-day add). */
  initialDueDate?: string;
}

/** Side panel hosting the create-maintenance form. */
export function MaintenancePanel({
  isOpen,
  onClose,
  onSaved,
  initialDueDate,
}: MaintenancePanelProps) {
  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="!max-w-md overflow-y-auto">
        <SheetHeader className="mt-6">
          <SheetTitle>New Maintenance</SheetTitle>
          <SheetDescription>
            Schedule a maintenance item. Pick the unit, procedure and how it&apos;s tracked.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 py-4">
          <MaintenanceForm onCancel={onClose} onSaved={onSaved} initialDueDate={initialDueDate} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
