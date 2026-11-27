import type { OwnershipType } from "@/shared/api/generated/models";

/**
 * How a vehicle's title is held, in the words the detail pages use. `driver`
 * reads as "Owner operator" — the industry term for the driver-owned tractor
 * or trailer the API calls simply `driver`.
 */
export const OWNERSHIP_TYPE_LABELS: Record<OwnershipType, string> = {
  company: "Company",
  driver: "Owner operator",
  vendor: "Vendor",
  other: "Other",
};
