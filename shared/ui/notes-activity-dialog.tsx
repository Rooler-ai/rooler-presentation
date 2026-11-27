"use client";

import { useId, useState, type ReactNode } from "react";
import { motion } from "motion/react";

import { cn } from "@/shared/lib/cn";
import type { NoteOwnerType } from "@/shared/lib/notes";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/shared/ui/components/dialog";
import { IconMessagePlusSquare } from "@/shared/ui/icons";

import { NotesPanel } from "./notes";
import { ActivityFeed } from "./timeline";

const TABS = [
  { value: "notes", label: "Notes" },
  { value: "activity", label: "Activity" },
] as const;

type TabValue = (typeof TABS)[number]["value"];

export interface NotesActivityDialogProps {
  ownerUuid: string;
  ownerType: NoteOwnerType;
  /** Anchor button — rendered as the dialog trigger (asChild). */
  trigger: ReactNode;
}

/**
 * Centered "Notes & Activity" modal (Figma 981:52015): 54px title bar with a
 * red Close, an animated Notes | Activity segmented switcher over the panel
 * card (`NotesPanel` threads / `ActivityFeed`), and a footer owning the green
 * "Add note" CTA (hidden while any composer is open) plus Cancel.
 */
export function NotesActivityDialog({ ownerUuid, ownerType, trigger }: NotesActivityDialogProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabValue>("notes");
  const [isCreating, setIsCreating] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  // Unique per instance so two mounted switchers never fight over one layoutId.
  const layoutId = useId();

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setTab("notes");
      setIsCreating(false);
      setComposerOpen(false);
    }
  };

  const startAddingNote = () => {
    setTab("notes");
    setIsCreating(true);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="w-[440px] max-w-[calc(100vw-2rem)] gap-0 overflow-hidden rounded-3xl border-line p-0"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4">
          <DialogTitle className="text-xl/8 font-medium text-label">
            Notes &amp; Activity
          </DialogTitle>
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className="text-base font-medium text-status-red hover:opacity-80"
          >
            Close
          </button>
        </div>

        <div className="flex flex-col gap-3 border-b border-line p-4">
          <div className="inline-flex w-fit items-center gap-2 rounded-[14px] border border-line bg-surface-secondary p-1">
            {TABS.map((item, index) => {
              const active = tab === item.value;
              return (
                <span key={item.value} className="flex items-center gap-2">
                  {index > 0 ? <span className="h-4 w-px shrink-0 bg-line" aria-hidden /> : null}
                  <button
                    type="button"
                    onClick={() => setTab(item.value)}
                    aria-pressed={active}
                    className="relative h-8 w-[72px] rounded-[10px] text-sm text-label"
                  >
                    {active ? (
                      <motion.span
                        layoutId={layoutId}
                        layoutDependency={tab}
                        transition={{ duration: 0.14, ease: "easeOut" }}
                        className="absolute inset-0 rounded-[10px] bg-surface shadow-[0px_1px_8px_0px_rgba(137,134,134,0.25)]"
                      />
                    ) : null}
                    <span
                      className={cn(
                        "relative z-10 flex flex-col items-center",
                        active ? "font-semibold" : "font-medium",
                      )}
                    >
                      {item.label}
                      <span aria-hidden className="invisible h-0 overflow-hidden font-semibold">
                        {item.label}
                      </span>
                    </span>
                  </button>
                </span>
              );
            })}
          </div>

          {/* Fixed-height panel viewport (Figma card is 394px tall); the child
              panel stretches to fill it and scrolls internally. */}
          <div className="flex h-[394px] flex-col overflow-y-auto *:min-h-full">
            {tab === "notes" ? (
              <NotesPanel
                ownerUuid={ownerUuid}
                ownerType={ownerType}
                hideAddButton
                isCreating={isCreating}
                onIsCreatingChange={setIsCreating}
                onComposerOpenChange={setComposerOpen}
              />
            ) : (
              <ActivityFeed ownerUuid={ownerUuid} ownerType={ownerType} />
            )}
          </div>
        </div>

        <div className="flex items-center justify-between p-4">
          {/* Single input slot — the CTA hides while a composer is open. */}
          {!composerOpen ? (
            <button
              type="button"
              onClick={startAddingNote}
              className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-accent-green px-6 text-sm font-medium text-white hover:opacity-90"
            >
              <IconMessagePlusSquare className="size-4" />
              Add note
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className="h-9 w-[100px] rounded-xl border border-line bg-surface text-sm font-medium text-label hover:bg-surface-secondary"
          >
            Cancel
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
