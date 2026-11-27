import { z } from "zod";

import type {
  AppFleetInsuranceSchemasNoticesPublicDecisionIn,
  PublicCoverage,
  PublicUnit,
  PublicUnitNotice,
} from "@/shared/api/generated/models";
import { httpStatusOf } from "@/shared/lib";
import { formatDate, formatDateTime, capitalize } from "@/shared/lib/format";

/**
 * Pure helpers of the insurer's unit-notice page (`/insurance/unit-notice/{token}`):
 * how a failure reads, the ask, the ACORD lines, what the page shows when and
 * the decision form. No React, no I/O.
 */

// ── failures ─────────────────────────────────────────────────────────────────

/**
 * What a failed call means for the page (`docs/guides/fleet/05-…`, "Errors"):
 * - `not-found` — 404: unknown link;
 * - `gone` — 410: the 30-day link expired;
 * - `conflict` — 409: a different answer was already given, or the notice was cancelled;
 * - `invalid` — 422: the answer doesn't fit the notice (`removed` on an add);
 * - `rate-limited` — 429: 30 per IP / 10 per token per minute;
 * - `other` — network or server: retry.
 */
export type UnitNoticeErrorKind =
  "not-found" | "gone" | "conflict" | "invalid" | "rate-limited" | "other";

export function unitNoticeErrorKind(error: unknown): UnitNoticeErrorKind {
  switch (httpStatusOf(error)) {
    case 404:
      return "not-found";
    case 410:
      return "gone";
    case 409:
      return "conflict";
    case 422:
      return "invalid";
    case 429:
      return "rate-limited";
    default:
      return "other";
  }
}

// ── the ask ──────────────────────────────────────────────────────────────────

const kindWord = (kind: string) => {
  const word = kind.trim().toLowerCase().replace(/_/g, " ");
  return word || "unit";
};

/** "truck 226" — else "the truck with VIN …", else "this truck". */
export function unitLabel(unit: Pick<PublicUnit, "kind" | "number" | "vin">): string {
  const kind = kindWord(unit.kind);
  const number = unit.number?.trim();
  if (number) return `${kind} ${number}`;
  const vin = unit.vin?.trim();
  if (vin) return `the ${kind} with VIN ${vin}`;
  return `this ${kind}`;
}

/** "policy PD-1 (Physical damage, Progressive)" — else "the Physical damage policy (Progressive)". */
export function policyLabel(
  coverage: Pick<PublicCoverage, "label" | "insurer" | "policy_number">,
): string {
  const details = [coverage.label?.trim(), coverage.insurer?.trim()].filter(Boolean).join(", ");
  const number = coverage.policy_number?.trim();
  if (number) return details ? `policy ${number} (${details})` : `policy ${number}`;
  const label = coverage.label?.trim();
  const insurer = coverage.insurer?.trim();
  if (label) return insurer ? `the ${label} policy (${insurer})` : `the ${label} policy`;
  return insurer ? `the policy with ${insurer}` : "the policy";
}

/** "Acme Freight asks you to add truck 226 to policy PD-1 (Physical damage, Progressive)." */
export function askSentence(
  notice: Pick<PublicUnitNotice, "carrier" | "action" | "unit" | "coverage">,
): string {
  const carrier = notice.carrier.name?.trim() || "The carrier";
  const unit = unitLabel(notice.unit);
  const policy = policyLabel(notice.coverage);
  return notice.action === "remove"
    ? `${carrier} asks you to remove ${unit} from ${policy}.`
    : `${carrier} asks you to add ${unit} to ${policy}.`;
}

/** "Replacement unit" / "Additional unit" — the notice's case; unknown → none. */
export function caseLabel(value: string | null | undefined): string | null {
  switch (value) {
    case "replacement":
      return "Replacement unit";
    case "additional":
      return "Additional unit";
    default:
      return null;
  }
}

/** The dates that matter for the ask, formatted, in reading order; missing ones skipped. */
export function noticeDates(
  notice: Pick<PublicUnitNotice, "action" | "acquired_on" | "left_on" | "due_on">,
): { label: string; value: string }[] {
  const dates: { label: string; value: string | null | undefined }[] =
    notice.action === "remove"
      ? [{ label: "Left the fleet", value: notice.left_on }]
      : [{ label: "Acquired", value: notice.acquired_on }];
  dates.push({ label: "Answer by", value: notice.due_on });
  return dates
    .filter((date): date is { label: string; value: string } => Boolean(date.value))
    .map((date) => ({ label: date.label, value: formatDate(date.value) }))
    .filter((date) => date.value !== "—");
}

// ── the ACORD details ────────────────────────────────────────────────────────

/** One ACORD cell as text: empty → "—", booleans → Yes / No, lists joined. Numbers as they come. */
export function formatAcordValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value.trim() || "—";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    const parts = value.map(formatAcordValue).filter((part) => part !== "—");
    return parts.length > 0 ? parts.join(", ") : "—";
  }
  return "—";
}

/** The unit's ACORD 129 row as label → value, in `acord_fields` order (keys not listed are left out). */
export function acordLines(
  notice: Pick<PublicUnitNotice, "acord_fields" | "acord_row">,
): { key: string; label: string; value: string }[] {
  const row = notice.acord_row ?? {};
  return notice.acord_fields.map((field) => ({
    key: field.key,
    label: field.label,
    value: formatAcordValue(row[field.key]),
  }));
}

// ── what the page shows ──────────────────────────────────────────────────────

export type UnitDecision = AppFleetInsuranceSchemasNoticesPublicDecisionIn["decision"];

const DECISION_LABELS: Record<UnitDecision, string> = {
  added: "Added to the policy",
  removed: "Removed from the policy",
  declined: "Declined",
};

/** A known decision value, else null. */
export function decisionOf(value: string | null | undefined): UnitDecision | null {
  const v = (value ?? "").trim().toLowerCase();
  return v === "added" || v === "removed" || v === "declined" ? v : null;
}

/** The answers the backend offers (`decisions`), as choices; unknown values are dropped. */
export function decisionOptions(decisions: string[]): { value: UnitDecision; label: string }[] {
  const seen = new Set<UnitDecision>();
  for (const value of decisions) {
    const decision = decisionOf(value);
    if (decision) seen.add(decision);
  }
  return [...seen].map((value) => ({ value, label: DECISION_LABELS[value] }));
}

/**
 * What the page shows under the details, in this order: a recorded answer; the
 * form; a cancelled notice; one already confirmed another way (the uploaded
 * schedule); else a notice that isn't open for an answer.
 */
export type UnitNoticeView = "decided" | "decide" | "cancelled" | "confirmed" | "closed";

export function unitNoticeView(
  notice: Pick<PublicUnitNotice, "decision" | "can_decide" | "status">,
): UnitNoticeView {
  if (decisionOf(notice.decision)) return "decided";
  if (notice.can_decide) return "decide";
  if (notice.status === "cancelled") return "cancelled";
  if (notice.status === "confirmed") return "confirmed";
  return "closed";
}

/**
 * The outcome card's title. `mine` = answered on this page just now, so it
 * speaks to the agent; a later visit (or a forwarded link) reads neutrally.
 */
export function outcomeTitle(decision: UnitDecision, unit: string, mine: boolean): string {
  if (mine) {
    if (decision === "added") return `You added ${unit} to the policy`;
    if (decision === "removed") return `You removed ${unit} from the policy`;
    return `You declined the request for ${unit}`;
  }
  const subject = capitalize(unit);
  if (decision === "added") return `${subject} was added to the policy`;
  if (decision === "removed") return `${subject} was removed from the policy`;
  return `The request for ${unit} was declined`;
}

/** "Answered on Oct 24, 2026, 02:30 PM · effective Oct 20, 2026" — the parts that are known. */
export function outcomeLine(
  notice: Pick<PublicUnitNotice, "decided_at" | "effective_on">,
  decision: UnitDecision,
): string | null {
  const parts: string[] = [];
  if (notice.decided_at) {
    const when = formatDateTime(notice.decided_at);
    if (when !== "—") parts.push(`Answered on ${when}`);
  }
  if (decision !== "declined" && notice.effective_on) {
    const effective = formatDate(notice.effective_on);
    if (effective !== "—") parts.push(`effective ${effective}`);
  }
  if (parts.length === 0) return null;
  const line = parts.join(" · ");
  return capitalize(line);
}

// ── the decision form ────────────────────────────────────────────────────────

export const DECISION_REQUIRED = "Choose your answer.";

/** Mirrors `PublicDecisionIn`, so a malformed body never reaches the backend. */
export const unitDecisionSchema = z.object({
  decision: z
    .union([z.enum(["added", "removed", "declined"]), z.literal("")])
    .refine((value) => value !== "", DECISION_REQUIRED),
  effective_on: z
    .string()
    .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "Pick a date."),
  note: z.string().trim().max(2000, "Keep the note under 2,000 characters."),
});

export type UnitDecisionValues = z.input<typeof unitDecisionSchema>;

/** The date the answer takes effect, prefilled from the notice: acquired on (add) / left on (remove). */
export function defaultEffectiveOn(
  notice: Pick<PublicUnitNotice, "action" | "acquired_on" | "left_on">,
): string {
  const value = notice.action === "remove" ? notice.left_on : notice.acquired_on;
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

/** The form's first values: the only offered answer picked when there is just one. */
export function emptyUnitDecision(
  notice: Pick<PublicUnitNotice, "action" | "acquired_on" | "left_on" | "decisions">,
): UnitDecisionValues {
  const options = decisionOptions(notice.decisions);
  return {
    decision: options.length === 1 && options[0] ? options[0].value : "",
    effective_on: defaultEffectiveOn(notice),
    note: "",
  };
}

/** Trimmed; a decline sends no effective date; empty date / note are left out. */
export function toUnitDecisionBody(
  values: UnitDecisionValues & { decision: UnitDecision },
): AppFleetInsuranceSchemasNoticesPublicDecisionIn {
  const body: AppFleetInsuranceSchemasNoticesPublicDecisionIn = { decision: values.decision };
  if (values.decision !== "declined" && values.effective_on) {
    body.effective_on = values.effective_on;
  }
  const note = values.note.trim();
  if (note) body.note = note;
  return body;
}
