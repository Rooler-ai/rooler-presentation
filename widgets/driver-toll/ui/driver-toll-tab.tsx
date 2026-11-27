"use client";

import { TollDeviceAssignmentTable } from "@/features/toll-devices";
import { TollsTable } from "@/features/tolls";
import { DetailPageSection } from "@/shared/ui/detail";

export type DriverTollTabProps = {
  driverUuid: string;
};

/**
 * Toll tab of the driver detail page — this driver's crossings, the toll
 * companion to the Fuel tab's purchases.
 *
 * Full-width sections rather than the Fuel tab's body-plus-rail: a transponder
 * is mounted on a truck, not handed to a person, so there is no per-driver
 * device to stand beside the list — only the tags they have been linked to,
 * which is a list of its own. KPIs and charts wait on the toll analytics
 * endpoints.
 */
export function DriverTollTab({ driverUuid }: DriverTollTabProps) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary">
      <DetailPageSection title="Toll transactions" maxRows={6}>
        <TollsTable
          driverUuid={driverUuid}
          hideToolbar
          autoHeight
          // Its own param so the Fuel tab's filters don't follow the reader
          // across the tab bar.
          filtersParamKey="toll_filters"
        />
      </DetailPageSection>

      {/* The tags this driver has been linked to — the truck page's
          "Transponder history", read from the driver's end of the same list.
          Often empty: a tag mounts on a truck, and a crossing usually resolves
          to a driver through the trip rather than a direct link. */}
      <DetailPageSection title="Transponder history" maxRows={6}>
        <TollDeviceAssignmentTable scope={{ by: "driver", uuid: driverUuid }} />
      </DetailPageSection>
    </div>
  );
}
