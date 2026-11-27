import { z } from "zod";

/**
 * "Decide fault" / "Change decision" — the company's own fault decision on an
 * incident file (`POST /safety/incident-files/{uuid}/fault`, handoff 11 §1).
 * The messages are the backend's 422 sentences, so the form and the server
 * say the same thing.
 */

export const FAULT_DECISIONS = ["at_fault", "not_at_fault", "shared"] as const;
export type FaultDecisionValue = (typeof FAULT_DECISIONS)[number];

export const FAULT_BASIS = [
  "police_report",
  "citation",
  "camera_video",
  "driver_statement",
  "witness",
  "delivery_receipt",
  "insurer_finding",
  "other",
] as const;

export const FAULT_NOTE_MAX = 4000;
export const FAULT_REASON_MAX = 2000;

/** A whole number 1–99 typed as text ("" = not entered). */
const isSharePercent = (value: string): boolean => {
  if (!/^\d{1,2}$/.test(value.trim())) return false;
  const n = Number(value);
  return n >= 1 && n <= 99;
};

export const faultDecisionFormSchema = z
  .object({
    /** `""` = not chosen yet. */
    decision: z.enum(["", ...FAULT_DECISIONS]),
    basis: z.array(z.string()),
    note: z.string().trim().max(FAULT_NOTE_MAX, `Keep the note to ${FAULT_NOTE_MAX} characters.`),
    /** The driver's part (Shared only), as typed. */
    share_percent: z.string(),
    reason: z
      .string()
      .trim()
      .max(FAULT_REASON_MAX, `Keep the reason to ${FAULT_REASON_MAX} characters.`),
    /** A decision already exists — the reason is then required. Not sent. */
    changing: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.decision === "") {
      ctx.addIssue({ code: "custom", path: ["decision"], message: "Choose the decision." });
    }
    if (values.basis.length === 0) {
      ctx.addIssue({ code: "custom", path: ["basis"], message: "Choose what it’s based on." });
    }
    if (values.note === "") {
      ctx.addIssue({ code: "custom", path: ["note"], message: "Write what the record shows." });
    }
    if (values.decision === "shared" && !isSharePercent(values.share_percent)) {
      ctx.addIssue({
        code: "custom",
        path: ["share_percent"],
        message: "Enter the driver’s part as 1 to 99%.",
      });
    }
    if (values.changing && values.reason === "") {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "Say why the decision changed." });
    }
  });

export type FaultDecisionFormValues = z.infer<typeof faultDecisionFormSchema>;
