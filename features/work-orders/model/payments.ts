import type { FolderRead } from "@/shared/api/generated/models";
import type { WorkOrderPaymentFormValues } from "@/shared/schemas";

import {
  BillStatus,
  WorkOrderBillReadLink,
  type WorkOrderPaymentCreate,
  type WorkOrderPaymentRead,
  type WorkOrderPaymentUpdate,
} from "./types";

/*
 * The Payments tab's rules (BAC-522; the backend's answers are in
 * docs/guides/fleet/10-work-order-payments.md). A payment is money paid to the
 * repair shop, recorded by hand; the bills are the shop's invoice linked to the
 * work order and the bills its vendor shares landed on.
 */

/** The file manager's owner type for a work order's files. */
export const WORK_ORDER_FILES_OWNER_TYPE = "work_orders";

/** The system folder a payment's receipt goes to (next to Invoices, `work_order_invoices`). */
export const WORK_ORDER_RECEIPTS_FOLDER = "work_order_receipts";

/** What the receipt well takes. */
export const WORK_ORDER_RECEIPT_ACCEPT =
  "application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png";

/** "Work Order Receipts" / "work_order_receipts" → "work_order_receipts". */
const folderKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, "_");

export const findReceiptsFolder = (folders: readonly FolderRead[]): FolderRead | null =>
  folders.find((folder) => folderKey(folder.name) === WORK_ORDER_RECEIPTS_FOLDER) ?? null;

/** Today as the calendar day the date field holds (`YYYY-MM-DD`, the browser's own day). */
export const localTodayIso = (now: Date = new Date()): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/** The Bills table's Kind column. */
export const billLinkLabel = (link: string): string =>
  link === WorkOrderBillReadLink.work_order
    ? "Shop invoice"
    : link === WorkOrderBillReadLink.vendor_share
      ? "Vendor share"
      : link;

/** A bill's status as a dot + label, in the token colours of the Bills board. */
export const BILL_STATUS_PRESENTATION: Record<string, { label: string; color: string }> = {
  [BillStatus.pending]: { label: "Pending", color: "var(--label-secondary)" },
  [BillStatus.posted]: { label: "Posted", color: "var(--accent-blue)" },
  [BillStatus.paid]: { label: "Paid", color: "var(--accent-green)" },
};

export const billStatusPresentation = (status: string) =>
  BILL_STATUS_PRESENTATION[status] ?? { label: status || "—", color: "var(--label-secondary)" };

const orNull = (value: string | null | undefined): string | null =>
  value?.trim() ? value.trim() : null;

/** The dialog's starting values: a new payment, or the one being edited. */
export function paymentFormValues(
  payment: WorkOrderPaymentRead | null,
  defaults: { method: string | null; vendorUuid: string | null; today: string },
): WorkOrderPaymentFormValues {
  if (payment) {
    return {
      amount: payment.amount ?? "",
      paid_on: payment.paid_on ?? defaults.today,
      method: payment.method ?? "",
      reference: payment.reference ?? "",
      paid_to_uuid: payment.paid_to?.uuid ?? null,
      note: payment.note ?? "",
    };
  }
  return {
    amount: "",
    paid_on: defaults.today,
    // `payment_type` is the planned way to pay (BAC-522 Q6): a sensible first guess.
    method: defaults.method ?? "",
    reference: "",
    paid_to_uuid: defaults.vendorUuid,
    note: "",
  };
}

/** `proofFileUuid`: a receipt just uploaded; `undefined` = none picked. */
export function toPaymentCreate(
  values: WorkOrderPaymentFormValues,
  proofFileUuid?: string,
): WorkOrderPaymentCreate {
  return {
    amount: values.amount.trim(),
    paid_on: values.paid_on,
    method: (values.method || null) as WorkOrderPaymentCreate["method"],
    reference: orNull(values.reference),
    // Absent = the work order's vendor, on the backend's side too.
    ...(values.paid_to_uuid ? { paid_to_uuid: values.paid_to_uuid } : {}),
    note: orNull(values.note),
    ...(proofFileUuid ? { proof_file_uuid: proofFileUuid } : {}),
  };
}

/**
 * The PATCH sends every field the dialog shows (`null` clears an optional one).
 * `receipt`: `{ uuid }` = a new receipt, `null` = the saved one removed,
 * `undefined` = left as it is (the field is not sent).
 */
export function toPaymentUpdate(
  values: WorkOrderPaymentFormValues,
  receipt?: { uuid: string } | null,
): WorkOrderPaymentUpdate {
  return {
    amount: values.amount.trim(),
    paid_on: values.paid_on,
    method: (values.method || null) as WorkOrderPaymentUpdate["method"],
    reference: orNull(values.reference),
    paid_to_uuid: values.paid_to_uuid || null,
    note: orNull(values.note),
    ...(receipt === undefined ? {} : { proof_file_uuid: receipt ? receipt.uuid : null }),
  };
}
