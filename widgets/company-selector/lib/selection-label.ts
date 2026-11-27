import { selectCompanies } from "@/entities/user";
import type { CompanySelection } from "@/shared/tenancy";

/** What the picker needs from a row of `useMe().companies`. */
export interface SelectorCompany {
  readonly uuid: string;
  readonly name: string;
  readonly logo_url?: string | null;
}

export const ALL_COMPANIES_LABEL = "All companies";

/** What the trigger pill shows for a selection. */
export interface SelectionSummary<T extends SelectorCompany> {
  /** `All companies`, the one company's name, or `<n> companies`. */
  readonly label: string;
  /** The company whose logo leads the pill — the first selected row; `null` for all. */
  readonly lead: T | null;
  readonly isAll: boolean;
  /** The selected rows in list order (empty for all) — the sidebar row stacks their logos. */
  readonly rows: readonly T[];
}

/**
 * The pill's text and logo. A URL naming every company reads as all: it is
 * one scope under two spellings (the picker's Apply never writes it, but a
 * hand-built link can). Ids without a row — the context not refetched yet —
 * are still counted, so the pill never claims "All" for a narrowed URL.
 */
export const summarizeSelection = <T extends SelectorCompany>(
  selection: CompanySelection,
  companies: T[],
): SelectionSummary<T> => {
  if (selection.kind === "all")
    return { label: ALL_COMPANIES_LABEL, lead: null, isAll: true, rows: [] };

  const rows = selectCompanies(selection, companies);
  if (companies.length > 0 && rows.length === companies.length) {
    return { label: ALL_COMPANIES_LABEL, lead: null, isAll: true, rows: [] };
  }

  const lead = rows[0] ?? null;
  if (rows.length === 1 && lead) return { label: lead.name, lead, isAll: false, rows };

  const count = rows.length > 0 ? rows.length : selection.ids.length;
  const label = `${count} ${count === 1 ? "company" : "companies"}`;
  return { label, lead, isAll: false, rows };
};

/**
 * The sidebar row's words for a narrowed selection: the one company's name,
 * else `2 of 4 companies` — the total says the scope is a part, not the whole.
 */
export const sidebarSelectionLabel = <T extends SelectorCompany>(
  summary: SelectionSummary<T>,
  total: number,
): string => {
  if (summary.isAll) return ALL_COMPANIES_LABEL;
  if (summary.rows.length === 1 && summary.lead) return summary.lead.name;
  const count = summary.rows.length || Number(summary.label.split(" ")[0]) || 0;
  return total > count ? `${count} of ${total} companies` : summary.label;
};
