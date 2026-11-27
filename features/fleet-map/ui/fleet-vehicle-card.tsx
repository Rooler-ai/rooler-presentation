import { memo } from "react";

import { formatDateTime } from "@/shared/lib/format";
import { DetailSideCardRow, OutlineStatusBadge } from "@/shared/ui";

import { FLEET_STATUS_CONFIG, type FleetVehicle } from "../model";

// Figma 5184:88521 — 90px labels; values truncate so every card keeps one height.
const LABEL_CLASS = "w-[90px] text-label-tertiary";

/**
 * One truck in the list panel: number + status pill over Driver / Dispatcher /
 * Last update. The whole card opens the truck.
 */
export const FleetVehicleCard = memo(function FleetVehicleCard({
  vehicle,
  onSelect,
}: {
  vehicle: FleetVehicle;
  onSelect: (uuid: string) => void;
}) {
  const status = FLEET_STATUS_CONFIG[vehicle.status];
  return (
    <article className="relative overflow-hidden rounded-xl border border-line bg-surface hover:border-label-quaternary has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
      <header className="flex items-center justify-between gap-2 border-b border-line bg-surface-card p-2">
        {/* The number is the card's button; its ::after stretches over the
            whole card, so a click anywhere opens the truck. */}
        <button
          type="button"
          onClick={() => onSelect(vehicle.uuid)}
          className="truncate text-left text-sm/5 font-medium text-label outline-none after:absolute after:inset-0"
        >
          {vehicle.number}
        </button>
        <OutlineStatusBadge label={status.label} className={status.textClass} />
      </header>
      <div className="flex flex-col gap-0.5 p-2">
        <DetailSideCardRow label="Driver:" labelClassName={LABEL_CLASS}>
          <span className="block truncate">{vehicle.driver?.name ?? "—"}</span>
        </DetailSideCardRow>
        <DetailSideCardRow label="Dispatcher:" labelClassName={LABEL_CLASS}>
          <span className="block truncate">{vehicle.dispatcher?.name ?? "—"}</span>
        </DetailSideCardRow>
        <DetailSideCardRow label="Last update:" labelClassName={LABEL_CLASS}>
          <span className="block truncate">{formatDateTime(vehicle.positionAt)}</span>
        </DetailSideCardRow>
      </div>
    </article>
  );
});
