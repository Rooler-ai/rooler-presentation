/**
 * What a certificate of insurance adds to a coverage: the insurer's NAIC
 * number and the limits printed on the ACORD 25
 * (`docs/guides/fleet/06-insurance-policy-documents.md`, "Certificates"),
 * read from `InsurancePolicyRead.naic_number` / `limits` (decimal strings
 * keyed by the ACORD 25 names) and formatted for the coverage card.
 */
import { formatMoney } from "@/shared/lib/format";

import type { InsurancePolicyRead } from "@/shared/api/generated/models";

import { certificateLimitLabel } from "../model/certificate";

export interface CoverageLimitRow {
  key: string;
  label: string;
  value: string;
}

export interface CoverageCertificateTerms {
  /** The insurer's NAIC number, trimmed (a number is taken as its digits); null when absent. */
  naicNumber: string | null;
  /** Each printed limit with a value, in the order the backend sent them. */
  limits: CoverageLimitRow[];
}

const nonEmptyString = (value: string | null | undefined): string | null =>
  value && value.trim() !== "" ? value.trim() : null;

/** "1000000.00" / "$2,000,000" → money; other printed text ("Included") as is; blank → null. */
const limitText = (value: string | null | undefined): string | null => {
  const text = nonEmptyString(value);
  if (text === null) return null;
  const plain = text.replace(/[$,]/g, "");
  return /^\d+(\.\d+)?$/.test(plain) ? formatMoney(plain) : text;
};

/** The coverage's NAIC number and its limits as label → value rows. */
export const coverageCertificateTerms = (
  coverage: Pick<InsurancePolicyRead, "naic_number" | "limits">,
): CoverageCertificateTerms => ({
  naicNumber: nonEmptyString(coverage.naic_number),
  limits: Object.entries(coverage.limits ?? {}).flatMap(([key, raw]) => {
    const value = limitText(raw);
    return value === null ? [] : [{ key, label: certificateLimitLabel(key), value }];
  }),
});
