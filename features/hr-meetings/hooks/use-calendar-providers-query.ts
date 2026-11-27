"use client";

import { useMemo } from "react";

import { CalendarProvider } from "@/shared/api/generated/models";

import { useMeetingProvidersQuery } from "./use-meeting-providers-query";

/** A calendar a meeting can be saved to, plus whether the provider is connected. */
export interface CalendarOption {
  /** Matches the backend `CalendarProvider` enum value. */
  id: CalendarProvider;
  label: string;
  available: boolean;
  /** Static brand logo from `public/logos`. */
  logo: string;
}

/** The two calendars we offer, matched against the connections feed by brand token. */
const CALENDARS: { id: CalendarProvider; label: string; logo: string; test: RegExp }[] = [
  {
    id: CalendarProvider["google-calendar"],
    label: "Google Calendar",
    logo: "/logos/google.png",
    test: /google/i,
  },
  {
    id: CalendarProvider.outlook,
    label: "Outlook",
    logo: "/logos/outlook.png",
    test: /outlook|microsoft|office\s?365|o365/i,
  },
];

/**
 * Resolves which calendars are connected from `/api/v1/integrations/connections`.
 * A calendar is `available` when a matching connection exists; otherwise the
 * option is disabled.
 */
export function useCalendarProvidersQuery(enabled: boolean) {
  const query = useMeetingProvidersQuery(enabled);
  const { hasProvider } = query;

  const calendars: CalendarOption[] = useMemo(
    () =>
      CALENDARS.map(({ id, label, logo, test }) => ({
        id,
        label,
        logo,
        available: hasProvider(test),
      })),
    [hasProvider],
  );

  return { ...query, calendars };
}
