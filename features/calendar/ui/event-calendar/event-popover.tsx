"use client";

import { useRef } from "react";
import { RiDeleteBinLine } from "@remixicon/react";

import type { CalendarEvent } from "../../model/types";
import { useEventForm } from "../../hooks/use-event-form";
import { objectTypeBadgeVariant, objectTypeLabel } from "../../lib/event-form";
import { EventFormFields } from "./event-form-fields";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/components/popover";
import { Separator } from "@/shared/ui/components/separator";

interface EventPopoverProps {
  event: CalendarEvent | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
  onDelete: (eventId: string) => void;
  dispatcherUuid?: string;
  anchorPosition?: { x: number; y: number };
}

export function EventPopover({
  event,
  isOpen,
  onClose,
  onSave,
  onDelete,
  dispatcherUuid,
  anchorPosition,
}: EventPopoverProps) {
  const form = useEventForm({ event, dispatcherUuid, onSave, onDelete, onClose });
  const { objectType, handleSave, handleDelete, isMutating } = form;
  // Save is a create for a fresh event and an update for an existing one.
  const canCreate = useCan(PERMISSIONS.GROSS_BOARD_CREATE);
  const canUpdate = useCan(PERMISSIONS.GROSS_BOARD_UPDATE);
  const canSave = event?.id ? canUpdate : canCreate;

  // Virtual anchor at the exact click coordinates. Using getBoundingClientRect
  // (viewport-relative) avoids the fixed-positioned-div approach, which breaks
  // when an ancestor establishes a containing block (transform/filter/overflow).
  const anchorRef = useRef<{ getBoundingClientRect: () => DOMRect } | null>(null);
  anchorRef.current = anchorPosition
    ? { getBoundingClientRect: () => new DOMRect(anchorPosition.x, anchorPosition.y, 0, 0) }
    : null;
  type AnchorVirtualRef = NonNullable<React.ComponentProps<typeof PopoverAnchor>["virtualRef"]>;

  return (
    <Popover open={isOpen} onOpenChange={(open) => !open && onClose()}>
      {anchorPosition ? (
        <PopoverAnchor virtualRef={anchorRef as AnchorVirtualRef} />
      ) : (
        <PopoverAnchor />
      )}
      <PopoverContent
        className="w-[380px] p-0 shadow-xl"
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={12}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <div className="flex items-center gap-2">
            <Badge variant={objectTypeBadgeVariant(objectType)} className="text-xs">
              {objectTypeLabel(objectType)}
            </Badge>
            <span className="text-sm font-medium text-muted-foreground">
              {event?.id ? "Edit" : "Create"}
            </span>
          </div>
          {event?.id && (
            <Can permission={PERMISSIONS.GROSS_BOARD_DELETE}>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={handleDelete}
                disabled={isMutating}
                aria-label="Delete"
              >
                <RiDeleteBinLine size={14} />
              </Button>
            </Can>
          )}
        </div>

        <Separator />

        {/* Form body */}
        <EventFormFields form={form} variant="popover" />

        <Separator />

        {/* Footer */}
        <div className="flex justify-end gap-2 px-4 py-3">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isMutating}>
            Cancel
          </Button>
          {canSave ? (
            <Button size="sm" onClick={handleSave} disabled={isMutating}>
              {isMutating ? "Saving…" : "Save"}
            </Button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
