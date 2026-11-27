import type { CompanySelection } from "@/shared/tenancy";

import { EXPORT_TABLE_KEYS } from "./export-table-keys";

/**
 * What an export holds beyond the selected companies' own rows — the same rows
 * its board shows (§2.13): the organization's pool units, the unassigned
 * fuel / toll rows, the organization's own contacts (person contacts are
 * company-owned and follow the selection; organization contacts have no
 * company), or — for an organization-owned table — the whole organization,
 * whatever the selection.
 */
export type ExportExtraRows = "pool" | "unassigned" | "org_contacts" | "organization";

const EXTRA_ROWS: Readonly<Record<string, ExportExtraRows>> = {
  [EXPORT_TABLE_KEYS.drivers]: "pool",
  [EXPORT_TABLE_KEYS.trucks]: "pool",
  [EXPORT_TABLE_KEYS.trailers]: "pool",
  [EXPORT_TABLE_KEYS.fuel_transactions]: "unassigned",
  [EXPORT_TABLE_KEYS.toll_transactions]: "unassigned",
  [EXPORT_TABLE_KEYS.brokers]: "organization",
  [EXPORT_TABLE_KEYS.places]: "organization",
  [EXPORT_TABLE_KEYS.contacts]: "org_contacts",
  [EXPORT_TABLE_KEYS.fuel_stops]: "organization",
};

const EXTRA_ROWS_NOTE: Record<ExportExtraRows, string> = {
  pool: "Includes the organization's pool rows (no company).",
  unassigned: "Includes the unassigned rows (no company).",
  org_contacts: "Includes the organization's contacts (no company).",
  organization: "Shared across the organization — not filtered by company.",
};

/** How many company names the badge spells out before "+N". */
const MAX_NAMED_COMPANIES = 2;

export interface ExportCoverage {
  /** The badge's company part: "all companies", "Acme, Beta", "Acme, Beta +2". */
  companies: string;
  /** One sentence for the extra rows, `null` when the table has none. */
  note: string | null;
}

/**
 * Which companies an export covers, for the dialog: the export follows the
 * page's `?company=` selection (the job is created under it), so the dialog
 * names it before the file is made. An organization-owned table ignores the
 * selection — it reads "whole organization" instead.
 */
export const exportCoverage = (
  tableKey: string,
  selection: CompanySelection,
  companyNames: readonly string[],
): ExportCoverage => {
  const extra = EXTRA_ROWS[tableKey] ?? null;
  const note = extra ? EXTRA_ROWS_NOTE[extra] : null;
  if (extra === "organization") return { companies: "whole organization", note };
  if (selection.kind === "all" || companyNames.length === 0) {
    return { companies: "all companies", note };
  }
  const named = companyNames.slice(0, MAX_NAMED_COMPANIES).join(", ");
  const rest = companyNames.length - MAX_NAMED_COMPANIES;
  return { companies: rest > 0 ? `${named} +${rest}` : named, note };
};
