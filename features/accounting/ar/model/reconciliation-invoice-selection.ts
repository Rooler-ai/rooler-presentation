import { LoadInvoiceStatus, type ArReconciliationCreate } from "@/shared/api/generated/models";

/**
 * The invoices a run can take: out and still owed something. The server applies the same
 * rule on create (plus "still has a balance"), so the picker only lists what it would keep.
 *
 * A run belongs to ONE company (mixed `invoice_uuids` → 422 "the selection spans N"), so
 * under several / all companies the picker is also pinned to the company picked for the
 * run (`company.uuid $eq`). Because select-all re-runs this exact `filters` string on the
 * server, the pin rides along with it.
 */
export const openInvoicesFilter = (companyUuid?: string | null): string =>
  JSON.stringify({
    load_invoice_status: {
      $in: [LoadInvoiceStatus.invoiced, LoadInvoiceStatus.funded, LoadInvoiceStatus.short_paid],
    },
    ...(companyUuid ? { "company.uuid": { $eq: companyUuid } } : {}),
  });

/** What the picker hands on: the ticked invoices, or every one its list matches. */
export interface ArReconciliationInvoiceSelection {
  invoiceUuids: string[];
  /** The header checkbox — every matching invoice, pages never loaded included. */
  allMatching: boolean;
}

/**
 * The create body for a picker selection. Select-all hands the server the list's own
 * `filters` / `search` instead of uuids (the list can run to tens of thousands of rows);
 * both are a 422 without `select_all`, so they ride only on that branch.
 *
 * `companyUuid` is the run's company as `companyUuidToSend` resolved it — present only
 * when the page is not scoped to that one company. Select-all needs it then (422
 * otherwise); with explicit uuids it must match the invoices' company, which the pinned
 * picker guarantees.
 */
export const arReconciliationSelectionToBody = (
  { invoiceUuids, allMatching }: ArReconciliationInvoiceSelection,
  list: { filters: string | undefined; search: string | undefined },
  companyUuid?: string,
): ArReconciliationCreate => {
  const body: ArReconciliationCreate = allMatching
    ? { select_all: true, filters: list.filters ?? null, search: list.search ?? null }
    : { invoice_uuids: invoiceUuids };
  return companyUuid ? { ...body, company_uuid: companyUuid } : body;
};

/** A frozen "Next" pick together with the run company it was made under. */
export interface PendingReconciliationSelection {
  companyUuid: string | null;
  selection: ArReconciliationInvoiceSelection;
}

/**
 * The frozen pick, only while the run's company is still the one it was made under —
 * invoices ticked for one company are a 400 / 422 under another, so a company change
 * drops it (derived, so no effect has to clear it).
 */
export const pendingSelectionForCompany = (
  pending: PendingReconciliationSelection | null,
  companyUuid: string | null,
): ArReconciliationInvoiceSelection | null =>
  pending && (pending.companyUuid ?? "").toLowerCase() === (companyUuid ?? "").toLowerCase()
    ? pending.selection
    : null;
