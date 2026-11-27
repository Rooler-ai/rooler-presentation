import { apDriverPayrollLinesApi } from "../api/ap-driver-payroll-lines";

/**
 * Fetch a settlement's rendered PDF and trigger a browser download. The endpoint
 * responds with a Blob (orval `responseType: "blob"`); we wrap it in an object
 * URL and click a transient anchor, then revoke.
 */
export async function downloadSettlementPdf(
  dplUuid: string,
  fileLabel?: string | null,
): Promise<void> {
  const blob = await apDriverPayrollLinesApi.pdf(dplUuid);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `settlement-${fileLabel?.trim() || dplUuid}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
