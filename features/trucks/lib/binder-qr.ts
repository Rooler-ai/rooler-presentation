import { z } from "zod";

import type {
  BinderDetailRead,
  BinderQrRead,
  BinderScanInspection,
  BinderScanRead,
} from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

/**
 * Pure helpers for the Binder tab's rail (§38, `docs/guides/fleet/03-binders.md`):
 * the QR card preview, its code line, the replace form and the scan log rows.
 */

/** The truck number printed on the card: the page's own, else the binder's. */
export function binderCardTruckNumber(
  truckNumber: string | null,
  binder: Pick<BinderDetailRead, "truck_number">,
): string {
  return truckNumber?.trim() || binder.truck_number.trim();
}

/** "Code A-226-7Q4 · version 1 · made Oct 13, 2026". */
export function binderQrCodeLine(qr: Pick<BinderQrRead, "display_id" | "version" | "created_at">) {
  return `Code ${qr.display_id} · version ${qr.version} · made ${formatDate(qr.created_at)}`;
}

/** The success toast after a card download. */
export function binderCardDownloadedMessage(truckNumber: string): string {
  const truck = truckNumber ? `truck ${truckNumber}` : "this truck";
  return `Card for ${truck} downloaded. Print it and stick it inside the cab door.`;
}

/** What a scan did: the server's line, else "Opened N documents". */
export function binderScanLine(scan: Pick<BinderScanRead, "line" | "documents_opened">): string {
  const line = scan.line.trim();
  if (line) return line;
  const n = scan.documents_opened;
  return `Opened ${n} document${n === 1 ? "" : "s"}`;
}

/** "Centerville, TX" — whichever half is known; null when neither is. */
export function binderScanPlace(
  scan: Pick<BinderScanRead, "approx_city" | "approx_state">,
): string | null {
  const parts = [scan.approx_city, scan.approx_state]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(", ") : null;
}

/** "Roadside inspection Oct 13, 2026" ("Roadside inspection" without a date). */
export function binderScanInspectionLabel(
  inspection: Pick<BinderScanInspection, "inspection_date">,
): string {
  return inspection.inspection_date
    ? `Roadside inspection ${formatDate(inspection.inspection_date)}`
    : "Roadside inspection";
}

export const BINDER_REPLACE_REASON_MAX = 500;

/** The replace-the-code form: one optional reason (≤ 500 chars, the backend's cap). */
export const binderReplaceCodeSchema = z.object({
  reason: z
    .string()
    .max(
      BINDER_REPLACE_REASON_MAX,
      `Keep the reason under ${BINDER_REPLACE_REASON_MAX} characters.`,
    ),
});

export type BinderReplaceCodeValues = z.infer<typeof binderReplaceCodeSchema>;

/** The mutation's argument: the trimmed reason, null when blank (the body is then omitted). */
export function binderReplaceReason(values: BinderReplaceCodeValues): string | null {
  const reason = values.reason.trim();
  return reason === "" ? null : reason;
}
