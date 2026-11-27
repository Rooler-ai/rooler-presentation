"use client";

import { useIsMobile } from "@/shared/hooks/use-mobile";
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

import { CreateLeaveRequestForm } from "./create-leave-request-form";

export interface CreateLeaveRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateLeaveRequestDialog({ open, onOpenChange }: CreateLeaveRequestDialogProps) {
  const isMobile = useIsMobile();
  const form = (
    <CreateLeaveRequestForm
      onCancel={() => onOpenChange(false)}
      onCreated={() => onOpenChange(false)}
    />
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="flex h-[90vh] flex-col">
          <DrawerHeader className="shrink-0 text-left">
            <DrawerTitle>New Leave Request</DrawerTitle>
            <DrawerDescription>File a leave request on a driver&apos;s behalf.</DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{form}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="!max-w-md overflow-y-auto" sheetAccessibleTitle={false}>
        <SheetHeader className="mt-6">
          <SheetTitle>New Leave Request</SheetTitle>
          <SheetDescription>File a leave request on a driver&apos;s behalf.</SheetDescription>
        </SheetHeader>
        <div className="py-4">{form}</div>
      </SheetContent>
    </Sheet>
  );
}
