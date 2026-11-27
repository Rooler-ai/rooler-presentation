"use client";

import { useRef, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { addHoursToDate } from "../lib/utils";
import type { CalendarEvent } from "../model/types";

export interface CalendarEventInteractionsOptions {
  events: CalendarEvent[];
  /** driver.id → the dispatcher (a person) a new draft / event is filed under. */
  driverDispatcherMap: Record<string, string>;
  onEventAdd?: (event: CalendarEvent) => void;
  onEventUpdate?: (event: CalendarEvent) => void;
  onEventDelete?: (eventId: string) => void;
}

/**
 * What a week grid does with its clicks: open the event popover on a card or
 * an empty day (a second click on the same target closes it), create a draft
 * or a typed event (Home, Vacation …) from a day's "+" menu, and route the
 * popover's save / delete back to the host's callbacks.
 *
 * Shared by the calendar (`EventCalendar`) and the Live Board's week column;
 * the host renders `<EventPopover {...popover} />`.
 */
export function useCalendarEventInteractions({
  events,
  driverDispatcherMap,
  onEventAdd,
  onEventUpdate,
  onEventDelete,
}: CalendarEventInteractionsOptions) {
  // Every create path (empty-cell click, draft, typed event) starts here.
  const canCreate = useCan(PERMISSIONS.GROSS_BOARD_CREATE);
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [anchorPosition, setAnchorPosition] = useState<{ x: number; y: number } | undefined>(
    undefined,
  );

  // Toggle behavior for the popover: clicking the same cell/event again closes
  // it instead of reopening. Refs (read synchronously in the click handler) hold
  // the identity of the target that is — or was just — showing the popover.
  // `dismissedKeyRef` bridges Radix's outside-dismiss (fires on pointer-down)
  // and our click handler (fires on pointer-up) so the same click nets to closed.
  const openKeyRef = useRef<string | null>(null);
  const dismissedKeyRef = useRef<string | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markDismissed = (key: string | null) => {
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    dismissedKeyRef.current = key;
    // Only meant to swallow the immediate follow-up click; drop it shortly after
    // so a later, intentional click on the same target opens normally.
    if (key) {
      dismissTimerRef.current = setTimeout(() => {
        dismissedKeyRef.current = null;
      }, 250);
    }
  };

  const openPopover = (key: string, event: CalendarEvent, position?: { x: number; y: number }) => {
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    dismissedKeyRef.current = null;
    openKeyRef.current = key;
    setSelectedEvent(event);
    setAnchorPosition(position);
    setIsEventDialogOpen(true);
  };

  const closePopover = () => {
    openKeyRef.current = null;
    setIsEventDialogOpen(false);
    setSelectedEvent(null);
  };

  // Any close routed through the popover (outside-click, Escape, Cancel, Save,
  // Delete). Remember the target so a same-click that just dismissed it doesn't
  // immediately reopen.
  const handlePopoverClose = () => {
    markDismissed(openKeyRef.current);
    openKeyRef.current = null;
    setIsEventDialogOpen(false);
    setSelectedEvent(null);
  };

  // True (and leaves the popover closed) when this click targets whatever the
  // popover is/was showing — the "click same target → close" half of the toggle.
  const consumeToggleClose = (key: string): boolean => {
    if (dismissedKeyRef.current === key) {
      dismissedKeyRef.current = null;
      return true;
    }
    if (openKeyRef.current === key) {
      closePopover();
      return true;
    }
    return false;
  };

  const handleEventSelect = (event: CalendarEvent, position: { x: number; y: number }) => {
    const key = `event:${event.id}`;
    if (consumeToggleClose(key)) return;
    openPopover(key, event, position);
  };

  const handleEventCreate = (
    startTime: Date,
    driverId?: string,
    position?: { x: number; y: number },
  ) => {
    if (!canCreate) return;
    const key = `create:${driverId ?? "none"}:${startTime.toISOString()}`;
    if (consumeToggleClose(key)) return;
    const newEvent: CalendarEvent = {
      id: "",
      title: "",
      start: startTime,
      end: addHoursToDate(startTime, 1),
      allDay: false,
      driverId: driverId,
    };
    openPopover(key, newEvent, position);
  };

  const handleDraftCreate = async (
    startTime: Date,
    driverId: string,
    rate: number,
    miles: number,
  ) => {
    if (!canCreate) return;
    const dispatcherUuid = driverDispatcherMap[driverId];

    if (!dispatcherUuid) {
      showErrorToast("Missing dispatcher information");
      return;
    }

    const newDraft: CalendarEvent = {
      id: Math.random().toString(36).substring(2, 11),
      title: `Draft ($${rate.toFixed(2)})`,
      start: startTime,
      end: startTime, // Draft is same day
      allDay: true,
      driverId: driverId,
      revenue: rate,
      miles: miles,
      color: "rose",
      objectType: "draft",
    };

    // Call onEventAdd which will trigger API call to create the draft
    onEventAdd?.(newDraft);

    toast(`Draft created: $${rate.toFixed(2)}`, {
      description: format(startTime, "MMM d, yyyy"),
      position: "bottom-left",
    });
  };

  const handleEventTypeCreate = async (startTime: Date, driverId: string, eventType: string) => {
    if (!canCreate) return;
    const dispatcherUuid = driverDispatcherMap[driverId];

    if (!dispatcherUuid) {
      showErrorToast("Missing dispatcher information");
      return;
    }

    // Event type colors - using only available EventColor types
    const eventTypeColors: Record<string, "rose" | "blue" | "orange" | "violet" | "cyan"> = {
      HOME: "rose",
      VACATION: "violet",
      ELD: "orange",
      INSPECTION: "blue",
      REST: "cyan",
    };

    const newEvent: CalendarEvent = {
      id: Math.random().toString(36).substring(2, 11),
      title: eventType,
      start: startTime,
      end: startTime, // Single day event
      allDay: true,
      driverId: driverId,
      color: eventTypeColors[eventType] || "blue",
      objectType: "event",
    };

    // Call onEventAdd which will trigger API call to create the event
    onEventAdd?.(newEvent);

    toast(`${eventType} event created`, {
      description: format(startTime, "MMM d, yyyy"),
      position: "bottom-left",
    });
  };

  const handleEventSave = (event: CalendarEvent) => {
    if (event.id) {
      onEventUpdate?.(event);
      // Show toast notification when an event is updated
      toast(`Event "${event.title}" updated`, {
        description: format(new Date(event.start), "MMM d, yyyy"),
        position: "bottom-left",
      });
    } else {
      onEventAdd?.({
        ...event,
        id: Math.random().toString(36).substring(2, 11),
      });
      // Show toast notification when an event is added
      toast(`Event "${event.title}" added`, {
        description: format(new Date(event.start), "MMM d, yyyy"),
        position: "bottom-left",
      });
    }
    setIsEventDialogOpen(false);
    setSelectedEvent(null);
  };

  const handleEventDelete = (eventId: string) => {
    const deletedEvent = events.find((e) => e.id === eventId);
    onEventDelete?.(eventId);
    setIsEventDialogOpen(false);
    setSelectedEvent(null);

    // Show toast notification when an event is deleted
    if (deletedEvent) {
      toast(`Event "${deletedEvent.title}" deleted`, {
        description: format(new Date(deletedEvent.start), "MMM d, yyyy"),
        position: "bottom-left",
      });
    }
  };

  return {
    onEventSelect: handleEventSelect,
    onEventCreate: handleEventCreate,
    onDraftCreate: handleDraftCreate,
    onEventTypeCreate: handleEventTypeCreate,
    /** Spread onto `<EventPopover />`. */
    popover: {
      event: selectedEvent,
      isOpen: isEventDialogOpen,
      onClose: handlePopoverClose,
      onSave: handleEventSave,
      onDelete: handleEventDelete,
      dispatcherUuid: selectedEvent?.driverId
        ? driverDispatcherMap[selectedEvent.driverId]
        : undefined,
      anchorPosition,
    },
  };
}
