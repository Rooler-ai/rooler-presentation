import type { ComponentType } from "react";
import { Banknote, CheckCircle, CircleAlert, Clock, Send, TriangleAlert } from "lucide-react";

import type { LoadInvoiceStatus } from "@/shared/api/generated/models";

/** Statuses the batch loads bulk actions can set on a line. */
export type ArBatchLoadEditableInvoiceStatus = "pending" | "invoiced" | "paid" | "short_paid";

export interface ArLoadInvoiceStatusConfig {
  label: string;
  /** Colours the label *and* its icon — they always match. */
  textClassName: string;
  icon: ComponentType<{ className?: string }>;
}

/**
 * Invoice-status pill config, in the `OutlineStatusBadge` shape.
 *
 * Speaks the same colour language as `ArBatchStatusBadge`, so a batch and the
 * lines inside it read as one family: orange = still moving, blue = out with
 * the broker/factor, green = settled, red = needs attention.
 *
 * The column is display-only: invoice status changes through a partial payment
 * or the table's bulk actions, not by editing a cell.
 */
export const AR_LOAD_INVOICE_STATUS_CONFIG: Record<LoadInvoiceStatus, ArLoadInvoiceStatusConfig> = {
  pending: { label: "Pending", textClassName: "text-accent-orange", icon: Clock },
  invoiced: { label: "Invoiced", textClassName: "text-accent-blue", icon: Send },
  send_failed: { label: "Send Failed", textClassName: "text-destructive", icon: TriangleAlert },
  // The factor advanced the money but the broker hasn't settled — still "out
  // with the factor", so it stays blue like Invoiced.
  funded: { label: "Funded", textClassName: "text-accent-blue", icon: Banknote },
  paid: { label: "Paid", textClassName: "text-accent-green", icon: CheckCircle },
  short_paid: { label: "Short Paid", textClassName: "text-accent-orange", icon: CircleAlert },
  // More came in than was invoiced — settled, but someone has to reconcile it.
  over_paid: { label: "Over Paid", textClassName: "text-accent-orange", icon: CircleAlert },
};

/**
 * Whether a line's invoice actually reached the factor (`is_delivered`).
 *
 * Distinct from invoice status: a line can be `invoiced` and still undelivered
 * when the upload failed. Undelivered lines on a posted / delivery_failed batch
 * are exactly what `POST …/loads/resend` and `…/loads/mark-delivered` target.
 */
export const AR_LOAD_DELIVERY_CONFIG = {
  delivered: {
    label: "Delivered",
    textClassName: "text-accent-green",
    icon: CheckCircle,
  },
  undelivered: {
    label: "Not delivered",
    textClassName: "text-destructive",
    icon: TriangleAlert,
  },
} satisfies Record<string, ArLoadInvoiceStatusConfig>;
