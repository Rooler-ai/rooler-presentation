import type {
  CompanyHiringSettings,
  CompanyHiringSettingsSave,
} from "@/shared/api/generated/models";
import {
  ARCHIVE_REASON_GROUP_LABEL,
  ARCHIVE_REASON_LABEL,
  ARCHIVE_REASONS_BY_GROUP,
  DRUG_TEST_ARCHIVE_REASONS,
  NEVER_RESURFACE_REASONS,
  type ArchiveReasonGroupKey,
} from "@/entities/hr-pipeline";
import type { CompanyHiringSettingsFormValues } from "@/shared/schemas";

/** The card's day fields, in the order it shows them (`resurface_days` has its own block). */
export const COMPANY_HIRING_SETTINGS_FIELDS = [
  "quiet_days",
  "archive_warning_days",
  "hired_visible_days",
  "check_valid_days",
  "application_valid_days",
] as const satisfies readonly (keyof CompanyHiringSettingsFormValues)[];

export type CompanyHiringSettingsField = (typeof COMPANY_HIRING_SETTINGS_FIELDS)[number];

export const isCompanyHiringSettingsField = (field: unknown): field is CompanyHiringSettingsField =>
  (COMPANY_HIRING_SETTINGS_FIELDS as readonly unknown[]).includes(field);

/** A form path a 422 `errors[].field` may land on: a day field or `resurface_days.<reason>`. */
export type CompanyHiringSettingsFormPath = CompanyHiringSettingsField | `resurface_days.${string}`;

export const companyHiringSettingsFormPath = (
  field: unknown,
  values: Pick<CompanyHiringSettingsFormValues, "resurface_days">,
): CompanyHiringSettingsFormPath | null => {
  if (isCompanyHiringSettingsField(field)) return field;
  if (typeof field !== "string" || !field.startsWith("resurface_days.")) return null;
  const reason = field.slice("resurface_days.".length);
  return reason in values.resurface_days ? `resurface_days.${reason}` : null;
};

/** `GET /hr/hiring/settings/company` → the card's form values. */
export const companyHiringSettingsToForm = (
  read: CompanyHiringSettings,
): CompanyHiringSettingsFormValues => ({
  quiet_days: read.quiet_days,
  archive_warning_days: read.archive_warning_days,
  hired_visible_days: read.hired_visible_days,
  check_valid_days: read.check_valid_days,
  application_valid_days: read.application_valid_days,
  resurface_days: Object.fromEntries(
    Object.entries(read.resurface_days ?? {}).filter(
      ([reason]) => !NEVER_RESURFACE_REASONS.has(reason),
    ),
  ),
});

/**
 * The `PUT` body: only the fields whose value differs from what was loaded
 * (the backend merges the stored ones before it validates), and of
 * `resurface_days` only the reasons that changed. `{}` = nothing to save.
 */
export const companyHiringSettingsChanges = (
  loaded: CompanyHiringSettingsFormValues,
  values: CompanyHiringSettingsFormValues,
): CompanyHiringSettingsSave => {
  const body: CompanyHiringSettingsSave = Object.fromEntries(
    COMPANY_HIRING_SETTINGS_FIELDS.filter((field) => values[field] !== loaded[field]).map(
      (field) => [field, values[field]],
    ),
  );
  const resurface = Object.fromEntries(
    Object.entries(values.resurface_days).filter(
      ([reason, days]) => reason in loaded.resurface_days && loaded.resurface_days[reason] !== days,
    ),
  );
  if (Object.keys(resurface).length > 0) body.resurface_days = resurface;
  return body;
};

/** One reason's row in the Eligible again block. */
export interface ResurfaceDaysRow {
  reason: string;
  label: string;
  /** Clearinghouse / drug test: the days until a check-in, not until Eligible again. */
  checkIn: boolean;
}

export interface ResurfaceDaysGroup {
  key: ArchiveReasonGroupKey | "other";
  label: string;
  rows: ResurfaceDaysRow[];
}

const GROUP_ORDER: readonly ArchiveReasonGroupKey[] = [
  "we_declined",
  "they_declined",
  "no_response",
];

const humanize = (reason: string) =>
  reason.charAt(0).toUpperCase() + reason.slice(1).replace(/_/g, " ");

/**
 * The Eligible again rows, from the reasons the company's settings carry, in
 * the archive reasons' groups and order (the group says which "Other" is
 * which); a reason this client doesn't know yet comes last. Duplicate and Do
 * not rehire never resurface and aren't listed; the Clearinghouse and drug
 * test rows only for a viewer with `drug_test:read` (they are confidential).
 */
export function resurfaceDaysGroups(
  reasons: readonly string[],
  canReadDrugTests: boolean,
): ResurfaceDaysGroup[] {
  const present = new Set(
    reasons.filter(
      (reason) =>
        !NEVER_RESURFACE_REASONS.has(reason) &&
        (canReadDrugTests || !DRUG_TEST_ARCHIVE_REASONS.has(reason)),
    ),
  );
  const known = new Set<string>();
  const groups: ResurfaceDaysGroup[] = [];
  for (const key of GROUP_ORDER) {
    const rows = ARCHIVE_REASONS_BY_GROUP[key]
      .filter((reason) => {
        known.add(reason);
        return present.has(reason);
      })
      .map((reason) => ({
        reason,
        label: ARCHIVE_REASON_LABEL[reason],
        checkIn: DRUG_TEST_ARCHIVE_REASONS.has(reason),
      }));
    if (rows.length > 0) groups.push({ key, label: ARCHIVE_REASON_GROUP_LABEL[key], rows });
  }
  const unknown = [...present].filter((reason) => !known.has(reason));
  if (unknown.length > 0) {
    groups.push({
      key: "other",
      label: "Other reasons",
      rows: unknown.map((reason) => ({ reason, label: humanize(reason), checkIn: false })),
    });
  }
  return groups;
}
