import { BodyFleetInsuranceUploadDocumentKind } from "@/shared/api/generated/models";

/**
 * Certificates of insurance (ACORD 25) read by `POST /fleet/insurance/documents`
 * with `kind: "certificate"` (`docs/guides/fleet/06-insurance-policy-documents.md`,
 * "Certificates (ACORD 25)").
 *
 * The upload kind, the confirm body (`DocumentConfirm` with `notice_contact`,
 * `CoverageTermsConfirm` with `naic_number` / `limits` / `create_new`), what
 * the save wrote (`ConfirmedCoverage`, the document's `confirmed_coverages`)
 * and the coverages' `naic_number` / `limits` come from the generated client. Only what it still
 * types loosely lives here: the document's `extracted_terms` is
 * `{[key]: unknown}`, so a certificate's shape is typed below and read by
 * `readCertificateTerms` (`lib/certificate.ts`).
 */

/** Uploaded with this kind; always a PDF or a photo (422 for a spreadsheet), read in the background. */
export const CERTIFICATE_KIND = BodyFleetInsuranceUploadDocumentKind.certificate;

/** A certificate is a PDF or a photo — never a spreadsheet. */
export const CERTIFICATE_ACCEPT = ".pdf,image/*";

/** One coverage line as printed on the certificate. Money comes back as decimal strings. */
export interface CertificateLine {
  /** Rooler's coverage kind (general liability, umbrella, excess → `other`). */
  kind: string;
  /** What the certificate printed: `general_liability`, `automobile_liability`, `trailer_interchange`, `cargo`, … */
  line_type?: string | null;
  name?: string | null;
  insurer_letter?: string | null;
  insurer_name?: string | null;
  naic_number?: string | null;
  policy_number?: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
  /** Keyed by the ACORD 25 names (`each_occurrence`, `combined_single_limit`, `limit`, …). */
  limits?: Record<string, string | null> | null;
  deductible?: string | null;
  /** Auto liability only: the checked boxes, e.g. `["SCHEDULED AUTOS"]`. */
  covered_autos?: string[] | null;
  /** Auto liability only: a suggestion (`listed` / `all_owned`) — send it on confirm only if the person agrees. */
  schedule_type?: string | null;
}

/** The agency on the certificate — the suggested notice contact. */
export interface CertificateProducer {
  agency?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}

/** `extracted_terms` of a certificate document. */
export interface CertificateTerms {
  policy?: {
    named_insured?: string | null;
    certificate_holder?: string | null;
    certificate_date?: string | null;
  } | null;
  coverages?: CertificateLine[] | null;
  producer?: CertificateProducer | null;
}

/** ACORD 25 limit keys → labels; any other printed label comes through in snake_case. */
export const CERTIFICATE_LIMIT_LABEL: Record<string, string> = {
  each_occurrence: "Each occurrence",
  damage_to_rented_premises: "Damage to rented premises",
  medical_expense: "Medical expense",
  personal_and_advertising_injury: "Personal & advertising injury",
  general_aggregate: "General aggregate",
  products_completed_operations_aggregate: "Products – comp/op aggregate",
  combined_single_limit: "Combined single limit",
  bodily_injury_per_person: "Bodily injury (per person)",
  bodily_injury_per_accident: "Bodily injury (per accident)",
  property_damage: "Property damage",
  aggregate: "Aggregate",
  el_each_accident: "E.L. each accident",
  el_disease_each_employee: "E.L. disease – each employee",
  el_disease_policy_limit: "E.L. disease – policy limit",
  limit: "Limit",
};

export const certificateLimitLabel = (key: string): string =>
  CERTIFICATE_LIMIT_LABEL[key] ??
  key.replace(/_/g, " ").replace(/^\w/, (first) => first.toUpperCase());

/** How a certificate document is named in the Documents tab and on its review page. */
export const CERTIFICATE_DOCUMENT_LABEL = "Certificate (COI)";
