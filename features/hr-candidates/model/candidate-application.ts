/**
 * The Application tab's sections as the backend sends them (`GET
 * /hr/hiring-cases/{uuid}/application` → `ApplicationTabRead`). The generated
 * client types `sections` as untyped dicts, so their shapes are written here
 * from the backend's builder (`services/applications_build.py`: `*_section`)
 * and narrowed once, in `lib/application-sections.ts`. Every value is
 * display-ready — the server already prints phones, ranges, Yes / No and
 * option labels; `null` reads "Missing" in the cards.
 */

import type { ApplicationTabReadValues } from "@/shared/api/generated/models";

/** A section's completeness — "Complete" / "Partial 7/15" (not drawn on the cards yet). */
export interface ApplicationSectionChip {
  status: "complete" | "partial";
  filled: number;
  required: number;
  /** Labels of the missing fields. */
  missing: string[];
  label: string;
}

/** One label → value row of the Address and License cards. */
export interface ApplicationFieldRow {
  key: string;
  label: string;
  value: string | number | null;
  missing: boolean;
}

/** A previous address (only when the driver has lived under 3 years at the current one). */
export interface ApplicationAddressHistoryEntry {
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  from_month: string | null;
  to_month: string | null;
  /** "Mar 2021 – Aug 2023". */
  range: string;
}

export interface ApplicationAddressSection {
  key: "address";
  label: string;
  chip: ApplicationSectionChip;
  /** Filled rows first, then the missing ones. */
  fields: ApplicationFieldRow[];
  history: ApplicationAddressHistoryEntry[];
}

export interface ApplicationLicenseSection {
  key: "license";
  label: string;
  chip: ApplicationSectionChip;
  /** All fifteen rows, filled first. Dates come as MM/DD/YYYY; the number as "Ends in 4821". */
  fields: ApplicationFieldRow[];
  is_cdl: boolean | null;
  is_current: boolean | null;
}

/** A job on the application; `number` counts employers only. */
export interface ApplicationEmployerEntry {
  type: "employer";
  number: number;
  title: string | null;
  /** "Jun 2023 – Sep 2026 · 3 yrs 3 mos". */
  range: string;
  position: string | null;
  city_state: string | null;
  phone: string | null;
  reason_for_leaving: string | null;
  subject_to_fmcsrs: boolean | null;
  subject_to_dot_testing: boolean | null;
}

/** A spell between jobs, with the driver's account of it. */
export interface ApplicationGapEntry {
  type: "gap";
  number: null;
  title: string;
  range: string;
  explanation: string | null;
}

export type ApplicationEmploymentEntry = ApplicationEmployerEntry | ApplicationGapEntry;

export interface ApplicationEmploymentSection {
  key: "employment";
  label: string;
  chip: ApplicationSectionChip;
  /** "Aug 2016 – Sep 2026 · 10 yrs 1 mo covered", "2 driving jobs under FMCSRs"… */
  chips: string[];
  /** Newest first, gaps in their place. */
  entries: ApplicationEmploymentEntry[];
  /** Which employers need a previous-employer check, in a sentence. */
  pev_note: string | null;
  /** "3 employers listed, covering the last 10 years." / "No employers listed." */
  summary: string;
}

export interface ApplicationAccidentEntry {
  /** "Mar 8, 2025 · Fort Worth, TX". */
  title: string;
  /** ISO, as stored. */
  date: string | null;
  description: string | null;
  /** The stored answer (`preventable` / `not_preventable` / `unknown`; unanswered reads `unknown`). */
  preventable: string;
  /** The outcome pill — "Not preventable · driver's answer". */
  preventable_label: string;
  vehicle: string | null;
  employer: string | null;
  injuries: number | string | null;
  fatalities: number | string | null;
  /** "Yes" / "No". */
  hazmat_spill: string | null;
  vehicle_towed: string | null;
}

export interface ApplicationViolationEntry {
  title: string;
  date: string | null;
  description: string | null;
  vehicle: string | null;
  penalty: string | null;
  license_points: string | null;
  status: string | null;
  /** The outcome pill — "Paid". */
  status_label: string | null;
}

export interface ApplicationAccidentsSection {
  key: "accidents_violations";
  label: string;
  chip: ApplicationSectionChip;
  /** The driver's counts as answered (page 8 `accidents` / `violations`) — the edit dialog's prefill. */
  preventable_accidents?: number | null;
  moving_violations?: number | null;
  /** The free-text "date, state and what happened" answer (`avDetails`). */
  details_text?: string | null;
  accidents: ApplicationAccidentEntry[];
  violations: ApplicationViolationEntry[];
  /** Set only when nothing is reported: "No accidents or violations reported for the past 3 years." */
  summary: string | null;
}

export interface ApplicationExperienceRow {
  equipment_class: string;
  /** "Tractor and semi-trailer". */
  label: string;
  /** Option labels — "Dry van", "Reefer". */
  trailer_types: string[];
  years: number | null;
  /** "Not driven", or "Apr 2020 – Sep 2026, from work history" under the years. */
  years_note: string | null;
  approx_miles: number | null;
  not_driven: boolean;
}

export interface ApplicationExperienceSection {
  key: "experience";
  label: string;
  chip: ApplicationSectionChip;
  rows: ApplicationExperienceRow[];
  totals: {
    total_approx_miles: number | null;
    years_with_cdl: number | null;
    trailer_types: string[];
    driving_jobs: number;
  };
  summary: string | null;
}

/**
 * What the Address card draws: the application's section — or, with no
 * application, the candidate record's city and state
 * (`lib/application-from-candidate.ts`).
 */
export type ApplicationAddressCardData = Pick<ApplicationAddressSection, "label" | "fields">;

/**
 * What the Driving experience card draws: the application's section — or,
 * with no application, the candidate record's experience years alone (no
 * equipment rows, no count of driving jobs).
 */
export interface ApplicationExperienceCardData extends Pick<
  ApplicationExperienceSection,
  "label" | "rows"
> {
  totals: Omit<ApplicationExperienceSection["totals"], "driving_jobs"> & {
    driving_jobs: number | null;
  };
}

/** Shown version / newer draft metadata (`_version_meta`). */
export interface ApplicationVersionMeta {
  uuid: string;
  version: number;
  status: "draft" | "signed";
  signed_at: string | null;
  edited_by_staff: boolean;
  edit_reason: string | null;
}

/** How far the driver is through the 16 pages (only while nothing is signed). */
export interface ApplicationDraftProgress {
  percent: number;
  pages_left: number;
  pages_complete: number;
  page_count: number;
}

/** A non-blocking warning on the answers — "This license has expired." */
export interface ApplicationWarning {
  page: number;
  key: string;
  message: string;
}

/** The rail's facts from the application (`sidebar.details`). */
export interface ApplicationSidebarDetails {
  applied_at: string | null;
  cdl_class: string | null;
  /** When the latest application link was sent (or made); `null` = never. */
  app_link_sent_at: string | null;
}

/**
 * One row of the "Application details" card (`details.fields`, backend
 * `applications_build.details_card`) — display-ready: the phone printed, option
 * labels, the DOB as "03/22/1988" (or "••/••/1988" without `person:read_pii`),
 * the SSN masked ("•••-••-6291"); `null` when unanswered.
 */
export interface ApplicationDetailsRow {
  /** `first_name`, `middle_name`, `last_name`, `date_of_birth`, `email`, `phone`, `secondary_phone`, `contact_preference`, `best_time`, `emergency_contact_name` / `_phone` / `_relationship`, `ssn`. */
  key: string;
  label: string;
  value: string | null;
}

/** The tab, narrowed: what the cards, the notices and the application step read. */
export interface CandidateApplication {
  /** `signed` — the latest signed version; `draft` — nothing signed, the draft's answers; `empty` — nothing at all. */
  source: "signed" | "draft" | "empty";
  version: ApplicationVersionMeta | null;
  newer_draft: ApplicationVersionMeta | null;
  draft_progress: ApplicationDraftProgress | null;
  warnings: ApplicationWarning[];
  sidebar: ApplicationSidebarDetails;
  /** The "Application details" rows of the shown version (the rail's Main info reads them). */
  details?: ApplicationDetailsRow[];
  address: ApplicationAddressSection | null;
  license: ApplicationLicenseSection | null;
  employment: ApplicationEmploymentSection | null;
  accidents: ApplicationAccidentsSection | null;
  experience: ApplicationExperienceSection | null;
  /**
   * The shown version's stored answers by form key — what the edit dialogs start
   * from (`lib/application-edit-prefill.ts`). SSN / license numbers only as
   * `<key>_last4`, no drug and alcohol answers, `dob` only with `person:read_pii`.
   */
  values?: ApplicationTabReadValues | null;
}

// ── The Application tab's toolbar: downloads + version history ───────────────

/** `GET …/application.pdf?format=`: `regular` = the full 391.21 application, `secondary` = the one-page summary. */
export type ApplicationPdfFormat = "regular" | "secondary";

/** Which downloads the server offers (`downloads`): the formats only once something is signed. */
export interface ApplicationDownloads {
  /** At least one consent is signed — `consents.pdf` has something to print. */
  consents: boolean;
  application_formats: ApplicationPdfFormat[];
}

/** The tab with what its toolbar reads on top of the cards' narrowing. */
export interface CandidateApplicationView extends CandidateApplication {
  downloads: ApplicationDownloads;
}
