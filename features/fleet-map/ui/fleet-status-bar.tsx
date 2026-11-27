"use client";

import { useMemo } from "react";

import { cn } from "@/shared/lib/cn";
import { PillTabs, type PillTabItem } from "@/shared/ui";

import type { FleetStatusFilter } from "../lib";
import { FLEET_STATUS_CONFIG, FLEET_STATUS_BAR, type FleetVehicleStatus } from "../model";

export interface FleetStatusBarProps {
  value: FleetStatusFilter;
  onChange: (value: FleetStatusFilter) => void;
  /** Units after the search and the dispatcher filter — what "All" counts. */
  total: number;
  counts: Record<FleetVehicleStatus, number>;
  className?: string;
}

/**
 * The bar over the map (Figma 5204:90305): All plus a tab per status, each
 * with its count in the status colour. Picking one narrows the list and the
 * pins together.
 */
export function FleetStatusBar({ value, onChange, total, counts, className }: FleetStatusBarProps) {
  const items = useMemo<PillTabItem<FleetStatusFilter>[]>(
    () => [
      { value: "all", label: "All", count: total },
      ...FLEET_STATUS_BAR.map((status) => ({
        value: status,
        label: FLEET_STATUS_CONFIG[status].label,
        count: counts[status],
        countClassName: FLEET_STATUS_CONFIG[status].chipClass,
      })),
    ],
    [total, counts],
  );

  return (
    <PillTabs
      items={items}
      value={value}
      onChange={onChange}
      ariaLabel="Filter by status"
      className={cn("rounded-xl", className)}
    />
  );
}
