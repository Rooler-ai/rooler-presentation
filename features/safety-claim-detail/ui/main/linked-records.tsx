"use client";

import { useMemo } from "react";

import {
  SafetyLinkTiles,
  SafetyMainPanel,
  SafetyPanelEmpty,
  safetyPanelButtonClass,
  type SafetyLinkTile,
} from "@/entities/safety";
import type { ClaimDetailRead } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";

import { linkedTiles } from "../../lib/claim-main";
import { missingClaimUnits } from "../sidebar/claim-units";

const UNIT_TILE = /^(truck|trailer|load)-/;

/**
 * The claim's drivers as tiles to their driver pages (`linked_records` has no
 * driver), placed before the truck. A driver injury already lists the first
 * driver's file, so only the second driver is added there.
 */
const withDriverTiles = (claim: ClaimDetailRead, tiles: SafetyLinkTile[]): SafetyLinkTile[] => {
  const drivers: SafetyLinkTile[] = [];
  if (claim.first_driver && claim.claim_type !== "driver_injury")
    drivers.push({
      key: `driver-${claim.first_driver.uuid}`,
      title: claim.first_driver.full_name,
      sub: "Driver",
      href: `/hr/drivers/${claim.first_driver.uuid}`,
      warn: false,
    });
  if (claim.second_driver)
    drivers.push({
      key: `second-driver-${claim.second_driver.uuid}`,
      title: claim.second_driver.full_name,
      sub: "Second driver",
      href: `/hr/drivers/${claim.second_driver.uuid}`,
      warn: false,
    });
  if (drivers.length === 0) return tiles;
  const at = tiles.findIndex((tile) => UNIT_TILE.test(tile.key));
  const index = at < 0 ? tiles.length : at;
  return [...tiles.slice(0, index), ...drivers, ...tiles.slice(index)];
};

/** "driver", "driver or truck", "driver, trailer or load". */
const orPhrase = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;

/**
 * Linked records (Figma 5949:97722; BAC-563 #13), from the claim's
 * `linked_records`: the incident file, each of its records (missing or
 * requested in amber), its other matters with their stage, the drivers, the
 * truck, trailer and load — each linking to its page; a driver injury adds
 * the driver's file and Compliance. Sized to its tiles. Whatever of driver,
 * truck, trailer and load isn't linked is named under the tiles — "No
 * trailer or load linked" — with "Link …", which opens the Details edit at
 * Drivers & equipment, when the page passes it.
 */
export function LinkedRecords({
  claim,
  onLinkUnits,
}: {
  claim: ClaimDetailRead;
  /** Opens where the drivers and units are picked (the rail's Details, at Drivers & equipment). */
  onLinkUnits?: () => void;
}) {
  const tiles = useMemo(() => withDriverTiles(claim, linkedTiles(claim)), [claim]);
  const missing = missingClaimUnits(claim);

  return (
    <SafetyMainPanel name="claim-main-links" title="Linked records">
      <div className="flex flex-col gap-3">
        {tiles.length > 0 || missing.length === 0 ? (
          <SafetyLinkTiles tiles={tiles} emptyText="Nothing linked yet." />
        ) : null}
        {missing.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SafetyPanelEmpty>No {orPhrase(missing)} linked</SafetyPanelEmpty>
            {onLinkUnits ? (
              <Button variant="outline" className={safetyPanelButtonClass} onClick={onLinkUnits}>
                {missing.length > 1 ? "Link them" : `Link the ${missing[0]}`}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </SafetyMainPanel>
  );
}
