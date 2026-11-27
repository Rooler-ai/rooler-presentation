import type { SupportTicketStatus } from "@/shared/lib/posthog";

const timeFormatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const weekdayFormatter = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const dayFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const longDayFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b) - startOfDay(a)) / 86_400_000);

const parse = (iso: string | null | undefined): Date | null => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** The conversation list's stamp: "Just now", "5m", "3h", "Yesterday", "Mon", "Oct 3". */
export function formatListTime(iso: string | null | undefined, now: Date = new Date()): string {
  const date = parse(iso);
  if (!date) return "";
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m`;
  const days = daysBetween(date, now);
  if (days === 0) return `${Math.floor(minutes / 60)}h`;
  if (days === 1) return "Yesterday";
  if (days < 7) return weekdayFormatter.format(date);
  return dayFormatter.format(date);
}

/** A message's time under its bubble: "2:41 PM". */
export function formatMessageTime(iso: string | null | undefined): string {
  const date = parse(iso);
  return date ? timeFormatter.format(date) : "";
}

/** The divider between days in a thread: "Today", "Yesterday", "Monday, November 3". */
export function formatDayDivider(iso: string, now: Date = new Date()): string {
  const date = parse(iso);
  if (!date) return "";
  const days = daysBetween(date, now);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return longDayFormatter.format(date);
}

export const isSameCalendarDay = (a: string, b: string): boolean => {
  const da = parse(a);
  const db = parse(b);
  return !!da && !!db && startOfDay(da) === startOfDay(db);
};

export const TICKET_STATUS_LABEL: Record<SupportTicketStatus, string> = {
  new: "New",
  open: "Open",
  pending: "Pending",
  on_hold: "On hold",
  resolved: "Resolved",
};

export const isResolved = (status: SupportTicketStatus | string | undefined) =>
  status === "resolved";

/** The unread chip's text — capped, so a thread ignored for long doesn't stretch its row. */
export const formatUnreadCount = (count: number): string => (count > 99 ? "99+" : String(count));

/** The greeting's name: the first word of the person's name, nothing when there is none. */
export const firstNameOf = (fullName: string | null | undefined): string | null =>
  fullName?.trim().split(/\s+/)[0] || null;
