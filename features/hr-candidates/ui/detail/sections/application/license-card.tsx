"use client";

import React from "react";

import { arrangeFieldColumns, reprintUsDate } from "../../../../lib/application-sections";
import type { ApplicationLicenseSection } from "../../../../model/candidate-application";
import {
  ApplicationCard,
  ApplicationCardSkeleton,
  ApplicationFieldColumns,
} from "./application-card";

export interface LicenseCardProps {
  /** The candidate's hiring case — the edit pencil needs it (left out without). */
  caseUuid?: string;
  license: ApplicationLicenseSection | null;
  isLoading: boolean;
}

/** The frame's three columns of five (5469:91121), by the server's field keys. */
const LICENSE_LAYOUT = [
  ["license_number", "license_class", "expires_on", "suspended", "license_state"],
  ["years_with_cdl", "restrictions", "previous_state", "medical_card_number", "endorsements"],
  ["denied", "issued_on", "medical_card_expires_on", "medical_examiner_name", "previous_number"],
] as const;

/** The rows the server prints as MM/DD/YYYY. */
const DATE_KEYS = new Set(["expires_on", "issued_on", "medical_card_expires_on"]);

/**
 * "License" (Figma 5469:91121): the application's fifteen license rows in
 * three columns of five — "Ends in 4821", class, dates, state and history on
 * the left, years / restrictions / previous state / medical card /
 * endorsements in the middle, denial, issue date, medical card expiry,
 * examiner and previous number on the right. Hidden when there is no
 * application.
 */
export const LicenseCard = React.memo(function LicenseCard({
  caseUuid,
  license,
  isLoading,
}: LicenseCardProps) {
  if (isLoading) return <ApplicationCardSkeleton title="License" rows={5} />;
  if (!license) return null;

  const fields = license.fields.map((field) =>
    DATE_KEYS.has(field.key) ? { ...field, value: reprintUsDate(field.value) } : field,
  );

  return (
    <ApplicationCard
      title={license.label}
      editLabel="Edit license"
      editSection="license"
      caseUuid={caseUuid}
    >
      <ApplicationFieldColumns columns={arrangeFieldColumns(fields, LICENSE_LAYOUT)} />
    </ApplicationCard>
  );
});
