import { loadsGetLoadInvoice } from "@/shared/api/generated/loads/loads";

/**
 * The load's invoice document, rendered live by the API on every call — so the
 * fees and amount always match the current line.
 *
 * `GET /loads/{uuid}/invoice` streams a PDF but its OpenAPI 200 declares no
 * content at all, so orval types it `void`; the cast restores the real shape.
 * Same spec bug, same workaround as `features/loads/api/loads.ts`.
 *
 * Deliberately *not* `GET /accounting/ar/batches/{b}/loads/{l}/invoice/download`:
 * that one returns the merged **factor packet** (invoice + POD/BOL/rate con) and
 * 404s until the batch has actually been sent, which is the wrong artifact and a
 * guaranteed error for a batch still being assembled.
 */
export async function getArLoadInvoicePdf(loadUuid: string): Promise<Blob> {
  return loadsGetLoadInvoice(loadUuid, { responseType: "blob" }) as unknown as Promise<Blob>;
}
