"use client";

import { useDriverFuelCardQuery } from "@/features/drivers";
import { fuelCardItems } from "@/entities/fuel";
import { FilesSection } from "@/features/files";
import { FuelCardAssignmentHistory, FuelCardHolderTabs } from "@/features/fuel-cards";
import { InfoGridCard } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconCreditCard02 } from "@/shared/ui/icons";

export type DriverFuelCardInfoProps = {
  driverUuid: string;
};

/**
 * The Fuel tab's right rail (Figma 1512:110516): the fuel card currently held by
 * this driver as the same "Card info" grid the Main tab shows (`InfoGridCard` +
 * `fuelCardItems`), over the card page's holder history / notes / files tabs
 * (`FuelCardHolderTabs`). One source of truth for both the fields and the tabs.
 *
 * The driver record carries no card reference, so the card is found the other
 * way — `useDriverFuelCardQuery`, the same hook the Main tab uses (the fuel-cards
 * list filtered by `current_driver.uuid`).
 *
 * The history here reads from the driver's end — the cards this driver has
 * held — not the card page's "who else held this card". Which is why a driver
 * holding no card today still gets the list: their past cards are the answer to
 * the same question.
 */
export function DriverFuelCardInfo({ driverUuid }: DriverFuelCardInfoProps) {
  const { data: card, isLoading } = useDriverFuelCardQuery(driverUuid);

  if (isLoading) {
    return (
      <section className="flex flex-col gap-3 bg-surface px-4 py-3">
        <h3 className="text-lg/6 font-semibold text-label">Card info</h3>
        <Skeleton className="h-[236px] w-full rounded-2xl" />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <InfoGridCard icon={IconCreditCard02} title="Card info" items={fuelCardItems(card)} />

      {card ? (
        <FuelCardHolderTabs
          cardUuid={card.uuid}
          driverUuid={driverUuid}
          filesSlot={<FilesSection ownerType="fuel_cards" ownerUuid={card.uuid} variant="flat" />}
          className="bg-surface px-4 pt-3 pb-4"
        />
      ) : (
        // No card in hand — Notes and Files belong to a card, so only the
        // history is left, and it stands on its own heading.
        <section className="flex flex-col gap-3 bg-surface px-4 pt-3 pb-4">
          <h3 className="text-sm font-semibold text-label">Card history</h3>
          <FuelCardAssignmentHistory scope={{ by: "driver", uuid: driverUuid }} />
        </section>
      )}
    </div>
  );
}
