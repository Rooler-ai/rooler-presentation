import {
  companySelection,
  serializeCompanySelection,
  type CompanySelection,
} from "./company-selection";

/**
 * The ONLY place the selection header is spelled (backend doc 12 §1.2). The
 * legacy singular `X-Company-ID` lives only in the compat contract adapter.
 */
export const COMPANY_IDS_HEADER = "X-Company-IDs";

export type ScopeHeader = Record<typeof COMPANY_IDS_HEADER, string>;

/** `{'X-Company-IDs': 'all' | '<a>,<b>'}` — `all` is explicit on the wire, unlike in the URL. */
export const scopeHeader = (selection: CompanySelection): ScopeHeader => ({
  [COMPANY_IDS_HEADER]: serializeCompanySelection(selection) ?? "all",
});

/**
 * Request options that pin ONE request to one company — `{ headers }` for the
 * generated client's `options` argument. For a one-company route called from
 * a row of a multi-company list (an e-sign package's remind / void / sync,
 * a payroll run's lines…): the row's `company.uuid` goes in the header, so the
 * backend never answers "N companies are selected" (422). `null` /
 * `undefined` → `undefined`: the request keeps the page's selection.
 */
export const companyRequestOptions = (
  companyUuid: string | null | undefined,
): { headers: ScopeHeader } | undefined =>
  companyUuid ? { headers: scopeHeader(companySelection([companyUuid])) } : undefined;
