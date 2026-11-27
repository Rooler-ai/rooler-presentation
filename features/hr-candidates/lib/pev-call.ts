import type { PevPendingCall } from "@/shared/api/generated/models";

const OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

/**
 * A scheduled call's time in the employer's zone — "Mon, Oct 26, 10:00 AM CDT".
 * An unknown or missing `tz` falls back to the viewer's zone (still named).
 * Null when `scheduled_for` doesn't parse.
 */
export function formatPevCallTime(call: PevPendingCall): string | null {
  const date = new Date(call.scheduled_for);
  if (Number.isNaN(date.getTime())) return null;
  if (call.tz) {
    try {
      return new Intl.DateTimeFormat("en-US", { ...OPTIONS, timeZone: call.tz }).format(date);
    } catch {
      // RangeError: a zone this browser doesn't know — show it in the viewer's zone instead.
    }
  }
  return new Intl.DateTimeFormat("en-US", OPTIONS).format(date);
}

/** "Call reminder · Mon, Oct 26, 10:00 AM CDT (employer's time)" — null without a parsable time. */
export function pevCallReminderLine(call: PevPendingCall): string | null {
  const when = formatPevCallTime(call);
  if (!when) return null;
  return `Call reminder · ${when}${call.tz ? " (employer's time)" : ""}`;
}
