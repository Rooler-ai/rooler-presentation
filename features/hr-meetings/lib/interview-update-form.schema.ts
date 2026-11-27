import { z } from "zod";

import { InterviewStatus, InterviewType } from "@/shared/api/generated/models";

import {
  interviewersField,
  meetingLinkField,
  optionalString,
  scheduledAtField,
} from "./interview-form-fields";

export const interviewUpdateFormSchema = z.object({
  title: z
    .string()
    .optional()
    .transform((s) => (s ?? "").trim())
    .refine((s) => s.length > 0, { message: "Title is required" }),
  status: z.nativeEnum(InterviewStatus),
  interview_type: z.nativeEnum(InterviewType),
  scheduled_at: scheduledAtField,
  duration_minutes: optionalString
    .refine((s) => s === "" || /^\d+$/.test(s), { message: "Whole minutes only" })
    .refine((s) => s === "" || Number(s) > 0, { message: "Must be at least 1" }),
  location: optionalString,
  meeting_link: meetingLinkField,
  feedback: optionalString,
  interviewer_user_uuids: interviewersField,
});

export type InterviewUpdateFormValues = z.infer<typeof interviewUpdateFormSchema>;
