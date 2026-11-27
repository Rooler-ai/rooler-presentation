/**
 * The insurer's decision page (`/hiring/insurance-notices/{token}`): the notice
 * as the page reads it, the decision form and what the page shows when.
 *
 * The generated client types `driver` as an open dict; the backend builds it in
 * `services/insurance.page_view` with the date of birth and CDL number already
 * masked ("••/••/1988", "•••• 4821") — they are shown as they come.
 */

import { z } from "zod";

import type { PublicInsuranceNotice } from "@/shared/api/generated/models";

export type InsuranceNoticeDriver = {
  driverName: string | null;
  /** Masked by the backend: "••/••/1988". */
  dateOfBirth: string | null;
  /** Masked by the backend: "•••• 4821". */
  cdlNumber: string | null;
  cdlState: string | null;
  cdlClass: string | null;
  /** ISO date. */
  cdlExpires: string | null;
  endorsements: string[];
  experienceYears: number | null;
  /** ISO date. */
  startDate: string | null;
  position: string | null;
  /** The driving record went with the email (never on the page). */
  mvrShared: boolean;
};

export type InsuranceNotice = Omit<PublicInsuranceNotice, "driver"> & {
  driver: InsuranceNoticeDriver;
};

export type InsuranceDecision = "approved" | "declined";

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value : null;

const numberOrNull = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
};

/** The backend's open `driver` dict → the fields the page knows; anything else is ignored. */
export function readInsuranceNoticeDriver(raw: unknown): InsuranceNoticeDriver {
  const d = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    driverName: text(d.driver_name),
    dateOfBirth: text(d.date_of_birth),
    cdlNumber: text(d.cdl_number),
    cdlState: text(d.cdl_state),
    cdlClass: text(d.cdl_class),
    cdlExpires: text(d.cdl_expires),
    endorsements: Array.isArray(d.endorsements)
      ? d.endorsements.filter((e): e is string => typeof e === "string" && e.trim() !== "")
      : [],
    experienceYears: numberOrNull(d.experience_years),
    startDate: text(d.start_date),
    position: text(d.position),
    mvrShared: d.mvr_shared === true,
  };
}

export const readInsuranceNotice = (raw: PublicInsuranceNotice): InsuranceNotice => ({
  ...raw,
  driver: readInsuranceNoticeDriver(raw.driver),
});

/** "approved" / "declined" (the backend also accepts "approve" / "decline" on the way in). */
export function decisionOf(value: string | null | undefined): InsuranceDecision | null {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "approved" || v === "approve") return "approved";
  if (v === "declined" || v === "decline") return "declined";
  return null;
}

/**
 * What the page shows, in this order: a recorded decision; a cancelled or
 * expired notice; a notice that asks for no decision; the decision form; else
 * the information alone (e.g. a draft).
 */
export type InsuranceNoticeView = "decided" | "closed" | "info" | "decide";

export function insuranceNoticeView(
  notice: Pick<InsuranceNotice, "decision" | "status" | "requires_approval" | "can_decide">,
): InsuranceNoticeView {
  if (decisionOf(notice.decision)) return "decided";
  if (notice.status === "cancelled" || notice.status === "expired") return "closed";
  if (!notice.requires_approval) return "info";
  return notice.can_decide ? "decide" : "info";
}

/** "6 years" / "1 year" / "2.5 years". */
export function experienceText(years: number | null): string | null {
  if (years === null || years < 0) return null;
  const rounded = Math.round(years * 10) / 10;
  return `${rounded} ${rounded === 1 ? "year" : "years"}`;
}

/** "Class A · TX". */
export function cdlClassStateText(driver: Pick<InsuranceNoticeDriver, "cdlClass" | "cdlState">) {
  const parts = [driver.cdlClass ? `Class ${driver.cdlClass}` : null, driver.cdlState].filter(
    Boolean,
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}

// ── the decision form ────────────────────────────────────────────────────────────────

export const NAME_REQUIRED = "Enter your name.";
export const REASON_REQUIRED = "Tell the carrier why you are declining the driver.";

/** Mirrors `PublicDecisionIn`, so the backend's 422 never reaches the reader. */
export const insuranceDecisionSchema = z
  .object({
    decision: z.enum(["approved", "declined"]),
    name: z.string().trim().min(1, NAME_REQUIRED).max(255, "Keep your name under 255 characters."),
    title: z.string().trim().max(255, "Keep your title under 255 characters."),
    reason: z.string().trim().max(2000, "Keep the reason under 2,000 characters."),
    note: z.string().trim().max(2000, "Keep the note under 2,000 characters."),
  })
  .superRefine((values, ctx) => {
    if (values.decision === "declined" && values.reason === "") {
      ctx.addIssue({ code: "custom", path: ["reason"], message: REASON_REQUIRED });
    }
  });

export type InsuranceDecisionValues = z.input<typeof insuranceDecisionSchema>;

export const emptyInsuranceDecision = (decision: InsuranceDecision): InsuranceDecisionValues => ({
  decision,
  name: "",
  title: "",
  reason: "",
  note: "",
});

export type InsuranceDecisionBody = {
  decision: InsuranceDecision;
  name: string;
  title: string | null;
  reason: string | null;
  note: string | null;
};

const orNull = (value: string) => (value.trim() === "" ? null : value.trim());

/** Trimmed, empty → null; an approval sends no reason. */
export function toInsuranceDecisionBody(values: InsuranceDecisionValues): InsuranceDecisionBody {
  return {
    decision: values.decision,
    name: values.name.trim(),
    title: orNull(values.title),
    reason: values.decision === "declined" ? orNull(values.reason) : null,
    note: orNull(values.note),
  };
}
