"use client";

import { useEffect } from "react";

import { SettingsSection } from "@/shared/ui/settings-page";

import { useScreeningAgenciesQuery } from "../../hooks/use-screening-agencies";
import { SCREENING_AGENCY_SECTION_ID } from "../../model/screening-agencies";
import { ScreeningAgencyRow } from "../sections/requirements/screening-agency-controls";

/**
 * Hiring rules › Screening agencies: the two consumer reporting agencies the
 * MVR authorization and the background-check disclosure name. Each saves on
 * its own. Consent forms are refused while either is missing, so the consent
 * error's "Set up agencies" lands here (`#hiring-screening-agencies`).
 */
export function ScreeningAgenciesCard() {
  const agencies = useScreeningAgenciesQuery();
  useScrollIntoViewOnHash(SCREENING_AGENCY_SECTION_ID.all, agencies.isSuccess);

  return (
    <SettingsSection
      id={SCREENING_AGENCY_SECTION_ID.all}
      title="Screening agencies"
      description="The agencies the forms candidates sign must name. Same for every position type."
    >
      <ScreeningAgencyRow role="driving_records" />
      <ScreeningAgencyRow role="background" />
    </SettingsSection>
  );
}

/**
 * A link to `…#<id>` lands on the card once it has its content: the browser's
 * own jump to the hash happens before the data loads and misses it.
 */
function useScrollIntoViewOnHash(id: string, ready: boolean) {
  useEffect(() => {
    if (!ready || window.location.hash.slice(1) !== id) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [id, ready]);
}
