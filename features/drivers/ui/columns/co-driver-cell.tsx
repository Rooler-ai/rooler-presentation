"use client";

import { DriverPageLink } from "@/shared/ui";

import { Text } from "./text-cell";

/** The co-driver's name, a link to their page. Their pay split is its own column. */
export function CoDriverCell({
  coDriverName,
  coDriverId,
}: {
  coDriverName: string;
  coDriverId: string | null;
}) {
  if (!coDriverName.trim()) return <Text value={null} />;
  return <DriverPageLink driverUuid={coDriverId} name={coDriverName} className="font-medium" />;
}
