"use client";

// The calendar is view-only (Month + Agenda): the host owns creating and opening
// an event. Only what a host needs is public; the views, the chip and the date
// helpers are the folder's own.
export { EventCalendar, type EventCalendarProps } from "./event-calendar";
export type { EventPreviewRenderer } from "./event-item";
export type { CalendarEvent, CalendarView, EventColor } from "./types";
