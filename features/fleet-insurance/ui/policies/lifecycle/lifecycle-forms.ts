import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  parseISO,
} from "date-fns";
import { z } from "zod";

import type {
  CancellationIn,
  PolicyRead,
  RenewIn,
  ReportingIn,
  ReportingInReportBasis,
} from "@/shared/api/generated/models";
import { toIsoDate } from "@/shared/lib/format";

/** The backend's upload cap for every file. */
export const POLICY_FILE_MAX_BYTES = 50 * 1024 * 1024;

const isEmail = (value: string) => z.email().safeParse(value).success;

// ── reporting ────────────────────────────────────────────────────────────────

export const REPORT_FREQUENCIES = ["none", "monthly", "quarterly"] as const;
/** "No audit month" in the select. */
export const NO_AUDIT_MONTH = "not_set";

/** `hasCoverages`: the API refuses to turn reporting on for a policy with none. */
export const reportingFormSchema = (hasCoverages: boolean) =>
  z
    .object({
      report_frequency: z.enum(REPORT_FREQUENCIES),
      report_basis: z.string(),
      report_due_day: z.string(),
      report_include_drivers: z.boolean(),
      report_include_trailers: z.boolean(),
      report_recipient_email: z.string().trim().max(255),
      audit_month: z.string(),
      send_automatically: z.boolean(),
    })
    .superRefine((v, ctx) => {
      if (v.report_frequency === "none") return;
      if (!hasCoverages) {
        ctx.addIssue({
          code: "custom",
          path: ["report_frequency"],
          message: "Add the policy's coverages first.",
        });
      }
      if (!v.report_basis) {
        ctx.addIssue({
          code: "custom",
          path: ["report_basis"],
          message: "Choose what's reported.",
        });
      }
      const day = Number(v.report_due_day);
      if (!Number.isInteger(day) || day < 1 || day > 28) {
        ctx.addIssue({
          code: "custom",
          path: ["report_due_day"],
          message: "Enter a day from 1 to 28.",
        });
      }
      if (v.report_recipient_email && !isEmail(v.report_recipient_email)) {
        ctx.addIssue({
          code: "custom",
          path: ["report_recipient_email"],
          message: "Enter a valid email.",
        });
      }
    });

export type ReportingFormValues = z.infer<ReturnType<typeof reportingFormSchema>>;

export const reportingToForm = (policy: PolicyRead): ReportingFormValues => ({
  report_frequency: REPORT_FREQUENCIES.find((f) => f === policy.report_frequency) ?? "none",
  report_basis: policy.report_basis ?? "",
  report_due_day: String(policy.report_due_day),
  report_include_drivers: policy.report_include_drivers,
  report_include_trailers: policy.report_include_trailers,
  report_recipient_email: policy.report_recipient_email ?? "",
  audit_month: policy.audit_month ? String(policy.audit_month) : NO_AUDIT_MONTH,
  send_automatically: policy.send_automatically,
});

/**
 * With reporting off the route resets every field it isn't sent, which is what
 * we want, except `send_automatically`: that one drives the unit notices, so it
 * goes along either way.
 */
export const reportingFormToBody = (v: ReportingFormValues): ReportingIn => {
  if (v.report_frequency === "none") {
    return {
      report_frequency: "none",
      report_basis: null,
      send_automatically: v.send_automatically,
    };
  }
  return {
    report_frequency: v.report_frequency,
    report_basis: v.report_basis as ReportingInReportBasis,
    report_due_day: Number(v.report_due_day),
    report_include_drivers: v.report_include_drivers,
    report_include_trailers: v.report_include_trailers,
    report_recipient_email: v.report_recipient_email.trim() || null,
    audit_month: v.audit_month === NO_AUDIT_MONTH ? null : Number(v.audit_month),
    send_automatically: v.send_automatically,
  };
};

// ── cancellation ─────────────────────────────────────────────────────────────

/** `startsOn`: the API refuses a date before the policy starts. */
export const cancellationFormSchema = (startsOn: string | null | undefined) =>
  z
    .object({
      effective_on: z.string().min(1, "Enter the date the coverage ends."),
      reason: z.string().trim().max(2000),
    })
    .superRefine((v, ctx) => {
      if (startsOn && v.effective_on && v.effective_on < startsOn) {
        ctx.addIssue({
          code: "custom",
          path: ["effective_on"],
          message: "This date is before the policy starts.",
        });
      }
    });

export type CancellationFormValues = z.infer<ReturnType<typeof cancellationFormSchema>>;

export const cancellationToForm = (policy: PolicyRead): CancellationFormValues => ({
  effective_on: policy.cancellation_effective_on ?? "",
  reason: policy.cancellation_reason ?? "",
});

/** A date of today or earlier cancels the policy the moment it's saved. */
export const cancelsAtOnce = (effectiveOn: string, today = toIsoDate(new Date())): boolean =>
  Boolean(effectiveOn) && effectiveOn <= today;

/**
 * `fileUuid` is what's stored: the API replaces the notice whole, so re-saving
 * without a new file has to send the one already on record.
 */
export const cancellationFormToBody = (
  v: CancellationFormValues,
  fileUuid: string | null,
): CancellationIn => ({
  effective_on: v.effective_on,
  reason: v.reason.trim() || null,
  file_uuid: fileUuid,
});

// ── renew ────────────────────────────────────────────────────────────────────

export const renewFormSchema = z
  .object({
    effective_on: z.string().min(1, "Enter the first day of the new term."),
    expires_on: z.string().min(1, "Enter the last day of the new term."),
    policy_number: z.string().trim().max(100),
    insurer_vendor_uuid: z.string().nullable(),
    copy_coverages: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.effective_on && v.expires_on && v.expires_on < v.effective_on) {
      ctx.addIssue({
        code: "custom",
        path: ["expires_on"],
        message: "The policy can't expire before it starts.",
      });
    }
  });

export type RenewFormValues = z.infer<typeof renewFormSchema>;

/** The same length as the current term, in whole months when it was one. */
const nextTermEnd = (start: string, end: string): string => {
  const [from, to] = [parseISO(start), parseISO(end)];
  const months = differenceInCalendarMonths(to, from);
  return toIsoDate(
    addMonths(from, months).getTime() === to.getTime()
      ? addMonths(to, months)
      : addDays(to, differenceInCalendarDays(to, from)),
  );
};

/** The new term picks up where this one ends and runs as long; a person can change either. */
export const renewToForm = (policy: PolicyRead): RenewFormValues => {
  const { effective_on: start, expires_on: end } = policy;
  return {
    effective_on: end ?? "",
    expires_on: start && end ? nextTermEnd(start, end) : "",
    policy_number: "",
    insurer_vendor_uuid: null,
    copy_coverages: true,
  };
};

export const renewFormToBody = (v: RenewFormValues): RenewIn => ({
  effective_on: v.effective_on,
  expires_on: v.expires_on,
  policy_number: v.policy_number.trim() || null,
  insurer_vendor_uuid: v.insurer_vendor_uuid || null,
  copy_coverages: v.copy_coverages,
});

// ── renewal drafts ───────────────────────────────────────────────────────────

export interface LossRunDraft {
  insurer: string;
  policyNumbers: string[];
  to: string[];
  addressedTo: "agent" | "insurer";
  agent: string | null;
  subject: string;
  body: string;
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

/** The drafts come as loose JSON (`loss_run_requests`). */
export const parseLossRunDrafts = (items: Array<Record<string, unknown>> = []): LossRunDraft[] =>
  items.map((item) => ({
    insurer: text(item.insurer),
    policyNumbers: texts(item.policy_numbers),
    to: texts(item.to),
    addressedTo: item.addressed_to === "agent" ? "agent" : "insurer",
    agent: text(item.agent) || null,
    subject: text(item.subject),
    body: text(item.body),
  }));
