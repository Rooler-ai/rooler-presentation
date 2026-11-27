import { format } from "date-fns";

/**
 * Convert an ISO timestamp to the `yyyy-MM-ddTHH:mm` shape a native
 * `<input type="datetime-local">` expects, in the viewer's local timezone.
 */
export function isoToDatetimeLocal(iso: string): string {
  if (!iso) return "";
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
}

/** Convert a `datetime-local` value back to a full ISO timestamp. */
export function datetimeLocalToIso(value: string): string {
  return new Date(value).toISOString();
}
