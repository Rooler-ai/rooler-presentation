"use client";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/shared/ui/components/sheet";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/shared/ui/components/drawer";
import type { PlaceRead as Place } from "@/shared/api/generated/models";
import { CreatePlaceForm } from "@/features/place";

export interface CreatePlaceDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  onCreated?: (place: Place) => void | Promise<void>;
  /** Passed to the inner form (e.g. spacing). */
  formClassName?: string;
}

/**
 * Side drawer for creating a place. Standardised on the entity-create drawer
 * pattern (Sheet on desktop, bottom Drawer on mobile) instead of a modal.
 */
export function CreatePlaceDrawer({
  open,
  onOpenChange,
  title,
  description,
  onCreated,
  formClassName,
}: CreatePlaceDrawerProps) {
  const isMobile = useIsMobile();

  // Only mount the form while open so its state resets between opens.
  const form = open ? (
    <CreatePlaceForm
      onCancel={() => onOpenChange(false)}
      onCreated={onCreated}
      className={formClassName}
    />
  ) : null;

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="px-4 pb-4 overflow-y-auto max-h-[80vh]">{form}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="!max-w-md overflow-y-auto">
        <SheetHeader className="mt-6">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="py-4">{form}</div>
      </SheetContent>
    </Sheet>
  );
}
