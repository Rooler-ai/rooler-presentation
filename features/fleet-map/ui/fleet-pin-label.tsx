import { cn } from "@/shared/lib/cn";

import { FLEET_STATUS_CONFIG, type FleetVehicleStatus } from "../model";

/*
 * Pixels from the pin's centre (the map coordinate) up to the label's tip:
 * the frame keeps the tip 8px off the pin's 36px blue disc (Figma 5209:90488),
 * and our pin draws that disc 16px in radius inside its 2px white ring.
 */
export const FLEET_PIN_LABEL_OFFSET: [number, number] = [0, -24];

/**
 * The bubble over a hovered pin (Figma 5209:90488): a white pill with the
 * truck number (12/16 medium) and a 16px dot in its status colour, over a
 * 16×8 tip pointing at the pin, the whole shape on a soft drop shadow. Purely
 * visual — the list and the detail panel carry the same number.
 */
export function FleetPinLabel({ number, status }: { number: string; status: FleetVehicleStatus }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex flex-col items-center drop-shadow-[0px_20px_20px_rgba(194,194,194,0.5)]"
    >
      <div className="-mb-0.5 flex items-center gap-1 rounded-full bg-surface p-1">
        <span className="text-xs/4 font-medium whitespace-nowrap text-label">{number}</span>
        <span
          className={cn("size-4 shrink-0 rounded-full", FLEET_STATUS_CONFIG[status].chipClass)}
        />
      </div>
      <svg width="16" height="8" viewBox="0 0 16 8" className="fill-surface">
        {/* The frame's Polygon 3 (5209:90492): rounded corners, its tip on the box's bottom edge. */}
        <path d="M8.788 7.713a1.2 1.2 0 0 1-1.576 0L.308 1.583C-.361.989.132 0 1.096 0h13.808c.964 0 1.457.989.788 1.583z" />
      </svg>
    </div>
  );
}
