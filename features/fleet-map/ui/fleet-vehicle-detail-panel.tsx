import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { DetailSideCardRow, OutlineStatusBadge } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import {
  FLEET_STATUS_CONFIG,
  formatFuel,
  formatHeading,
  formatAddressLines,
  formatDuration,
  formatMpg,
  formatOdometer,
  formatSpeed,
  type FleetVehicle,
  type FleetVehicleDetail,
} from "../model";

// Figma 5204:89512 — 110px labels; long ones ("Running time (within 1 day)") wrap.
const LABEL_CLASS = "w-[110px] text-label-tertiary";

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <DetailSideCardRow label={label} labelClassName={LABEL_CLASS}>
    {children}
  </DetailSideCardRow>
);

const Group = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col gap-2">{children}</div>
);

const Divider = () => <div className="border-t border-dashed border-line" />;

/** A readout still on its way in — the row keeps its height. */
const Pending = () => <Skeleton className="h-4 w-20" />;

export interface FleetVehicleDetailPanelProps {
  vehicle: FleetVehicle;
  /** Null while it loads or until something serves it — its readouts print a dash. */
  detail: FleetVehicleDetail | null;
  /** The detail fetch is in flight: its readouts show a placeholder. */
  isDetailLoading?: boolean;
  onBack: () => void;
  className?: string;
}

/**
 * One truck, opened from the list (Figma 5204:89503): number and status over
 * who runs it, where it is and what its telematics say. Takes the list
 * panel's place; the arrow goes back to the list.
 */
export function FleetVehicleDetailPanel({
  vehicle,
  detail,
  isDetailLoading = false,
  onBack,
  className,
}: FleetVehicleDetailPanelProps) {
  const status = FLEET_STATUS_CONFIG[vehicle.status];
  const address = formatAddressLines(detail?.location ?? null);
  /** A readout from the detail fetch: a placeholder while it is in flight. */
  const fromDetail = (value: ReactNode) => (isDetailLoading ? <Pending /> : value);
  return (
    <section
      aria-label={`Truck ${vehicle.number}`}
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-2xl border border-line",
        className,
      )}
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-surface-card p-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to all trucks"
            className="-m-1 shrink-0 rounded-md p-1 text-label outline-none hover:bg-surface-tertiary focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <IconArrowNarrowLeft className="size-5" />
          </button>
          <h2 className="truncate text-base/[22px] font-semibold text-label">{vehicle.number}</h2>
        </div>
        <OutlineStatusBadge label={status.label} className={status.textClass} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        <Group>
          <Row label="Dispatcher:">{vehicle.dispatcher?.name ?? "—"}</Row>
          <Row label="Driver:">{vehicle.driver?.name ?? "—"}</Row>
          <Row label="MC number:">{fromDetail(detail?.mcNumber ?? "—")}</Row>
        </Group>
        <Divider />
        <Group>
          <Row label="Last update time:">{formatDateTime(vehicle.positionAt)}</Row>
          <Row label="From:">{fromDetail(detail?.from ?? "—")}</Row>
          <Row label="Current location:">
            {address ? (
              <>
                {address.street}
                {address.street && address.place ? <br /> : null}
                {address.place}
              </>
            ) : (
              // The list's one-line address until the detail serves the split one.
              (vehicle.location ?? "—")
            )}
          </Row>
        </Group>
        <Divider />
        <Group>
          <Row label="Odometer">{fromDetail(formatOdometer(detail?.odometerMiles ?? null))}</Row>
          <Row label="Fuel level">{fromDetail(formatFuel(detail?.fuelPercent ?? null))}</Row>
          <Row label="MPG">{fromDetail(formatMpg(detail?.mpg ?? null))}</Row>
          <Row label="Idle time">{fromDetail(formatDuration(detail?.idleSeconds ?? null))}</Row>
          <Row label="Running time (within 1 day)">
            {fromDetail(formatDuration(detail?.runningSecondsDay ?? null))}
          </Row>
          <Row label="Speed">{formatSpeed(vehicle.speedMph)}</Row>
          <Row label="Direction">{formatHeading(vehicle.headingDegrees)}</Row>
        </Group>
      </div>
    </section>
  );
}
