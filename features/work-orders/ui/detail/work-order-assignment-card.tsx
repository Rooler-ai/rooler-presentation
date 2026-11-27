"use client";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { DriverPageLink, EntityLink, InfoGrid, type InfoGridItem } from "@/shared/ui";

import { formatMiles } from "@/shared/lib/format";

import { formatWoDate, formatWoDateTime } from "../../lib/formatters";
import type { WorkOrderRead } from "../../model/types";

/** Link when the reference resolves, plain text otherwise. */
function refValue(name: string | null | undefined, href: string | null) {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  if (!href) return trimmed;
  return <EntityLink href={href}>{trimmed}</EntityLink>;
}

/**
 * "Assignment" card of the work order detail page (view mode, Figma
 * 6559:143816) — who and what the work order is on, plus its schedule (dates,
 * check-in/out, odometer): a plain 18px title over a bordered `InfoGrid` of
 * three cells a row, the odometer on a row of its own. Billing lives in the
 * General card, not here — see `WorkOrderGeneralCard`.
 */
export function WorkOrderAssignmentCard({
  workOrder: wo,
  className,
}: {
  workOrder: WorkOrderRead;
  className?: string;
}) {
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();

  const items: InfoGridItem[] = [
    {
      label: "Truck",
      value: refValue(wo.truck?.truck_number, wo.truck ? truckPageHref(wo.truck.uuid) : null),
    },
    {
      label: "Trailer",
      value: refValue(
        wo.trailer?.trailer_number,
        wo.trailer ? trailerPageHref(wo.trailer.uuid) : null,
      ),
    },
    {
      label: "Driver",
      value: wo.driver?.full_name ? (
        <DriverPageLink driverUuid={wo.driver.uuid} name={wo.driver.full_name} />
      ) : null,
    },
    {
      label: "Second driver",
      value: wo.secondary_driver?.full_name ? (
        <DriverPageLink
          driverUuid={wo.secondary_driver.uuid}
          name={wo.secondary_driver.full_name}
        />
      ) : null,
    },
    { label: "Assignee", value: wo.assignee?.full_name },
    { label: "Scheduled on", value: wo.scheduled_on ? formatWoDate(wo.scheduled_on) : null },
    { label: "Due date", value: wo.due_date ? formatWoDate(wo.due_date) : null },
    { label: "Checked in", value: wo.checked_in_at ? formatWoDateTime(wo.checked_in_at) : null },
    { label: "Checked out", value: wo.checked_out_at ? formatWoDateTime(wo.checked_out_at) : null },
    {
      label: "Odometer",
      value: wo.odometer == null ? null : formatMiles(wo.odometer),
      span: "full",
    },
  ];

  return (
    <section className={cn("flex flex-col gap-3 bg-surface p-3", className)}>
      <h3 className="text-lg/6 font-semibold text-label">Assignment</h3>
      <InfoGrid items={items} columns={3} />
    </section>
  );
}
