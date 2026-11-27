"use client";

import { EntitySelect } from "@/shared/ui";

export interface DriverSelectorProps {
  value: string | null;
  onChange: (driverUuid: string | null) => void;
  disabled?: boolean;
  triggerId?: string;
}

/** Single-select driver picker — thin wrapper over the universal `EntitySelect`. */
export function DriverSelector({ value, onChange, disabled, triggerId }: DriverSelectorProps) {
  return (
    <EntitySelect
      entityType="driver"
      value={value}
      onChange={onChange}
      disabled={disabled}
      triggerId={triggerId}
      placeholder="Select a driver"
    />
  );
}
