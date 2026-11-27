"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";

import { CreateBatchForm } from "./create-batch-form";

export interface CreateBatchPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreateBatchPanel({ isOpen, onClose, onCreated }: CreateBatchPanelProps) {
  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="!max-w-xl overflow-y-auto">
        <SheetHeader className="mt-6">
          <SheetTitle>New batch</SheetTitle>
          <SheetDescription>
            Fan out one call type to many numbers. Dispatch runs through the swarm worker.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 py-4">
          <CreateBatchForm onCancel={onClose} onCreated={onCreated} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
