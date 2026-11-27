"use client";

import { useEffect, useState } from "react";
import { format, isBefore } from "date-fns";
import { toast } from "sonner";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import type { UpdateCalendarEventRequest } from "../api";
import type { CalendarEvent, EventColor, EventMode } from "../model/types";
import { captureNonHttp } from "../lib/capture-non-http";
import { objectTypeLabel } from "../lib/event-form";
import { useCalendarEventMutations } from "./use-calendar-event-mutations";

interface UseEventFormParams {
  event: CalendarEvent | null;
  dispatcherUuid?: string;
  onSave: (event: CalendarEvent) => void;
  onDelete: (eventId: string) => void;
  onClose: () => void;
}

/**
 * Shared form state + save/delete logic for the event editors
 * (EventDialog and EventPopover render the same form in different shells).
 */
export function useEventForm({
  event,
  dispatcherUuid,
  onSave,
  onDelete,
  onClose,
}: UseEventFormParams) {
  const { updateEvent, deleteEvent, isUpdating, isDeleting } = useCalendarEventMutations();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [location, setLocation] = useState("");
  const [miles, setMiles] = useState<number | "">("");
  const [rate, setRate] = useState<number | "">("");
  const [mode, setMode] = useState<EventMode>("load");
  const [color, setColor] = useState<EventColor>("blue");
  const [error, setError] = useState<string | null>(null);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [shipmentId, setShipmentId] = useState("");

  const objectType = event?.objectType || "event";

  useEffect(() => {
    if (event) {
      setTitle(event.title || "");
      setDescription(event.description || "");
      setStartDate(new Date(event.start));
      setEndDate(new Date(event.end));
      setLocation(event.location || "");
      setMiles(event.miles ?? "");
      setRate(event.revenue ?? "");
      setMode(event.mode || "load");
      setColor((event.color as EventColor) || "violet");
      const meta = event.meta || {};
      setDone(meta.done || false);
      setShipmentId(meta.shipment_id || "");
      setError(null);
    } else {
      resetForm();
    }
  }, [event]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setStartDate(new Date());
    setEndDate(new Date());
    setLocation("");
    setMiles("");
    setRate("");
    setMode("load");
    setColor("violet"); // Default to violet for new events
    setDone(false);
    setShipmentId("");
    setError(null);
  };

  const selectStartDate = (date: Date | undefined) => {
    if (!date) return;
    setStartDate(date);
    // If end date is before the new start date, update it to match the start date
    if (isBefore(endDate, date)) setEndDate(date);
    setError(null);
    setStartDateOpen(false);
  };

  const selectEndDate = (date: Date | undefined) => {
    if (!date) return;
    setEndDate(date);
    setError(null);
    setEndDateOpen(false);
  };

  const handleSave = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      const start = new Date(startDate);
      const end = new Date(endDate);

      if (isBefore(end, start)) {
        setError("End date cannot be before start date");
        setIsSubmitting(false);
        return;
      }

      if (objectType === "draft") {
        if (rate === "" || miles === "") {
          setError("Rate and miles are required for drafts");
          setIsSubmitting(false);
          return;
        }
      } else if (objectType === "event") {
        if (!title.trim()) {
          setError("Title is required for events");
          setIsSubmitting(false);
          return;
        }
      }

      if (!event?.driverId || !dispatcherUuid) {
        setError("Missing driver or dispatcher information");
        setIsSubmitting(false);
        return;
      }

      const startDateStr = format(start, "yyyy-MM-dd");
      const endDateStr = format(end, "yyyy-MM-dd");

      // When a load is marked as done, force color to emerald
      const effectiveColor: EventColor = objectType === "load" && done ? "emerald" : color;

      if (event?.id) {
        // Only send fields that actually changed (object_type is required on the DTO)
        const patch: Partial<Omit<UpdateCalendarEventRequest, "object_type">> = {};

        const origDescription = event.description || "";
        const origColor = (event.color as EventColor) || "violet";
        const origStartDate = format(new Date(event.start), "yyyy-MM-dd");
        const origEndDate = format(new Date(event.end), "yyyy-MM-dd");
        const origTitle = event.title || "";
        const origRate = event.revenue ?? "";
        const origMiles = event.miles ?? "";
        const origMeta = event.meta || {};
        const origDone = origMeta.done || false;
        const origShipmentId = origMeta.shipment_id || "";

        if ((description || "") !== origDescription) patch.description = description || null;
        if (effectiveColor !== origColor) patch.color = effectiveColor;
        if (startDateStr !== origStartDate) patch.start_date = startDateStr;
        if (endDateStr !== origEndDate) patch.end_date = endDateStr;

        const currentRate = rate === "" ? "" : Number(rate);
        const currentMiles = miles === "" ? "" : Number(miles);
        if (currentRate !== origRate) patch.rate = rate === "" ? null : Number(rate);
        if (currentMiles !== origMiles) patch.miles = miles === "" ? null : Number(miles);

        if (objectType === "load" || objectType === "draft") {
          const currentTitle = title.trim() || undefined;
          if ((currentTitle ?? "") !== origTitle) patch.title = currentTitle;
        } else {
          const currentTitle = title.trim() || "(no title)";
          if (currentTitle !== origTitle) patch.title = currentTitle;
        }

        if (done !== origDone || shipmentId.trim() !== origShipmentId) {
          patch.meta = {
            ...origMeta,
            done: done,
            shipment_id: shipmentId.trim() || null,
          };
        }

        if (Object.keys(patch).length === 0) {
          onClose();
          return;
        }

        const updateData: UpdateCalendarEventRequest = {
          object_type: objectType,
          ...patch,
        };

        await updateEvent({ eventId: event.id, data: updateData });
        toast.success(`${objectTypeLabel(objectType)} updated successfully`);
      }
      // Create path: for EVENT type the parent handles the API call (via onSave →
      // handleEventAdd) to avoid duplicates; DRAFT creation goes through
      // handleDraftCreate, so no API call is made here.

      // Call parent's onSave to trigger data refresh
      onSave({
        id: event?.id || "",
        title: title.trim() || (objectType === "draft" ? "Draft" : "(no title)"),
        description,
        start,
        end,
        allDay: true,
        location,
        miles: miles === "" ? undefined : Number(miles),
        revenue: rate === "" ? undefined : Number(rate),
        mode,
        color: effectiveColor,
        driverId: event?.driverId,
        objectType: objectType,
        meta: {
          done,
          shipment_id: shipmentId.trim() || undefined,
        },
      });

      onClose();
    } catch (err: unknown) {
      // One user-facing path: the toast (backend message first). The request failure is
      // already reported by the interceptor / MutationCache; only a local throw
      // (date math, payload building) needs a capture here (F056).
      captureNonHttp(err, "calendar/event-form/save");
      showApiErrorToast(err, "Could not save the event.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!event?.id || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      await deleteEvent(event.id);
      toast.success(`${objectTypeLabel(objectType)} deleted successfully`);
      onDelete(event.id);
      onClose();
    } catch (err: unknown) {
      captureNonHttp(err, "calendar/event-form/delete");
      showApiErrorToast(err, "Could not delete the event.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isMutating = isSubmitting || isUpdating || isDeleting;

  return {
    objectType,
    title,
    setTitle,
    description,
    setDescription,
    startDate,
    endDate,
    startDateOpen,
    setStartDateOpen,
    endDateOpen,
    setEndDateOpen,
    selectStartDate,
    selectEndDate,
    miles,
    setMiles,
    rate,
    setRate,
    color,
    setColor,
    done,
    setDone,
    shipmentId,
    setShipmentId,
    error,
    handleSave,
    handleDelete,
    isMutating,
  };
}

export type UseEventFormReturn = ReturnType<typeof useEventForm>;
