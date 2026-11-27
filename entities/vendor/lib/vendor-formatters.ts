import type { VendorRead } from "@/shared/api/generated/models";

/** Joins the vendor address parts into a single line; "—" when empty. */
export const formatVendorAddress = (
  vendor: Pick<
    VendorRead,
    "address_line1" | "address_line2" | "city" | "state" | "postal_code" | "country"
  >,
): string => {
  const parts = [
    vendor.address_line1,
    vendor.address_line2,
    vendor.city,
    vendor.state,
    vendor.postal_code,
    vendor.country,
  ].filter((p): p is string => Boolean(p && p.trim()));
  return parts.length ? parts.join(", ") : "—";
};

/** NET-N payment terms (e.g. 30 → "NET 30"); "—" when unset. */
export const formatPaymentTerms = (days: number | null | undefined): string =>
  days != null ? `NET ${days}` : "—";
