/**
 * Pure reducers for `edi:company-{id}` document-ledger events. See
 * `apply-transactions-ws-cache.ts` for the cache wiring.
 */
import type { CompanySummary, EdiTransactionRead } from "@/shared/api/generated/models";
import type {
  EdiTransactionCreatedEventData,
  EdiTransactionUpdatedEventData,
} from "@/shared/realtime/types";

/**
 * Builds an `EdiTransactionRead` row from `edi_transaction_created`. The
 * three Orderful-mirrored tracks are null on an outbound create (not polled
 * yet) — carried through as-is rather than defaulted, so the ledger renders
 * "pending", not a fabricated status. `company` is the channel's company
 * (see `tenderRowFromReceivedEvent`).
 */
export function transactionRowFromCreatedEvent(
  data: EdiTransactionCreatedEventData,
  occurredAt: string,
  company: CompanySummary,
): EdiTransactionRead {
  return {
    uuid: data.transaction_uuid,
    company,
    direction: data.direction as EdiTransactionRead["direction"],
    transaction_type: data.transaction_type as EdiTransactionRead["transaction_type"],
    transaction_type_raw: null,
    stream: data.stream as EdiTransactionRead["stream"],
    orderful_transaction_id: data.orderful_transaction_id ?? null,
    business_number: data.business_number ?? null,
    sender_isa_id: null,
    receiver_isa_id: null,
    purpose_code: null,
    validation_status: (data.validation_status ?? null) as EdiTransactionRead["validation_status"],
    delivery_status: (data.delivery_status ?? null) as EdiTransactionRead["delivery_status"],
    acknowledgment_status: (data.acknowledgment_status ??
      null) as EdiTransactionRead["acknowledgment_status"],
    processing_status: data.processing_status as EdiTransactionRead["processing_status"],
    processing_error: null,
    processed_at: null,
    attempt_count: 1,
    acknowledgment_sent_status: null,
    acknowledgment_sent_at: null,
    delivery_decided_at: null,
    statuses_synced_at: null,
    load: data.load_uuid ? { uuid: data.load_uuid, internal_id: null, load_number: null } : null,
    partner: data.partner_uuid
      ? { uuid: data.partner_uuid, partner_organization_name: data.partner_name ?? null }
      : null,
    created_at: occurredAt,
    updated_at: occurredAt,
  };
}

/**
 * Patches only the tracks named in `changed` — `processing_status` never
 * appears there (it's ours, not the sweep's), so it's left untouched.
 */
export function applyTransactionUpdatedToRow(
  row: EdiTransactionRead,
  data: EdiTransactionUpdatedEventData,
): EdiTransactionRead {
  if (row.uuid !== data.transaction_uuid) return row;
  const next = { ...row };
  if (data.changed.includes("validation")) {
    next.validation_status = (data.validation_status ??
      null) as EdiTransactionRead["validation_status"];
  }
  if (data.changed.includes("delivery")) {
    next.delivery_status = (data.delivery_status ?? null) as EdiTransactionRead["delivery_status"];
  }
  if (data.changed.includes("acknowledgment")) {
    next.acknowledgment_status = (data.acknowledgment_status ??
      null) as EdiTransactionRead["acknowledgment_status"];
  }
  next.statuses_synced_at = new Date().toISOString();
  return next;
}
