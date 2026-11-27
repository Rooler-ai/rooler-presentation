export type RailDocumentTone = "done" | "waiting" | "warning" | "failed";

export interface RailDocumentStatus {
  label: string;
  tone: RailDocumentTone;
}

/**
 * A slot's pill on the rail. The design draws two — "Uploaded" and "Pending"
 * (not uploaded yet) — so the grid's `missing` reads Pending, and a file on
 * file reads Uploaded whatever its review stage (the backend's own `pending`
 * means "on file, not approved yet"). The expiry states keep their warning:
 * Expiring (within 30 days) and Expired.
 */
export const railDocumentStatus = (status: string): RailDocumentStatus => {
  switch (status) {
    case "missing":
      return { label: "Pending", tone: "waiting" };
    case "expiring_soon":
      return { label: "Expiring", tone: "warning" };
    case "expired":
      return { label: "Expired", tone: "failed" };
    default:
      return { label: "Uploaded", tone: "done" };
  }
};
