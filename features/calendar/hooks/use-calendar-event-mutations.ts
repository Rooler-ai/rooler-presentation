"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logger } from "@/shared/lib";
import { useScopeKey } from "@/shared/tenancy";
import { calendarApi, calendarKeys } from "../api";
import type { UpdateCalendarEventRequest } from "../api";

interface UpdateCalendarEventInput {
  eventId: string;
  data: UpdateCalendarEventRequest;
}

export function useCalendarEventMutations() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  // Failures are reported by the MutationCache; useEventForm decides what the user
  // sees. The invalidation is fire-and-forget, so it carries its own catch (guide §2.3).
  const invalidateEvents = () =>
    queryClient
      .invalidateQueries({ queryKey: calendarKeys.events(scopeKey) })
      .catch((error) => logger.captureException(error, { source: "calendar/events/invalidate" }));

  const updateEventMutation = useMutation({
    mutationKey: ["calendar-events", "update"],
    mutationFn: ({ eventId, data }: UpdateCalendarEventInput) =>
      calendarApi.updateGrossBoardEvent(eventId, data),
    onSuccess: () => {
      void invalidateEvents();
    },
  });

  const deleteEventMutation = useMutation({
    mutationKey: ["calendar-events", "delete"],
    mutationFn: (eventId: string) => calendarApi.deleteGrossBoardEvent(eventId),
    onSuccess: () => {
      void invalidateEvents();
    },
  });

  return {
    updateEvent: updateEventMutation.mutateAsync,
    deleteEvent: deleteEventMutation.mutateAsync,
    isUpdating: updateEventMutation.isPending,
    isDeleting: deleteEventMutation.isPending,
  };
}
