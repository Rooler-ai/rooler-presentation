import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";

import type {
  ApplicationAddressCardData,
  ApplicationExperienceCardData,
  ApplicationFieldRow,
  CandidateApplication,
} from "../model/candidate-application";
import { formatExperienceYears } from "../model/format-experience";

type CandidateFacts = Pick<CandidateRead, "location_city" | "state" | "experience_years">;

/**
 * Whether the cards have an application to show (13k in
 * docs/tasks/candidate-detail-redesign.md). A signed version or the driver's
 * draft is the driver's own statement and the cards show it alone: the
 * candidate record never overrides an answer or fills a blank one — a blank
 * answer stays the orange "Missing", the gap the recruiter has to chase.
 * Only with nothing on file (`source: "empty"`, or no read at all) do the
 * Address and Driving experience cards fall back to what the record holds,
 * an empty field reading "--" since nobody was asked yet.
 */
export const hasApplicationAnswers = (application: CandidateApplication | null) =>
  Boolean(application) && application?.source !== "empty";

const recordRow = (key: string, label: string, value: string | number | null) =>
  ({ key, label, value, missing: false }) satisfies ApplicationFieldRow;

/**
 * The Address card's data: the application's section, or — with no
 * application — the candidate record's city and state (street, ZIP and years
 * at the address empty). `null` (the card hidden) when neither has anything.
 */
export const candidateAddress = (
  candidate: CandidateFacts,
  application: CandidateApplication | null,
): ApplicationAddressCardData | null => {
  if (hasApplicationAnswers(application)) return application?.address ?? null;
  const city = candidate.location_city?.trim() || null;
  const state = candidate.state?.trim() || null;
  if (!city && !state) return null;
  return {
    label: "Address",
    fields: [
      recordRow("street", "Street", null),
      recordRow("state", "State", state),
      recordRow("city", "City", city),
      recordRow("zip", "ZIP", null),
      recordRow("years_at_address", "Years at this address", null),
    ],
  };
};

/** The candidate's years of driving experience as a number, or null. */
const experienceYears = (value: CandidateRead["experience_years"]) => {
  const text = formatExperienceYears(value);
  const years = text === null ? NaN : Number(text);
  return Number.isFinite(years) ? years : null;
};

/**
 * The Driving experience card's data: the application's section, or — with
 * no application — the summary row alone, "Years with CDL" being the
 * candidate record's experience years. `null` (the card hidden) when neither
 * has anything.
 */
export const candidateDrivingExperience = (
  candidate: CandidateFacts,
  application: CandidateApplication | null,
): ApplicationExperienceCardData | null => {
  if (hasApplicationAnswers(application)) return application?.experience ?? null;
  const years = experienceYears(candidate.experience_years);
  if (years === null) return null;
  return {
    label: "Driving experience",
    rows: [],
    totals: {
      total_approx_miles: null,
      years_with_cdl: years,
      trailer_types: [],
      driving_jobs: null,
    },
  };
};
