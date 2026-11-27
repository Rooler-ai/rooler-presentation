import { z } from "zod";

/**
 * Shared zod field builders for the create/update meeting forms — one place for
 * the validation rules and messages both forms agree on.
 */

/** Optional free-text field kept as a trimmed string in the form. */
export const optionalString = z
  .string()
  .optional()
  .transform((s) => (s ?? "").trim());

/** Required `datetime-local` value (`yyyy-MM-ddTHH:mm`) — the meeting's slot. */
export const scheduledAtField = z
  .string()
  .optional()
  .transform((s) => (s ?? "").trim())
  .refine((s) => s.length > 0, { message: "Pick a date and time" });

/** Optional http(s) meeting link. */
export const meetingLinkField = optionalString.refine((s) => s === "" || /^https?:\/\//i.test(s), {
  message: "Must start with http:// or https://",
});

/** Selected interviewer user uuids. */
export const interviewersField = z.array(z.string()).default([]);
