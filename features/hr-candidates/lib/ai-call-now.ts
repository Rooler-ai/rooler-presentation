import { z } from "zod";

import {
  AICallNowBodyPurpose,
  type AICallNowBody,
  type AICallNowRead,
} from "@/shared/api/generated/models";

import { aiCallTimeOf } from "./board-fields";

/**
 * "AI call" — `POST /hr/hiring-cases/{uuid}/ai-call` (FRONTEND-306): an
 * automated call to the driver now, about a purpose (left out = automatic: the
 * screening call for a lead nobody has reached, else the first outstanding
 * item, else a check-in) plus the recruiter's own questions (up to 1000
 * characters). A call already scheduled is replaced by this one.
 */

/** The select's "Automatic" — Radix can't take an empty value, so the purpose is left out for it. */
export const AI_CALL_AUTOMATIC = "auto";

export const AI_CALL_INSTRUCTIONS_MAX = 1000;

const PURPOSE_LABEL: Record<NonNullable<AICallNowBodyPurpose>, string> = {
  screen: "Screening call",
  check_in: "Check-in",
  application_unsigned: "Unfinished application",
  consents_unsigned: "Consents not signed",
  cdl_photos_requested: "CDL photos",
  clearinghouse_consent: "Clearinghouse consent",
  signature_waiting_driver: "Signature waiting",
  email_bounced: "Email bouncing",
  position_not_set: "Position not set",
};

/** The purpose select's options, Automatic first. */
export const AI_CALL_PURPOSE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: AI_CALL_AUTOMATIC, label: "Automatic" },
  ...Object.values(AICallNowBodyPurpose).map((value) => ({
    value,
    label: PURPOSE_LABEL[value],
  })),
];

const PURPOSE_VALUES = [AI_CALL_AUTOMATIC, ...Object.values(AICallNowBodyPurpose)] as [
  string,
  ...string[],
];

export const aiCallSchema = z.object({
  purpose: z.enum(PURPOSE_VALUES),
  instructions: z
    .string()
    .trim()
    .max(
      AI_CALL_INSTRUCTIONS_MAX,
      `Keep it under ${AI_CALL_INSTRUCTIONS_MAX.toLocaleString("en-US")} characters.`,
    ),
});

export type AiCallInput = z.input<typeof aiCallSchema>;
export type AiCallValues = z.output<typeof aiCallSchema>;

export const EMPTY_AI_CALL_VALUES: AiCallInput = { purpose: AI_CALL_AUTOMATIC, instructions: "" };

/** The body: Automatic leaves the purpose out, blank instructions are left out. */
export const toAiCallBody = (values: AiCallValues): AICallNowBody => {
  const body: AICallNowBody = {};
  if (values.purpose !== AI_CALL_AUTOMATIC) {
    body.purpose = values.purpose as NonNullable<AICallNowBodyPurpose>;
  }
  const instructions = values.instructions.trim();
  if (instructions) body.instructions = instructions;
  return body;
};

/**
 * The success toast: dialing now, or — outside 8 AM–8 PM for the driver —
 * scheduled for the next try, in the reader's time.
 */
export const aiCallToastOf = (answer: AICallNowRead, now: Date = new Date()): string => {
  if (answer.placed) return "Calling now";
  const at = aiCallTimeOf(answer.ai_call?.next_attempt_at, now);
  return `Outside 8 AM–8 PM for the driver. Scheduled for ${at ?? "8 AM in their time zone"}`;
};
