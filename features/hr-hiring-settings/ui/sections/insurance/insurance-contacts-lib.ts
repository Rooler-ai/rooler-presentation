import type { InsuranceContactCreate, InsuranceContactUpdate } from "@/shared/api/generated/models";
import {
  INSURANCE_CONTACT_COVERAGES,
  INSURANCE_CONTACT_NOTICES,
  type InsuranceContactCoverageValue,
  type InsuranceContactFormValues,
  type InsuranceContactNoticeValue,
} from "@/shared/schemas";

import type { InsuranceContact } from "../../../model/types";

/** Contact `coverage` → its label (the backend's `coverage_labels` wording). */
export const COVERAGE_LABELS: Record<InsuranceContactCoverageValue, string> = {
  auto_liability: "Auto liability",
  physical_damage: "Physical damage",
  cargo: "Cargo",
  occupational_accident: "Occupational accident",
  workers_comp: "Workers’ comp",
  general_liability: "General liability",
};

/** Contact `notices` → its label in the dialog. */
export const NOTICE_LABELS: Record<InsuranceContactNoticeValue, string> = {
  hire: "New hires",
  leave: "Drivers who leave",
};

const isCoverage = (value: string): value is InsuranceContactCoverageValue =>
  (INSURANCE_CONTACT_COVERAGES as readonly string[]).includes(value);
const isNotice = (value: string): value is InsuranceContactNoticeValue =>
  (INSURANCE_CONTACT_NOTICES as readonly string[]).includes(value);

/** The coverage pills of a row — the backend's labels, else ours, else the raw key. */
export const coverageLabelsOf = (contact: InsuranceContact): string[] => {
  const coverage = contact.coverage ?? [];
  const labels = contact.coverage_labels ?? [];
  if (labels.length === coverage.length && labels.length > 0) return labels;
  return coverage.map((value) => (isCoverage(value) ? COVERAGE_LABELS[value] : value));
};

/** "Gets notices for": "New hires and drivers who leave" / "New hires" / "Drivers who leave" / "—". */
export const describeNotices = (notices: readonly string[] | undefined): string => {
  const hire = notices?.includes("hire") ?? false;
  const leave = notices?.includes("leave") ?? false;
  if (hire && leave) return "New hires and drivers who leave";
  if (hire) return NOTICE_LABELS.hire;
  if (leave) return NOTICE_LABELS.leave;
  return "—";
};

/** The contacts that get new-hire notices — the ones the insurance step sends to. */
export const hireContactsOf = (contacts: readonly InsuranceContact[]): InsuranceContact[] =>
  contacts.filter((contact) => contact.notices?.includes("hire"));

const joinNames = (names: readonly string[]): string => {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
};

/**
 * The recipients line under "What each contact gets" — the case card's
 * `recipients_note` wording: "Goes to Dana Whitfield and Luis Romero. Sent
 * automatically." With auto-send off a draft waits for someone to send it.
 */
export const buildRecipientsNote = (
  hireContactNames: readonly string[],
  autoSend: boolean,
): string => {
  if (hireContactNames.length === 0) return "No contact gets new-hire notices yet.";
  const how = autoSend ? "Sent automatically." : "You review and send it.";
  return `Goes to ${joinNames(hireContactNames)}. ${how}`;
};

// ── dialog values ⇄ API ─────────────────────────────────────────────────────────

export const emptyContactForm = (): InsuranceContactFormValues => ({
  name: "",
  email: "",
  company_name: "",
  policy_number: "",
  phone: "",
  coverage: [],
  notices: ["hire"],
  notes: "",
});

export const contactToForm = (contact: InsuranceContact): InsuranceContactFormValues => ({
  name: contact.name,
  email: contact.email,
  company_name: contact.company_name,
  policy_number: contact.policy_number ?? "",
  phone: contact.phone ?? "",
  coverage: (contact.coverage ?? []).filter(isCoverage),
  notices: (contact.notices ?? []).filter(isNotice),
  notes: contact.notes ?? "",
});

const orNull = (value: string): string | null => (value.trim() ? value.trim() : null);

export const contactFormToCreate = (
  values: InsuranceContactFormValues,
): InsuranceContactCreate => ({
  name: values.name.trim(),
  email: values.email.trim(),
  company_name: values.company_name.trim(),
  policy_number: orNull(values.policy_number),
  phone: orNull(values.phone),
  coverage: [...values.coverage],
  notices: [...values.notices],
  notes: orNull(values.notes),
});

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/** PATCH body: only what differs from the loaded contact (empty = nothing changed). */
export const contactFormToUpdate = (
  values: InsuranceContactFormValues,
  initial: InsuranceContactFormValues,
): InsuranceContactUpdate => {
  const next = contactFormToCreate(values);
  const before = contactFormToCreate(initial);
  const body: InsuranceContactUpdate = {};
  for (const key of ["name", "email", "company_name", "policy_number", "phone", "notes"] as const) {
    if (next[key] !== before[key]) body[key] = next[key];
  }
  if (!sameSet(next.coverage ?? [], before.coverage ?? [])) body.coverage = next.coverage;
  if (!sameSet(next.notices ?? [], before.notices ?? [])) body.notices = next.notices;
  return body;
};

// ── 422s of a contact create / PATCH ───────────────────────────────────────────

export type ContactFieldError = { field: keyof InsuranceContactFormValues; message: string };
export type ContactValidationFailure = { fields: ContactFieldError[]; root: string[] };

const CONTACT_FIELDS = new Set<string>(Object.keys(emptyContactForm()));
const VALUE_ERROR_PREFIX = /^Value error,\s*/i;

type ResponseLike = { status?: number; data?: unknown };

/** The axios response behind an error (raw axios error, or an app error's `originalError`). */
const responseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? responseOf(original) : undefined;
};

/**
 * Reads a contact 422 (guide 11): FastAPI's list `detail: [{loc, msg}]` — each
 * message ("Value error, " stripped) lands on its field (`loc` names a dialog
 * field), the rest on the dialog root — or a plain string (a PATCH whose merged
 * contact is invalid), which goes to the root. Anything else → `null`.
 */
export const readContactValidationFailure = (error: unknown): ContactValidationFailure | null => {
  const response = responseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;

  if (typeof detail === "string") {
    return detail.trim() ? { fields: [], root: [detail.trim()] } : null;
  }
  if (!Array.isArray(detail)) return null;

  const fields: ContactFieldError[] = [];
  const root: string[] = [];
  for (const item of detail) {
    if (typeof item !== "object" || item === null) continue;
    const { loc, msg } = item as { loc?: unknown; msg?: unknown };
    const message = typeof msg === "string" ? msg.replace(VALUE_ERROR_PREFIX, "").trim() : "";
    if (!message) continue;
    const field = Array.isArray(loc)
      ? loc.find((part): part is string => typeof part === "string" && CONTACT_FIELDS.has(part))
      : undefined;
    if (field && !fields.some((entry) => entry.field === field)) {
      fields.push({ field: field as keyof InsuranceContactFormValues, message });
    } else if (!field) {
      root.push(message);
    }
  }
  return fields.length > 0 || root.length > 0 ? { fields, root } : null;
};
