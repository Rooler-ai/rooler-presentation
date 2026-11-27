/**
 * The company's own fault decision on an incident file (handoff 11 §1) — not
 * FMCSA's preventability, not the insurer's outcome. The server sends the
 * decision's `label`; these tables name the raw values the lists and the
 * filter carry, and the basis keys.
 */

/** `company_fault` / `fault.decision` → its words. */
export const COMPANY_FAULT_LABELS: Record<string, string> = {
  at_fault: "At fault",
  not_at_fault: "Not at fault",
  shared: "Shared",
  undetermined: "Not decided",
};

/** A list row's `company_fault` in words; null when the row has no incident file. */
export const companyFaultLabel = (value: string | null | undefined): string | null =>
  value ? (COMPANY_FAULT_LABELS[value] ?? value) : null;

/** The `incident_file.company_fault` filter's options, in the order the form asks. */
export const COMPANY_FAULT_FILTER_OPTIONS: { value: string; label: string }[] = [
  "at_fault",
  "not_at_fault",
  "shared",
  "undetermined",
].map((value) => ({ value, label: COMPANY_FAULT_LABELS[value] ?? value }));

/** The query-config field the Claims and Crashes lists filter the decision on. */
export const COMPANY_FAULT_FILTER_FIELD = "incident_file.company_fault";

/** "Based on" — what a decision can rest on. */
export const FAULT_BASIS_LABELS: Record<string, string> = {
  police_report: "Police report",
  citation: "Citation",
  camera_video: "Camera video",
  driver_statement: "Driver statement",
  witness: "Witness",
  delivery_receipt: "Delivery receipt",
  insurer_finding: "Insurer finding",
  other: "Other",
};

/** "Police report, Camera video" — unknown keys read as sent; "" when none. */
export const faultBasisLine = (basis: readonly string[] | null | undefined): string =>
  (basis ?? []).map((key) => FAULT_BASIS_LABELS[key] ?? key).join(", ");
