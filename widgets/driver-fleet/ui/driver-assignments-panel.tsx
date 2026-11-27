"use client";

import type { ReactNode } from "react";

import { formatCoDriverName } from "@/features/drivers";
import type { DriverRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { DispatcherPageLink, EntityLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

const EMPTY = "—";

type FieldProps = {
  label: string;
  /** Text or a ready link node; blank/empty renders the "—" fallback. */
  value: ReactNode;
  /** Render a bar in place of the value until the driver record arrives. */
  isLoading?: boolean;
  className?: string;
};

/**
 * One cell of the panel grid: a tertiary label over a semibold value. Cells
 * carry their own border and overlap it by a pixel, so the grid reads as one
 * hairline rule between them rather than a doubled one.
 */
function AssignmentField({ label, value, isLoading, className }: FieldProps) {
  const isBlank = value == null || (typeof value === "string" && !value.trim());
  return (
    <div
      className={cn(
        "-mb-px -mr-px flex min-w-0 flex-col items-start justify-center gap-0.5 border border-line px-3 py-2",
        className,
      )}
    >
      <span className="truncate text-sm font-medium text-label-tertiary">{label}</span>
      {isLoading ? (
        <Skeleton className="h-5 w-24" />
      ) : isBlank ? (
        <span className="truncate text-sm font-semibold text-label">{EMPTY}</span>
      ) : typeof value === "string" ? (
        <span className="truncate text-sm font-semibold text-label">{value}</span>
      ) : (
        value
      )}
    </div>
  );
}

export type DriverAssignmentsPanelProps = {
  driver?: DriverRead;
  isLoading?: boolean;
};

/**
 * The driver's current assignment (Figma 1578:118253): truck and trailer side
 * by side over the co-driver, current load and dispatcher. Every value comes
 * straight off the driver record; all but the dispatcher (no page yet) link
 * to their detail pages with `?from=` back-links.
 */
export function DriverAssignmentsPanel({ driver, isLoading }: DriverAssignmentsPanelProps) {
  const { truckPageHref, trailerPageHref, driverPageHref, loadPageHref } =
    useEntityDetailUrlOpeners();

  return (
    <div className="overflow-clip rounded-2xl border border-line">
      <div className="flex items-stretch">
        <AssignmentField
          className="flex-1"
          isLoading={isLoading}
          label="Truck"
          value={
            driver?.current_truck ? (
              <EntityLink href={truckPageHref(driver.current_truck.uuid)} className="font-semibold">
                {driver.current_truck.truck_number}
              </EntityLink>
            ) : null
          }
        />
        <AssignmentField
          className="flex-1"
          isLoading={isLoading}
          label="Trailer"
          value={
            driver?.current_trailer ? (
              <EntityLink
                href={trailerPageHref(driver.current_trailer.uuid)}
                className="font-semibold"
              >
                {driver.current_trailer.trailer_number}
              </EntityLink>
            ) : null
          }
        />
      </div>
      <AssignmentField
        isLoading={isLoading}
        label="Co-Driver"
        value={
          driver?.co_driver ? (
            <EntityLink
              href={driverPageHref(driver.co_driver.co_driver_uuid)}
              className="font-semibold"
            >
              {formatCoDriverName(driver)}
            </EntityLink>
          ) : (
            (driver && formatCoDriverName(driver)) || null
          )
        }
      />
      <AssignmentField
        isLoading={isLoading}
        label="Current Load"
        value={
          driver?.current_load ? (
            <EntityLink href={loadPageHref(driver.current_load.uuid)} className="font-semibold">
              {driver.current_load.load_number}
            </EntityLink>
          ) : null
        }
      />
      <AssignmentField
        isLoading={isLoading}
        label="Dispatcher"
        value={
          driver?.current_dispatcher?.name?.trim() ? (
            <DispatcherPageLink
              dispatcherUuid={driver.current_dispatcher.uuid}
              name={driver.current_dispatcher.name}
              className="font-semibold"
            />
          ) : null
        }
      />
    </div>
  );
}
