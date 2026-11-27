import type { ReactNode } from "react";

import type { PublicTrailer, PublicTruck } from "@/shared/api/generated/models";
import { IconTruck01 } from "@/shared/ui/icons";
import { PublicCard } from "@/shared/ui/public-page";

import { plateLabel, vehicleLabel } from "../lib/officer-view";

/**
 * The truck the sticker is in: number, VIN (mono and large, to read against
 * the door plate), plate and make — then the trailer hooked up now, if any.
 */
export function BinderTruckCard({
  truck,
  trailer,
}: {
  truck: PublicTruck;
  trailer?: PublicTrailer | null;
}) {
  const vehicle = vehicleLabel(truck);
  const plate = plateLabel(truck.plate, truck.plate_state);
  const trailerPlate = trailer ? plateLabel(trailer.plate, trailer.plate_state) : null;

  return (
    <PublicCard className="flex flex-col gap-3 md:p-5">
      <div className="flex items-center gap-2">
        <IconTruck01 className="size-5 shrink-0 text-label-tertiary" aria-hidden="true" />
        <h2 className="text-base leading-5.5 font-semibold text-label md:text-lg">
          Truck {truck.number}
        </h2>
      </div>
      <dl className="flex flex-col gap-2.5">
        {truck.vin ? (
          <Fact term="VIN">
            <span className="font-mono text-lg leading-6 tracking-wider break-all text-label">
              {truck.vin}
            </span>
          </Fact>
        ) : null}
        {plate ? (
          <Fact term="Plate">
            <span className="font-mono">{plate}</span>
          </Fact>
        ) : null}
        {vehicle ? <Fact term="Vehicle">{vehicle}</Fact> : null}
      </dl>
      {trailer ? (
        <div className="flex flex-col gap-2.5 border-t border-line pt-3">
          <h3 className="text-sm leading-5 font-semibold text-label">Trailer hooked up now</h3>
          <dl className="flex flex-col gap-2.5">
            <Fact term="Trailer">
              <span className="font-mono">{trailer.number}</span>
            </Fact>
            {trailerPlate ? (
              <Fact term="Plate">
                <span className="font-mono">{trailerPlate}</span>
              </Fact>
            ) : null}
          </dl>
        </div>
      ) : null}
    </PublicCard>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[13px] leading-4.5 font-medium text-label-tertiary">{term}</dt>
      <dd className="text-sm leading-5 font-medium text-label">{children}</dd>
    </div>
  );
}
