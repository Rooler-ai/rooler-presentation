/**
 * Pure reducers for `edi:company-{id}` tender events. No TanStack imports here
 * — see `apply-tenders-ws-cache.ts` for the cache wiring, so these stay
 * trivially unit-testable over fixtures.
 */
import type { CompanySummary, EdiTenderRead } from "@/shared/api/generated/models";
import type { EdiTenderEventData } from "@/shared/realtime/types";

/**
 * Builds an `EdiTenderRead` row from the `edi_tender_received` payload — the
 * guide is explicit that "the payload carries enough to render a row."
 *
 * The event also carries the tender preview (waypoints, references, …), which
 * this deliberately drops: the list response has none of it, so a row inserted
 * here would otherwise show more than the same row does after a refetch. The
 * partner arrives flat on events — the REST `partner` object is not sent.
 *
 * `company` is the caller's: the `edi:company-{id}` payload names no company,
 * so it is the channel's company (`ediEventCompany`) — under several selected
 * companies each row keeps its own.
 */
export function tenderRowFromReceivedEvent(
  data: EdiTenderEventData,
  occurredAt: string,
  company: CompanySummary,
): EdiTenderRead {
  return {
    uuid: data.tender_uuid,
    company,
    shipment_id: data.shipment_id,
    purpose: data.purpose as EdiTenderRead["purpose"],
    status: data.status as EdiTenderRead["status"],
    revision: data.revision,
    respond_by: data.respond_by ?? null,
    partner: data.partner_uuid
      ? { uuid: data.partner_uuid, partner_organization_name: data.partner_name ?? "" }
      : null,
    // The events do not carry it; a refetch fills it in once accepted.
    load: null,
    decline_reason: null,
    decided_at: null,
    created_at: occurredAt,
    updated_at: occurredAt,
  };
}

/**
 * Patches an existing row with the outcome of `edi_tender_decided`. Kept as
 * a status patch rather than removing the row: `TenderActions` already gates
 * accept/decline/counter on `OPEN_TENDER_STATUSES`, so a decided tender loses
 * its action buttons the moment this lands — which is the guide's actual
 * safety concern ("a second dispatcher must not still be offered it") — while
 * every cached view (not just the pending worklist) stays correct.
 */
export function applyTenderDecidedToRow(
  row: EdiTenderRead,
  data: EdiTenderEventData,
): EdiTenderRead {
  if (row.uuid !== data.tender_uuid) return row;
  return {
    ...row,
    status: data.status as EdiTenderRead["status"],
    revision: data.revision,
    decided_at: new Date().toISOString(),
  };
}
