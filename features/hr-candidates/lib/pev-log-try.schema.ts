import { z } from "zod";

import type { PevAttemptBodyChannel, PevAttemptBodyResult } from "@/shared/api/generated/models";

/** How a try went out — the backend's `ATTEMPT_CHANNELS` ("phone" is the same as "call"). */
export const PEV_TRY_CHANNEL_OPTIONS = [
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "fax", label: "Fax" },
  { value: "mail", label: "Mail" },
  { value: "other", label: "Other" },
] as const satisfies ReadonlyArray<{ value: PevAttemptBodyChannel; label: string }>;

/** How it went — the backend's `ATTEMPT_RESULTS`, worded as its tries list words them. */
export const PEV_TRY_RESULT_OPTIONS = [
  { value: "no_answer", label: "No answer" },
  { value: "voicemail", label: "No answer, left a voicemail" },
  { value: "no_reply", label: "No reply" },
  { value: "delivered", label: "Delivered, no reply" },
  { value: "sent", label: "Sent" },
  { value: "answered", label: "Answered" },
  { value: "failed", label: "Failed" },
] as const satisfies ReadonlyArray<{ value: PevAttemptBodyResult; label: string }>;

const CHANNELS = PEV_TRY_CHANNEL_OPTIONS.map((option) => option.value);
const RESULTS = PEV_TRY_RESULT_OPTIONS.map((option) => option.value) as string[];

/**
 * "Log a try" — a follow-up made outside Rooler for the good-faith record (a
 * call, a fax sent by hand): how, how it went (optional) and what was done,
 * with the backend's sentences (`log_attempt`).
 */
export const pevLogTrySchema = z.object({
  channel: z
    .string()
    .refine((value) => (CHANNELS as string[]).includes(value), "Choose how you tried."),
  result: z
    .string()
    // "" = not said; the command sends it as null.
    .refine((value) => value === "" || RESULTS.includes(value), "Choose how it went."),
  note: z
    .string()
    .trim()
    .min(1, "Say what you did, for the good-faith record.")
    .max(2000, "Keep it under 2000 characters."),
});

export type PevLogTryInput = z.input<typeof pevLogTrySchema>;
export type PevLogTryValues = z.output<typeof pevLogTrySchema>;

export const PEV_LOG_TRY_DEFAULTS: PevLogTryInput = { channel: "call", result: "", note: "" };
