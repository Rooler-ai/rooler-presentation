import type { StatusDotConfig } from "./subscription-status";

/** Raw Stripe invoice statuses — no enum model on the backend, so mirrored here. */
export type InvoiceStatus = "draft" | "open" | "paid" | "uncollectible" | "void";

export const INVOICE_STATUS_CONFIG: Record<InvoiceStatus, StatusDotConfig> = {
  draft: { label: "Draft", dotColor: "#64748b" },
  open: { label: "Open", dotColor: "#d97706" },
  paid: { label: "Paid", dotColor: "#059669" },
  uncollectible: { label: "Uncollectible", dotColor: "#dc2626" },
  void: { label: "Void", dotColor: "#64748b" },
};

const FALLBACK_STATUS_CONFIG: StatusDotConfig = { label: "Unknown", dotColor: "#64748b" };

export const invoiceStatusConfig = (status: string | null | undefined): StatusDotConfig =>
  (status && INVOICE_STATUS_CONFIG[status as InvoiceStatus]) || FALLBACK_STATUS_CONFIG;
