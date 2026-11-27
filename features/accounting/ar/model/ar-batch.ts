import type {
  AccountingSyncSummary,
  ArBatchNoteRef,
  ArBatchRead,
  ArBatchSummaryRead,
  CompanySummary,
} from "@/shared/api/generated/models";

/**
 * The batch's notes are a list, newest first (`GET`-embedded; written through the core notes
 * API). The table shows one line, so it shows the newest.
 */
export const getLatestArBatchNote = (notes: ArBatchNoteRef[] | undefined): ArBatchNoteRef | null =>
  notes?.[0] ?? null;

export interface ArBatchRow {
  id: string;
  uuid: string;
  /** The company the batch belongs to — the Company column under several companies. */
  company: CompanySummary;
  reference_number: string | null;
  status: string;
  total_amount: string;
  load_count: number;
  due_date: string | null;
  posted_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  /** The factor the batch is remitted to (contacts / factor-scoped APIs). */
  company_factor_uuid: string | null;
  /** Factor display name, straight off the list row — no lookup needed. */
  company_factor_name: string | null;
  /** Display name of the batch's creator; null once that user is deleted. */
  created_by: string | null;
  /**
   * Newest note, or null when the batch has none. Kept whole (not flattened to
   * its text) so the Notes cell can edit it in place instead of stacking a
   * second note on top.
   */
  latest_note: ArBatchNoteRef | null;
  /** How many of the batch's invoices are in the accounting system (a batch is never synced itself). */
  accounting_sync_summary: AccountingSyncSummary | null;
}

export const mapArBatchToRow = (batch: ArBatchSummaryRead): ArBatchRow => ({
  id: batch.uuid,
  uuid: batch.uuid,
  company: batch.company,
  reference_number: batch.reference_number ?? null,
  status: batch.status,
  total_amount: batch.total_amount,
  load_count: batch.load_count,
  due_date: batch.due_date ?? null,
  posted_at: batch.posted_at ?? null,
  paid_at: batch.paid_at ?? null,
  created_at: batch.created_at,
  updated_at: batch.updated_at,
  company_factor_uuid: batch.company_factor?.uuid ?? null,
  company_factor_name: batch.company_factor?.name ?? null,
  created_by: batch.created_by?.full_name ?? null,
  latest_note: getLatestArBatchNote(batch.notes),
  accounting_sync_summary: batch.accounting_sync_summary ?? null,
});

/** Strip detail-only fields for list row / summary cache updates. */
export const arBatchReadToSummary = (read: ArBatchRead): ArBatchSummaryRead => ({
  uuid: read.uuid,
  company: read.company,
  reference_number: read.reference_number,
  status: read.status,
  total_amount: read.total_amount,
  load_count: read.load_count,
  due_date: read.due_date,
  posted_at: read.posted_at,
  paid_at: read.paid_at,
  created_at: read.created_at,
  updated_at: read.updated_at,
  transport_mode: read.transport_mode,
  company_factor: read.company_factor,
  // Present on both shapes — dropping them would blank the Batch history columns whenever a
  // mutation patches a row into the list cache.
  created_by: read.created_by,
  notes: read.notes,
});
