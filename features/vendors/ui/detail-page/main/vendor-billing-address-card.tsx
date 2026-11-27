"use client";

import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { IconMarkerPin04 } from "@/shared/ui/icons";
import type { VendorRead } from "@/shared/api/generated/models";

/**
 * "Billing Address" card of the vendor detail page's Main tab (view mode).
 * While `billing_same_as_address` is set the backend mirrors the primary
 * address into these fields — same display formula
 * `VendorBillingAddressSection` (the section this replaces) used.
 */
export function VendorBillingAddressCard({
  vendor,
  className,
}: {
  vendor: VendorRead;
  className?: string;
}) {
  const sameAsAddress = vendor.billing_same_as_address ?? false;

  const items: InfoGridItem[] = [
    { label: "Same as address", value: sameAsAddress ? "Yes" : "No" },
    {
      label: "Address line 1",
      value: sameAsAddress ? vendor.address_line1 : vendor.billing_address_line1,
    },
    {
      label: "Address line 2",
      value: sameAsAddress ? vendor.address_line2 : vendor.billing_address_line2,
    },
    { label: "City", value: sameAsAddress ? vendor.city : vendor.billing_city },
    { label: "State", value: sameAsAddress ? vendor.state : vendor.billing_state },
    {
      label: "Postal code",
      value: sameAsAddress ? vendor.postal_code : vendor.billing_postal_code,
    },
    {
      label: "Country",
      value: sameAsAddress ? vendor.country : vendor.billing_country,
      span: "full",
    },
  ];

  return (
    <InfoGridCard
      icon={IconMarkerPin04}
      title="Billing Address"
      items={items}
      className={className}
    />
  );
}
