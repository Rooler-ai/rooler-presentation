import type { ScreeningAgenciesUpdate } from "@/shared/api/generated/models";

/** The two consumer reporting agencies a company names (`…/settings/screening-agencies`). */
export type ScreeningAgencyRole = keyof ScreeningAgenciesUpdate;

export const SCREENING_AGENCY_COPY: Record<
  ScreeningAgencyRole,
  { title: string; description: string }
> = {
  driving_records: {
    title: "MVR agency",
    description:
      "The agency that pulls driving records (MVRs). Its name and contact details are printed on the MVR authorization the candidate signs.",
  },
  background: {
    title: "Background check agency",
    description:
      "The consumer reporting agency that runs background checks. Its name and contact details are printed on the disclosure the candidate signs.",
  },
};

/**
 * Where the agencies show: each role's card on Hiring pipeline (MVR, Background
 * check) and `all`, the Screening agencies card on Hiring rules.
 */
export const SCREENING_AGENCY_SECTION_ID: Record<ScreeningAgencyRole | "all", string> = {
  driving_records: "hiring-requirements-mvr",
  background: "hiring-requirements-background",
  all: "hiring-screening-agencies",
};
