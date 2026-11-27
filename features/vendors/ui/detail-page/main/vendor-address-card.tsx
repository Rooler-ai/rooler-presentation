"use client";

import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { IconMarkerPin01 } from "@/shared/ui/icons";
import type { VendorRead } from "@/shared/api/generated/models";

/** "Address" card of the vendor detail page's Main tab (view mode). */
export function VendorAddressCard({
  vendor,
  className,
}: {
  vendor: VendorRead;
  className?: string;
}) {
  const items: InfoGridItem[] = [
    { label: "Address line 1", value: vendor.address_line1 },
    { label: "Address line 2", value: vendor.address_line2 },
    { label: "City", value: vendor.city },
    { label: "State", value: vendor.state },
    { label: "Postal code", value: vendor.postal_code },
    { label: "Country", value: vendor.country },
  ];

  return (
    <InfoGridCard icon={IconMarkerPin01} title="Address" items={items} className={className} />
  );
}
