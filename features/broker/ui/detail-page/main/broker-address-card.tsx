"use client";

import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { IconMarkerPin01 } from "@/shared/ui/icons";
import type { BrokerRead } from "@/shared/api/generated/models";

/**
 * "Address" card of the broker detail page's Main tab (view mode). The full
 * address line is server-computed — always read-only, in both modes.
 */
export function BrokerAddressCard({
  broker,
  className,
}: {
  broker: BrokerRead;
  className?: string;
}) {
  const items: InfoGridItem[] = [
    { label: "Full address", value: broker.full_address, span: "full" },
    { label: "Address line 1", value: broker.address_line1 },
    { label: "Address line 2", value: broker.address_line2 },
    { label: "City", value: broker.city },
    { label: "State", value: broker.state },
    { label: "Postal code", value: broker.postal_code },
  ];

  return (
    <InfoGridCard icon={IconMarkerPin01} title="Address" items={items} className={className} />
  );
}
