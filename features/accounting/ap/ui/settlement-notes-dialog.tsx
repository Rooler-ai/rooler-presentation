"use client";

import { useState } from "react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import { Button } from "@/shared/ui/components/button";
import { TimelineComponent } from "@/shared/ui";
import { IconMessagePlusSquare } from "@/shared/ui/icons";
import { NotesSection } from "@/shared/ui/notes";

const OWNER_TYPE = "driver_payroll_lines" as const;

export interface SettlementNotesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Settlement (driver-payroll-line) uuid — the notes/activity owner. */
  dplUuid: string;
}

/**
 * Notes & Activity modal for a settlement (Figma 736:20709): Notes / Activity
 * tabs in a rounded dialog with the design-refresh header (title + red Close)
 * and a footer (green "Add note" + Cancel). The footer drives the notes
 * composer, so it hides while composing — the composer owns Create/Cancel then.
 *
 * Notes/timeline are the core resources keyed by `owner_type:
 * "driver_payroll_lines"` + the settlement uuid.
 */
export function SettlementNotesDialog({ open, onOpenChange, dplUuid }: SettlementNotesDialogProps) {
  const [tab, setTab] = useState<"notes" | "activity">("notes");
  const [creating, setCreating] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (!next) setCreating(false);
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4">
          <DialogTitle className="text-xl/8 font-medium text-label">
            Notes &amp; Activity
          </DialogTitle>
          <DialogClose asChild>
            <button
              type="button"
              className="cursor-pointer text-base font-medium text-status-red transition-opacity hover:opacity-80"
            >
              Close
            </button>
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">
          Notes and activity log for this settlement.
        </DialogDescription>

        <div className="border-b border-line p-4">
          <Tabs value={tab} onValueChange={(v) => setTab(v as "notes" | "activity")}>
            <TabsList className="w-full">
              <TabsTrigger value="notes" className="flex-1">
                Notes
              </TabsTrigger>
              <TabsTrigger value="activity" className="flex-1">
                Activity
              </TabsTrigger>
            </TabsList>
            <TabsContent value="notes" className="mt-4 max-h-[420px] overflow-y-auto">
              <NotesSection
                ownerUuid={dplUuid}
                ownerType={OWNER_TYPE}
                hideAddButton
                isCreating={creating}
                onIsCreatingChange={setCreating}
              />
            </TabsContent>
            <TabsContent value="activity" className="mt-4 max-h-[420px] overflow-y-auto">
              <TimelineComponent ownerUuid={dplUuid} ownerType={OWNER_TYPE} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Footer (Figma 736:20709) — hidden while composing; the composer owns its own
            Create/Cancel. "Add note" is Notes-only, so the Activity tab shows just Cancel. */}
        {!creating ? (
          <div
            className={`flex items-center p-4 ${
              tab === "notes" ? "justify-between" : "justify-end"
            }`}
          >
            {tab === "notes" ? (
              <Button className="h-9 rounded-xl" onClick={() => setCreating(true)}>
                <IconMessagePlusSquare className="mr-1.5 size-4" /> Add note
              </Button>
            ) : null}
            <Button
              variant="outline"
              className="h-9 rounded-xl"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
