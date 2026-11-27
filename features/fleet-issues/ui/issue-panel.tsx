"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/shared/ui/components/drawer";

import { IssueForm } from "./issue-form";

interface IssuePanelProps {
  isOpen: boolean;
  isMobile: boolean;
  /** uuid of the issue to edit; `null` → create mode. */
  issueId: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export function IssuePanel({ isOpen, isMobile, issueId, onClose, onSaved }: IssuePanelProps) {
  const title = issueId ? "Edit Task" : "Create New Task";
  const description = issueId
    ? "Update the task details below."
    : "Add a new maintenance task. Fill in the details below.";

  const form = <IssueForm issueId={issueId} onCancel={onClose} onSaved={onSaved} />;

  if (isMobile) {
    return (
      <Drawer
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="max-h-[80vh] overflow-y-auto px-4 pb-4">{form}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="!max-w-md overflow-y-auto">
        <SheetHeader className="mt-6">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="px-4 py-4">{form}</div>
      </SheetContent>
    </Sheet>
  );
}
