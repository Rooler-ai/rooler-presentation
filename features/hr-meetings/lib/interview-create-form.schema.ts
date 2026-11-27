import { z } from "zod";

import { InterviewType } from "@/shared/api/generated/models";

import {
  interviewersField,
  meetingLinkField,
  optionalString,
  scheduledAtField,
} from "./interview-form-fields";

export const interviewCreateFormSchema = z.object({
  candidate_uuid: z
    .string()
    .optional()
    .transform((s) => (s ?? "").trim())
    .refine((s) => s.length > 0, { message: "Pick a candidate" }),
  interview_type: z.nativeEnum(InterviewType),
  title: optionalString,
  scheduled_at: scheduledAtField,
  duration_minutes: optionalString
    .refine((s) => s === "" || /^\d+$/.test(s), { message: "Whole minutes only" })
    .refine((s) => s === "" || (Number(s) >= 1 && Number(s) <= 1440), {
      message: "1–1440 minutes",
    }),
  location: optionalString,
  meeting_link: meetingLinkField,
  interviewer_user_uuids: interviewersField,
  /** Calendars to save the meeting to (e.g. ["google-calendar", "outlook"]). */
  calendar_providers: z.array(z.string()),
});

export type InterviewCreateFormValues = z.infer<typeof interviewCreateFormSchema>;
