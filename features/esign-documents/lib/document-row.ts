import { esignDriverStatusMeta, esignPackageHref } from "@/entities/esign";
import type { EsignBoardDocumentRead } from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";

/** The line under the document's name: its package title, else its template. */
export const documentPackageLabel = (row: EsignBoardDocumentRead): string | null =>
  row.package?.title || row.package?.template_name || null;

/** Where a row leads: the Packages tab opened on its package, in the row's company. */
export const documentPackageHref = (row: EsignBoardDocumentRead): string | null =>
  row.package?.uuid ? esignPackageHref(row.package.uuid, row.company?.uuid) : null;

/**
 * The Updated cell (Figma 6431:114503, "Signed 2 forms Oct 16, 7:40 PM"):
 * where the document stands and when it last moved — "Driver signed · Oct
 * 16, 2026, 07:40 PM", "Signed by both · …"; a scheduled one says when it
 * goes out ("Sends on Oct 26, 2026").
 */
export function documentUpdatedLine(
  row: Pick<
    EsignBoardDocumentRead,
    "driver_status" | "carrier_status" | "send_on" | "updated_at" | "signed_at" | "sent_at"
  >,
): string {
  if (row.driver_status === "scheduled" && row.send_on) {
    return `Sends on ${formatDate(row.send_on)}`;
  }
  const state =
    row.driver_status === "signed" && row.carrier_status === "signed"
      ? "Signed by both"
      : esignDriverStatusMeta(row.driver_status).label;
  const at = row.updated_at ?? row.signed_at ?? row.sent_at;
  return at ? `${state} · ${formatDateTime(at)}` : state;
}
