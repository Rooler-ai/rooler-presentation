"use client";

import { EntitySelect } from "@/shared/ui";

export interface VendorSelectorProps {
  value: string | null;
  onChange: (vendorUuid: string | null) => void;
  disabled?: boolean;
  allowNone?: boolean;
  placeholder?: string;
  triggerId?: string;
  showAddButton?: boolean;
  onAddClick?: () => void;
}

/** Vendor picker — thin wrapper over the universal `EntitySelect`. */
export function VendorSelector({ placeholder = "Select vendor", ...props }: VendorSelectorProps) {
  return <EntitySelect entityType="vendor" placeholder={placeholder} {...props} />;
}
