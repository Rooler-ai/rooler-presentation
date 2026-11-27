"use client";

import type { DriverSummaryForTrailer as AssignedDriver } from "@/shared/api/generated/models";

interface AssignedDriversCellProps {
  drivers: AssignedDriver[];
}

export function AssignedDriversCell({ drivers }: AssignedDriversCellProps) {
  if (!drivers || drivers.length === 0) {
    return <span className="text-muted-foreground text-sm">-</span>;
  }

  const sorted = [...drivers].sort((a, b) =>
    a.is_primary === b.is_primary ? 0 : a.is_primary ? -1 : 1
  );

  return (
    <div className="text-sm">
      {sorted.map((driver, index) => (
        <span key={driver.uuid} className={driver.is_primary ? "font-medium" : ""}>
          {driver.name}
          {index < sorted.length - 1 && " / "}
        </span>
      ))}
    </div>
  );
}
