"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";

import { FuelStopFormDialog } from "./fuel-stop-form-dialog";

/**
 * Toolbar button opening the manual "Add fuel stop" form (BAC-333) — sits next
 * to the Import button; the page gates it by `fuel_stop:create`.
 */
export function AddFuelStopButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Same CTA shape as the other tables' Add buttons (trailers canon). */}
      <Button
        type="button"
        className="h-9 shrink-0 cursor-pointer rounded-[10px] px-4 shadow-none"
        onClick={() => setOpen(true)}
      >
        <Plus className="mr-1.5 size-4" />
        Add fuel stop
      </Button>
      <FuelStopFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
