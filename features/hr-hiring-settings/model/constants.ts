import type { HiringStageTimeLimitsValues } from "@/shared/schemas";

import type {
  AiNoteKey,
  HiringInsurance,
  HiringPositionType,
  HiringRules,
  MvrLimitKey,
} from "./types";

/** `?position=` on the page; anything else falls back to the default. */
export const POSITION_QUERY_PARAM = "position";

export const DEFAULT_POSITION_TYPE: HiringPositionType = "company_driver";

export const POSITION_TYPE_OPTIONS: readonly { value: HiringPositionType; label: string }[] = [
  { value: "company_driver", label: "Company driver" },
  { value: "owner_operator", label: "Owner-operator" },
  { value: "lease_operator", label: "Lease operator" },
];

export const isHiringPositionType = (value: unknown): value is HiringPositionType =>
  POSITION_TYPE_OPTIONS.some((option) => option.value === value);

export const MVR_LIMIT_KEYS: readonly MvrLimitKey[] = [
  "major",
  "suspensions",
  "serious",
  "moving",
  "accidents",
];

export const AI_NOTE_KEYS: readonly AiNoteKey[] = [
  "cdl_review",
  "mvr",
  "psp",
  "clearinghouse",
  "background",
];

/**
 * Backend defaults (DEFAULT_RULES) — the GET fills every key, except `ai_notes`
 * (only the groups with a note); the mappers still fall back key by key.
 */
export const DEFAULT_RULES: HiringRules = {
  required_cdl_class: "A",
  cdl_min_years: 2,
  mvr_max_age_days: 30,
  mvr_count_basis: "most_recent",
  limits: {
    major: { max: 0, years: 5 },
    suspensions: { max: 0, years: 3 },
    serious: { max: 1, years: 3 },
    moving: { max: 3, years: 3 },
    accidents: { max: 1, years: 3 },
  },
  disq_locked: true,
  psp_max_crashes_5y: 1,
  psp_max_driver_oos_pct: 20,
  ch_block_locked: true,
  bg_lookback_years: 7,
  bg_after_offer: true,
  ai_notes: {},
  documents_expiring_soon_days: 30,
};

export const DEFAULT_INSURANCE: HiringInsurance = {
  level: "optional",
  complete_when: "sent",
  trigger: "screening_passed",
  auto_send: false,
  attach_mvr: false,
};

/**
 * The backend's default days in stage (`stage_time_limits`), per position type —
 * the fallback when a read leaves a stage out. Hired has no limit.
 */
export const DEFAULT_STAGE_TIME_LIMITS: Readonly<
  Record<HiringPositionType, HiringStageTimeLimitsValues>
> = {
  company_driver: { lead: 2, applicant: 3, screening: 5, offer: 3, onboarding: 5 },
  owner_operator: { lead: 2, applicant: 3, screening: 5, offer: 5, onboarding: 10 },
  lease_operator: { lead: 2, applicant: 3, screening: 5, offer: 5, onboarding: 10 },
};

/** Limits years above this get a warning (the backend still accepts up to 10). */
export const MVR_LIMIT_YEARS_WARN_ABOVE = 7;

/** Character caps live with the form schema: `HIRING_CONSENT_EMAIL_MESSAGE_MAX`, `HIRING_AI_NOTE_MAX` (`@/shared/schemas`). */
