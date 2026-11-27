"use client";

import { useEffect, useState } from "react";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useSetCurrentWaypointMutation } from "../../hooks";
import { ORIGIN_DELIVERY_META_KEY } from "../../model/driver-meta";
import { stopLabel } from "../../model/waypoint-label";
import type { Dispatch } from "../../model/dispatch";
import { DriverMetaNoteCell } from "./driver-meta-note-cell";

/**
 * Origin/Delivery as the dispatcher's own control, not a readout: picking a
 * stop moves the load's `current_waypoint_uuid`, which is what drives the ETA,
 * miles-left and appointment on this same row.
 *
 * Options are keyed by waypoint uuid rather than by address — a round trip can
 * list the same yard twice, and matching on the printed address would move the
 * load to whichever one came first.
 */
export const OriginDeliveryCell = ({ row }: { row: { original: Dispatch } }) => {
  const { waypoints, loadId, currentWaypointUuid, originDelivery } = row.original;
  const { mutateAsync } = useSetCurrentWaypointMutation();
  const canUpdate = useCan(PERMISSIONS.LOAD_UPDATE);

  // Sorted by `order`, not by arrival: the sheet reads as the route does.
  const stops = [...waypoints].sort((a, b) => a.order - b.order);
  const serverValue = currentWaypointUuid ?? stops[0]?.uuid ?? "";
  const [selected, setSelected] = useState(serverValue);

  useEffect(() => {
    setSelected(serverValue);
  }, [serverValue]);

  // No load → nothing to pick between; the cell becomes the dispatcher's own
  // free-text note instead ("where is this truck headed / parked"), stored in
  // the primary driver's meta and mirrored to the co-driver's.
  if (!loadId) {
    return (
      <DriverMetaNoteCell
        dispatch={row.original}
        metaKey={ORIGIN_DELIVERY_META_KEY}
        placeholder="Add origin/delivery…"
        ariaLabel="Origin/Delivery note"
      />
    );
  }

  // A load whose stops the board didn't ship leaves nothing to pick between —
  // the plain address stays.
  if (stops.length === 0) {
    return <span className="text-sm">{originDelivery}</span>;
  }

  const current = stops.find((stop) => stop.uuid === selected);

  // Without load:update the cell is a readout of the current stop.
  if (!canUpdate) {
    return (
      <span className="truncate text-sm">
        {current ? current.shortAddress : originDelivery || "—"}
      </span>
    );
  }

  const handleChange = async (waypointUuid: string) => {
    const previous = selected;
    setSelected(waypointUuid);
    try {
      // Silent on success — the select already shows the new stop.
      await mutateAsync({ loadUuid: loadId, waypointUuid });
    } catch (error) {
      setSelected(previous);
      showErrorToast(getApiErrorMessage(error, "Failed to update the current stop"));
    }
  };

  return (
    <Select value={selected} onValueChange={handleChange}>
      <SelectTrigger
        aria-label="Current stop"
        className="h-8 w-full border-none bg-transparent px-1 shadow-none focus:ring-0 data-[state=open]:bg-accent/50"
      >
        <SelectValue>
          <span className="truncate text-sm">
            {current ? current.shortAddress : originDelivery || "Select stop"}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {stops.map((stop) => (
          <SelectItem key={stop.uuid} value={stop.uuid}>
            {stopLabel(stop)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
