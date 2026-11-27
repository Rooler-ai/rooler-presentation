import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
import { z } from "zod";

import type { Profile, ProfileUpdateRequest } from "../api/user-api";

/**
 * The Profile settings form. First and last name are required (they were
 * HTML-`required` before the form moved to react-hook-form); the rest is as typed.
 */
export const profileFormSchema = z.object({
  first_name: z.string().min(1, "Enter your first name"),
  last_name: z.string().min(1, "Enter your last name"),
  phone: z.string(),
  secondary_phone: z.string(),
  date_of_birth: z.date().optional(),
  is_online: z.boolean(),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export const profileToFormValues = (profile: Profile): ProfileFormValues => ({
  first_name: profile.first_name || "",
  last_name: profile.last_name || "",
  phone: profile.phone || "",
  secondary_phone: profile.secondary_phone || "",
  // A date-only value is a calendar day, not midnight UTC: `new Date("1990-05-17")`
  // is the evening of the 16th west of UTC, and every save moved the birthday back a day.
  date_of_birth: profile.date_of_birth ? parseIsoDate(profile.date_of_birth) : undefined,
  is_online: profile.is_online,
});

export const profileFormValuesToUpdate = (values: ProfileFormValues): ProfileUpdateRequest => ({
  first_name: values.first_name,
  last_name: values.last_name,
  phone: values.phone,
  // Unlike the other profile fields, `secondary_phone` treats an explicit
  // null as "clear it" — so an emptied input has to send null, not "".
  secondary_phone: values.secondary_phone.trim() || null,
  // A cleared date is left out (not sent as null), as before.
  date_of_birth: values.date_of_birth ? toIsoDate(values.date_of_birth) : undefined,
  is_online: values.is_online,
});
