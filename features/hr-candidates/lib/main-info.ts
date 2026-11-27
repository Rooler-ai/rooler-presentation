/*
 * The rail's "Main info" card: where each row's value comes from, and how its
 * edit dialog splits one save between the two records that hold the answers.
 *
 *  - Identity and contact the person record owns (name, middle name, email,
 *    phone, date of birth, SSN): the person first (`GET /hr/hiring/persons/{uuid}`),
 *    then the application's "Application details" rows, then the candidate. The
 *    person comes first because `PATCH /persons` is what the card edits and it
 *    never rewrites the application's answers — reading the application first
 *    would hide every save. Signing (and any staff edit of the application)
 *    copies these answers onto the person, so the two agree until staff fix one.
 *  - Answers only the application holds (secondary phone, contact preference,
 *    best time, emergency contact): the application first, then the person
 *    (its secondary phone, preference and best time), else nothing.
 */

import type {
  AppHrSchemasCandidateCandidateRead as CandidateRead,
  PersonRead,
  PersonUpdate,
} from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { isE164, toE164 } from "@/shared/schemas";

import type { CandidateApplication } from "../model/candidate-application";
import {
  buildSectionForm,
  type ApplicationEditPage,
  type ApplicationFormDefinition,
} from "./application-edit";

// ── row values ─────────────────────────────────────────────────────────────────

export interface MainInfoValues {
  /** First and last name — the middle name has its own row. */
  name: string | null;
  middleName: string | null;
  email: string | null;
  phone: string | null;
  secondaryPhone: string | null;
  /** "Mar 22, 1988", or "••/••/1988" when only the year may be shown. */
  dateOfBirth: string | null;
  /** Always masked — "•••-••-6291". */
  ssn: string | null;
  contactPreference: string | null;
  bestTime: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  emergencyRelationship: string | null;
}

export interface MainInfoSources {
  candidate: Pick<CandidateRead, "full_name" | "email" | "phone" | "date_of_birth">;
  /** Absent without `person:read` or before the case names its person. */
  person?: PersonRead | null;
  application?: Pick<CandidateApplication, "source" | "details"> | null;
}

/** The person's stored choices — the same options as the application's page 1. */
const CONTACT_PREFERENCE_LABELS: Record<string, string> = {
  text: "Text",
  call: "Call",
  email: "Email",
};
const BEST_TIME_LABELS: Record<string, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  any: "Any time",
};

/** Blank and the server's "—" read as nothing. */
const clean = (value: string | null | undefined): string | null => {
  const text = value?.trim();
  return text && text !== "—" ? text : null;
};

const first = (...values: (string | null | undefined)[]): string | null => {
  for (const value of values) {
    const text = clean(value);
    if (text) return text;
  }
  return null;
};

const joinName = (...parts: (string | null | undefined)[]): string | null =>
  clean(parts.map(clean).filter(Boolean).join(" "));

/** "+15550197734" → "(555) 019-7734"; anything else as given (the backend's `phone_display`). */
export const formatUsPhone = (value: string | null | undefined): string | null => {
  const text = clean(value);
  if (!text) return null;
  const match = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(text);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : text;
};

const US_DATE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/** "03/22/1988" → "1988-03-22"; anything else (an ISO date, null) passes through. */
const isoFromUsDate = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const match = US_DATE.exec(value);
  return match ? `${match[3]}-${match[1]}-${match[2]}` : value;
};

/**
 * A date of birth as the card shows it: "03/22/1988" (the person and the
 * application) or "1988-03-22" (the candidate) → "Mar 22, 1988"; the masked
 * "••/••/1988" stays as sent — only the year may be shown.
 */
export const displayDateOfBirth = (value: string | null | undefined): string | null => {
  const text = clean(value);
  if (!text) return null;
  if (text.includes("•")) return text;
  const formatted = formatDate(isoFromUsDate(text));
  return formatted === "—" ? text : formatted;
};

/** The application's rows by key — only when it holds answers (`signed` or `draft`). */
const applicationRows = (
  application: MainInfoSources["application"],
): Record<string, string | null> =>
  application && application.source !== "empty"
    ? Object.fromEntries((application.details ?? []).map((row) => [row.key, row.value]))
    : {};

export function resolveMainInfo({
  candidate,
  person,
  application,
}: MainInfoSources): MainInfoValues {
  const app = applicationRows(application);
  const secondaryPhone = person?.phones?.find(
    (phone) => (phone as { kind?: unknown }).kind === "secondary",
  ) as { value?: unknown } | undefined;

  return {
    name: first(
      joinName(person?.legal_first_name, person?.legal_last_name),
      person?.display_name,
      joinName(app.first_name, app.last_name),
      candidate.full_name,
    ),
    middleName: first(person?.legal_middle_name, app.middle_name),
    email: first(person?.email, app.email, candidate.email),
    phone: first(formatUsPhone(person?.phone_e164), app.phone, candidate.phone),
    secondaryPhone: first(
      app.secondary_phone,
      formatUsPhone(typeof secondaryPhone?.value === "string" ? secondaryPhone.value : null),
    ),
    dateOfBirth: displayDateOfBirth(
      first(person?.date_of_birth, app.date_of_birth, candidate.date_of_birth),
    ),
    ssn: first(person?.ssn, app.ssn),
    contactPreference: first(
      app.contact_preference,
      person?.contact_preference
        ? (CONTACT_PREFERENCE_LABELS[person.contact_preference] ?? person.contact_preference)
        : null,
    ),
    bestTime: first(
      app.best_time,
      person?.best_time ? (BEST_TIME_LABELS[person.best_time] ?? person.best_time) : null,
    ),
    emergencyName: clean(app.emergency_contact_name),
    emergencyPhone: clean(app.emergency_contact_phone),
    emergencyRelationship: clean(app.emergency_contact_relationship),
  };
}

// ── the edit: person part (`PATCH /hr/hiring/persons/{uuid}`) ─────────────────

/** The person fields of the dialog, as its inputs hold them. */
export interface MainInfoPersonForm {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  /** YYYY-MM-DD; only with `person:read_pii`. */
  dateOfBirth: string;
  /** Typed only to replace it — blank keeps the one on file. */
  ssn: string;
}

/** The form's starting point from the person (and what the patch is diffed against). */
export function toPersonForm(person: PersonRead | null | undefined): MainInfoPersonForm {
  const dob = person?.date_of_birth ?? "";
  return {
    firstName: person?.legal_first_name ?? "",
    middleName: person?.legal_middle_name ?? "",
    lastName: person?.legal_last_name ?? "",
    email: person?.email ?? "",
    phone: formatUsPhone(person?.phone_e164) ?? "",
    // "••/••/1988" without read_pii: unknown, so blank (and never sent).
    dateOfBirth: dob && !dob.includes("•") ? (isoFromUsDate(dob) ?? "") : "",
    ssn: "",
  };
}

/** SSN as typed: nine digits, dashes optional. */
export const SSN_PATTERN = /^\d{3}-?\d{2}-?\d{4}$/;

/** A phone the server can store (blank is fine — it clears). */
export const isPhoneLike = (value: string): boolean => value.trim() === "" || isE164(toE164(value));

/**
 * The `PersonUpdate` body: only what differs from where the form started (the
 * server applies `exclude_unset`). A cleared field goes as `null`; the phone is
 * compared as E.164 so "(555) 019-7734" vs "5550197734" is no change. The date
 * of birth and the SSN only with `person:read_pii` (the server's 403 otherwise),
 * and the SSN only when one was typed — `null` would clear it.
 */
export function buildPersonPatch(
  values: MainInfoPersonForm,
  baseline: MainInfoPersonForm,
  { canEditPii }: { canEditPii: boolean },
): PersonUpdate {
  const patch: PersonUpdate = {};
  const text = (value: string) => value.trim() || null;
  const changed = (a: string, b: string) => a.trim() !== b.trim();

  if (changed(values.firstName, baseline.firstName))
    patch.legal_first_name = text(values.firstName);
  if (changed(values.middleName, baseline.middleName))
    patch.legal_middle_name = text(values.middleName);
  if (changed(values.lastName, baseline.lastName)) patch.legal_last_name = text(values.lastName);
  if (values.email.trim().toLowerCase() !== baseline.email.trim().toLowerCase())
    patch.email = text(values.email);
  if (toE164(values.phone) !== toE164(baseline.phone)) patch.phone_e164 = text(values.phone);
  if (canEditPii) {
    if (changed(values.dateOfBirth, baseline.dateOfBirth))
      patch.date_of_birth = text(values.dateOfBirth);
    const ssn = values.ssn.trim();
    if (ssn) patch.ssn = ssn;
  }
  return patch;
}

// ── the edit: application part (`PATCH …/application`, section `details`) ────

/**
 * The page-1 answers the card edits through the application's `details` section
 * — the ones the person record does not own — in the definition's order.
 */
export const MAIN_INFO_APPLICATION_KEYS: ReadonlySet<string> = new Set([
  "phone2",
  "contactPref",
  "bestTime",
  "emergencyName",
  "emergency",
  "emergencyRel",
]);

/**
 * The `details` section form cut down to those answers — the shared section
 * machinery (`toEditValues`, `buildEditPayload`) then works on it unchanged, so
 * nothing else of page 1 (names, DOB, SSN, work authorization) is ever sent.
 */
export function mainInfoApplicationPages(
  definition: ApplicationFormDefinition,
): ApplicationEditPage[] {
  return buildSectionForm(definition, "details").map((page) => ({
    ...page,
    items: page.items.filter(
      (item) => item.kind === "field" && MAIN_INFO_APPLICATION_KEYS.has(item.field.key),
    ),
  }));
}
