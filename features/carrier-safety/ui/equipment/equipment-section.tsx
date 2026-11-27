"use client";

import type { CarrierSectionProps } from "../../model";
import { useCarrierEquipmentQuery } from "../../hooks";
import { FmcsaQueryState, SectionSkeleton, SourceCaption } from "../common";
import { EquipmentFleetOverview } from "./equipment-fleet-overview";
import { EquipmentUnitList } from "./equipment-unit-list";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type EquipmentSectionProps = CarrierSectionProps;

/**
 * Equipment (§9): the fleet reported on the MCS-150 vs observed on inspections,
 * the decoded make / body-class breakdowns, then one card per vehicle that
 * expands into its detail (`/equipment/{vin}`, fetched only when opened).
 * Only inspected vehicles appear, so every count is a lower bound.
 */
export function EquipmentSection({ dotNumber }: EquipmentSectionProps) {
  const query = useCarrierEquipmentQuery(dotNumber);

  return (
    <FmcsaQueryState
      query={query}
      loading={
        <div className="flex flex-col gap-3">
          <SectionSkeleton rows={2} className="[&>*]:h-24" />
          <SectionSkeleton rows={5} />
        </div>
      }
    >
      {(data) => (
        <div className="flex flex-col gap-4">
          <EquipmentFleetOverview
            data={data}
            onRefresh={() => void query.refetch()}
            refreshing={query.isFetching}
          />
          <EquipmentUnitList dotNumber={dotNumber} units={data.units} />
          <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
        </div>
      )}
    </FmcsaQueryState>
  );
}
