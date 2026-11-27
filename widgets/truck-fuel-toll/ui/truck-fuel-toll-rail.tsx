"use client";

import { fuelCardItems } from "@/entities/fuel";
import { TOLL_DEVICE_PROVIDER_LABELS, TollDeviceStatusBadge } from "@/features/toll-devices";
import { useTruckFuelCardQuery, useTruckTollDeviceQuery } from "@/features/trucks";
import type { TollDeviceRead } from "@/shared/api/generated/models";
import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconCreditCard02, IconReceiptCheck } from "@/shared/ui/icons";

/**
 * The transponder mounted on this truck as `InfoGrid` rows (Figma 1988:161063).
 * Status, who pays and the active flag read as badges the way the design draws
 * them; everything else is plain text.
 */
const tollDeviceItems = (device: TollDeviceRead | null | undefined): InfoGridItem[] => [
  { label: "Transponder", value: device?.device_number },
  { label: "Provider", value: device ? TOLL_DEVICE_PROVIDER_LABELS[device.provider] : null },
  {
    label: "Status",
    value: device ? <TollDeviceStatusBadge status={device.status} /> : null,
    span: "full",
  },
  { label: "Truck", value: device?.current_truck?.truck_number, span: "full" },
  { label: "Driver", value: device?.current_driver?.name, span: "full" },
  {
    label: "Billable",
    // The per-tag default for who bears its tolls — the driver's contract is
    // still the primary signal, so this reads as the exception it is.
    value: device ? (
      <Badge variant="outline">{device.billable ? "Driver" : "Company"}</Badge>
    ) : null,
  },
  {
    label: "Active",
    value: device ? (
      <Badge variant="outline">{device.is_active ? "Active" : "Inactive"}</Badge>
    ) : null,
  },
];

/** One card's loading frame — the title over the grid's own height. */
function RailCardSkeleton({ title }: { title: string }) {
  return (
    <section className="flex flex-col gap-3 bg-surface px-4 py-3">
      <h3 className="text-lg/6 font-semibold text-label">{title}</h3>
      <Skeleton className="h-[236px] w-full rounded-2xl" />
    </section>
  );
}

export type TruckFuelTollRailProps = {
  truckUuid: string;
};

/**
 * The Fuel & Toll tab's 412px rail (Figma 1988:160555): the fuel card assigned
 * to this truck over the transponder mounted on it. Neither is referenced from
 * the truck record, so both are looked up from their own list by
 * `current_truck` — see `useTruckFuelCardQuery` / `useTruckTollDeviceQuery`.
 *
 * The card grid reuses `fuelCardItems`, the same rows the driver page's "Card
 * info" renders, so the two never drift apart.
 */
export function TruckFuelTollRail({ truckUuid }: TruckFuelTollRailProps) {
  const { data: card, isLoading: isCardLoading } = useTruckFuelCardQuery(truckUuid);
  const { data: device, isLoading: isDeviceLoading } = useTruckTollDeviceQuery(truckUuid);

  return (
    <div className="flex flex-col gap-1">
      {isCardLoading ? (
        <RailCardSkeleton title="Card info" />
      ) : (
        <InfoGridCard icon={IconCreditCard02} title="Card info" items={fuelCardItems(card)} />
      )}

      {isDeviceLoading ? (
        <RailCardSkeleton title="Toll devices" />
      ) : (
        <InfoGridCard
          icon={IconReceiptCheck}
          title="Toll devices"
          items={tollDeviceItems(device)}
        />
      )}
    </div>
  );
}
