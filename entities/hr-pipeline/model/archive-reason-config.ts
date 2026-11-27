import { ArchiveReason } from "@/shared/api/generated/models";

/**
 * Why a hiring case is archived — the backend's labels (`ARCHIVE_REASON_LABELS`,
 * `app/hr/hiring/services/cases.py`), so a picker reads like the case's
 * `archived_reason_label` once it is saved. Display a saved reason with
 * `archived_reason_label`, never through this map: the server masks some
 * reasons (`required_check`) for readers without the drug-and-alcohol permission.
 */
export const ARCHIVE_REASON_LABEL: Readonly<Record<ArchiveReason, string>> = {
  mvr: "MVR",
  psp: "PSP",
  clearinghouse: "Clearinghouse",
  drug_alcohol_test: "Drug or alcohol test",
  background_check: "Background check",
  previous_employer: "Previous employer",
  experience: "Experience",
  age_under_21: "Age (under 21 for interstate)",
  license_status: "License status",
  declined_other: "Other",
  took_other_job: "Took another job",
  pay: "Pay",
  home_time: "Home time",
  equipment: "Equipment",
  location: "Location",
  withdrew_other: "Other",
  no_response: "No response",
  duplicate: "Duplicate",
  do_not_rehire: "Do not rehire",
};

/** `archived_reason_group` values (backend group keys) and their labels. */
export const ARCHIVE_REASON_GROUP_LABEL = {
  we_declined: "We declined",
  they_declined: "They declined",
  no_response: "No response",
  closed: "Closed",
} as const satisfies Readonly<Record<string, string>>;

export type ArchiveReasonGroupKey = keyof typeof ARCHIVE_REASON_GROUP_LABEL;

/** Every reason in its group, in the backend's order. */
export const ARCHIVE_REASONS_BY_GROUP: Readonly<
  Record<ArchiveReasonGroupKey, readonly ArchiveReason[]>
> = {
  we_declined: [
    ArchiveReason.mvr,
    ArchiveReason.psp,
    ArchiveReason.clearinghouse,
    ArchiveReason.drug_alcohol_test,
    ArchiveReason.background_check,
    ArchiveReason.previous_employer,
    ArchiveReason.experience,
    ArchiveReason.age_under_21,
    ArchiveReason.license_status,
    ArchiveReason.declined_other,
  ],
  they_declined: [
    ArchiveReason.took_other_job,
    ArchiveReason.pay,
    ArchiveReason.home_time,
    ArchiveReason.equipment,
    ArchiveReason.location,
    ArchiveReason.withdrew_other,
  ],
  no_response: [ArchiveReason.no_response],
  closed: [ArchiveReason.duplicate, ArchiveReason.do_not_rehire],
};

/**
 * The Clearinghouse and drug / alcohol test reasons: their resurface date is
 * a check-in (did they finish return-to-duty?), and what they say is
 * confidential — the backend masks it without `drug_test:read`.
 */
export const DRUG_TEST_ARCHIVE_REASONS: ReadonlySet<string> = new Set<string>([
  ArchiveReason.clearinghouse,
  ArchiveReason.drug_alcohol_test,
]);

/** Duplicate and Do not rehire never resurface (no `resurface_days`, never re-engaged). */
export const NEVER_RESURFACE_REASONS: ReadonlySet<string> = new Set<string>([
  ArchiveReason.duplicate,
  ArchiveReason.do_not_rehire,
]);
