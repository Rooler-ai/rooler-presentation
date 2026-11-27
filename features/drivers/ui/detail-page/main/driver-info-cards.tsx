"use client";

import { fuelCardItems } from "@/entities/fuel";
import { ManagerCell } from "@/entities/team";
import type { DriverRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { EntityLink, InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { IconClipboard, IconCreditCard02, IconFile06 } from "@/shared/ui/icons";

import {
  useDriverActiveContractQuery,
  useDriverFuelCardQuery,
} from "../../../hooks/use-driver-related-records";
import { formatCoDriverName } from "../../../lib/co-driver";
import { contractCardItems } from "../../../lib/contract-card-items";
import { isPoolAsset } from "@/shared/lib";
import { withLoadingValues } from "./info-card-loading";

/**
 * Dispatcher has no detail page yet — it stays plain text, or the managing
 * team's avatar group when a team runs the driver. Every other value links out
 * via the `useEntityDetailUrlOpeners` href builders: hand-built paths would
 * omit `?from=` and send the target's back arrow to its list page instead of
 * back here.
 */
const assignmentItems = (
  driver: DriverRead,
  hrefs: Pick<
    ReturnType<typeof useEntityDetailUrlOpeners>,
    "truckPageHref" | "trailerPageHref" | "driverPageHref" | "loadPageHref"
  >,
): InfoGridItem[] => [
  {
    label: "Truck",
    value: driver.current_truck ? (
      <EntityLink href={hrefs.truckPageHref(driver.current_truck.uuid)}>
        {driver.current_truck.truck_number}
      </EntityLink>
    ) : null,
  },
  {
    label: "Trailer",
    value: driver.current_trailer ? (
      <EntityLink href={hrefs.trailerPageHref(driver.current_trailer.uuid)}>
        {driver.current_trailer.trailer_number}
      </EntityLink>
    ) : null,
  },
  {
    label: "Co-Driver",
    value: driver.co_driver ? (
      <EntityLink href={hrefs.driverPageHref(driver.co_driver.co_driver_uuid)}>
        {formatCoDriverName(driver)}
      </EntityLink>
    ) : (
      formatCoDriverName(driver) || null
    ),
  },
  // This driver's own team-pay split, not the co-driver's — the API has no
  // split for the co-driver's side to show instead. Paired with Co-Driver in
  // the same row (no `span`), so it never lands as an odd solo full-width row.
  {
    label: "Payment Split",
    value:
      driver.co_driver && driver.payment_allocation != null
        ? `${driver.payment_allocation}%`
        : null,
  },
  {
    label: "Current Load",
    value: driver.current_load ? (
      <EntityLink href={hrefs.loadPageHref(driver.current_load.uuid)}>
        {driver.current_load.load_number}
      </EntityLink>
    ) : null,
    span: "full",
  },
  {
    label: "Dispatcher",
    value:
      driver.current_dispatcher || driver.managing_team ? (
        <ManagerCell
          dispatcherName={driver.current_dispatcher?.name}
          dispatcherUuid={driver.current_dispatcher?.uuid}
          team={driver.managing_team}
          size="sm"
        />
      ) : null,
    span: "full",
  },
];

/**
 * Bottom card row of the Main tab (Figma 1389:104338): equipment, governing
 * contract and the assigned fuel card, each an `InfoGridCard`.
 */
export function DriverInfoCards({ driver }: { driver: DriverRead }) {
  const { truckPageHref, trailerPageHref, driverPageHref, loadPageHref } =
    useEntityDetailUrlOpeners();
  const { data: contract, isLoading: contractLoading } = useDriverActiveContractQuery(driver.uuid);
  const { data: fuelCard, isLoading: fuelCardLoading } = useDriverFuelCardQuery(driver.uuid);
  // A pool driver (ADR 0007) has no employer, so no equipment, dispatcher or
  // employment terms to show — the card says so rather than listing dashes.
  const isPool = isPoolAsset(driver);

  return (
    <div className="grid grid-cols-1 gap-1 md:grid-cols-3">
      {isPool ? (
        <InfoGridCard icon={IconClipboard} title="Current assignments" items={[]}>
          <p className="text-sm/5 font-medium text-label-tertiary">
            In the unassigned pool — assign this driver to a company to set equipment and employment
            terms.
          </p>
        </InfoGridCard>
      ) : (
        <InfoGridCard
          icon={IconClipboard}
          title="Current assignments"
          items={assignmentItems(driver, {
            truckPageHref,
            trailerPageHref,
            driverPageHref,
            loadPageHref,
          })}
        />
      )}
      <InfoGridCard
        icon={IconFile06}
        title="Contract"
        items={withLoadingValues(contractCardItems(driver, contract), contractLoading)}
      />
      <InfoGridCard
        icon={IconCreditCard02}
        title="Card info"
        items={withLoadingValues(fuelCardItems(fuelCard), fuelCardLoading)}
      />
    </div>
  );
}

/**
 * No driver yet: the cards' own builders run on an empty record, so the
 * skeleton has exactly the loaded cards' labels and full-width rows (no
 * hand-kept copy to drift). Every value is then a bar.
 */
const NO_DRIVER = {} as DriverRead;
const NO_HREF = () => "#";
const NO_HREFS = {
  truckPageHref: NO_HREF,
  trailerPageHref: NO_HREF,
  driverPageHref: NO_HREF,
  loadPageHref: NO_HREF,
};

/** The three cards while the driver loads: their titles and labels, a bar for every value. */
export function DriverInfoCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-1 md:grid-cols-3">
      <InfoGridCard
        icon={IconClipboard}
        title="Current assignments"
        items={withLoadingValues(assignmentItems(NO_DRIVER, NO_HREFS), true)}
      />
      <InfoGridCard
        icon={IconFile06}
        title="Contract"
        items={withLoadingValues(contractCardItems(NO_DRIVER, null), true)}
      />
      <InfoGridCard
        icon={IconCreditCard02}
        title="Card info"
        items={withLoadingValues(fuelCardItems(null), true)}
      />
    </div>
  );
}
