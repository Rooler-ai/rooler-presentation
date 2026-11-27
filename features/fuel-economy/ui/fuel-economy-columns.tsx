"use client";

import type { ReactNode } from "react";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { companyColumn } from "@/shared/ui";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";

import {
  LOW_DEF_PCT,
  LOW_FUEL_PCT,
  MPG_GAP_THRESHOLD_PCT,
  SHORT_RANGE_MILES,
  isLowDef,
  isLowFuel,
  formatMpg,
  loadLabel,
  loadRoute,
  truckDescription,
  type FuelEconomyRow,
} from "../model/fuel-economy";
import {
  GapCell,
  LastFillCell,
  LevelCell,
  LinkedValue,
  MpgCell,
  RangeCell,
  StatusCell,
  TwoLines,
  emptyCell,
  twoLineSkeleton,
} from "./fuel-economy-cells";

/** The columns the backend can order (`MpgSort`); the rest are not sortable. */
export const FUEL_ECONOMY_SORT_FIELDS = {
  truck: "truck_number",
  mpg: "mpg",
  gap: "mpg_gap",
  fuel: "fuel_level",
  range: "range",
  def: "def_level",
} as const;
export const FUEL_ECONOMY_SORTABLE: string[] = Object.values(FUEL_ECONOMY_SORT_FIELDS);

export type FuelEconomyColumnsOptions = {
  truckHref: (uuid: string) => string;
  driverHref: (uuid: string) => string;
  loadHref: (uuid: string) => string;
  /** The Company column shows only while several companies are selected. */
  showCompany: boolean;
};

const skeleton = { skeleton: twoLineSkeleton };

/** A header that says what its figure means when hovered. */
const hinted = (label: string, hint: string): (() => ReactNode) => {
  const Header = () => (
    <span title={hint} className="underline decoration-dotted underline-offset-4">
      {label}
    </span>
  );
  return Header;
};

/**
 * The board keeps one figure per truck and what the truck is doing now. Where
 * the figure comes from (ELD / fuel cards / set by hand), the fills behind it,
 * the trailer and the fuel cards are in the row's detail drawer, not in columns.
 */
export function getFuelEconomyColumns({
  truckHref,
  driverHref,
  loadHref,
  showCompany,
}: FuelEconomyColumnsOptions): ColumnDef<FuelEconomyRow>[] {
  return [
    {
      id: "truck",
      header: "Truck",
      size: 210,
      minSize: 160,
      meta: skeleton,
      cell: ({ row }) => (
        <TwoLines
          main={
            <LinkedValue href={truckHref(row.original.uuid)}>
              {row.original.truck_number}
            </LinkedValue>
          }
          sub={truckDescription(row.original)}
        />
      ),
    },
    {
      id: "status",
      header: "Status",
      size: 120,
      minSize: 110,
      cell: ({ row }) => <StatusCell status={row.original.status} />,
    },
    {
      id: "driver",
      header: "Driver",
      size: 210,
      minSize: 160,
      meta: skeleton,
      cell: ({ row }) => {
        const { driver, co_driver: coDriver } = row.original;
        if (!driver) return emptyCell;
        return (
          <TwoLines
            main={<LinkedValue href={driverHref(driver.uuid)}>{driver.full_name}</LinkedValue>}
            sub={coDriver ? `with ${coDriver.full_name}` : undefined}
          />
        );
      },
    },
    {
      id: "mpg",
      header: hinted(
        "MPG",
        "Miles per gallon over the period: the ELD's figure, else the fuel cards', else the one set by hand",
      ),
      size: 130,
      minSize: 110,
      meta: skeleton,
      cell: ({ row }) => (
        <MpgCell
          mpg={row.original.mpg}
          source={row.original.mpg_source}
          norm={row.original.norm_mpg}
        />
      ),
    },
    {
      id: "norm",
      header: hinted(
        "Company norm",
        "The MPG this truck's company expects (routing settings). The MPG turns red when it falls well short of it",
      ),
      size: 180,
      minSize: 160,
      cell: ({ row }) => {
        const norm = formatMpg(row.original.norm_mpg);
        return norm ? (
          <span className="text-sm/5 font-medium text-label tabular-nums">{norm}</span>
        ) : (
          <span className="text-sm/5 text-label-tertiary">Not set</span>
        );
      },
    },
    {
      id: "gap",
      header: hinted(
        "Cards vs ELD",
        `How far the MPG worked out from fuel-card fills sits under the ELD's, and the fuel that stands for. Red from ${MPG_GAP_THRESHOLD_PCT}%: fuel was bought that this truck did not burn`,
      ),
      size: 210,
      minSize: 170,
      meta: skeleton,
      cell: ({ row }) => (
        <GapCell
          gapPct={row.original.mpg_gap_pct}
          unaccountedGallons={row.original.unaccounted_gallons}
        />
      ),
    },
    {
      id: "fuel",
      header: hinted(
        "Fuel",
        `The tank level from the truck's last reading, and the gallons when the tank size is set. Red at ${LOW_FUEL_PCT}% or under`,
      ),
      size: 130,
      minSize: 110,
      meta: skeleton,
      cell: ({ row }) => (
        <LevelCell
          pct={row.original.fuel_percentage}
          low={isLowFuel(row.original.fuel_percentage)}
          gallons={row.original.fuel_gallons}
          measuredAt={row.original.levels_measured_at}
        />
      ),
    },
    {
      id: "range",
      header: hinted(
        "Range",
        `About how far the truck gets on what is in the tank: gallons × MPG. Red at ${SHORT_RANGE_MILES} miles or under. Needs the tank size on the truck`,
      ),
      size: 170,
      minSize: 140,
      meta: skeleton,
      cell: ({ row }) => (
        <RangeCell
          miles={row.original.range_miles}
          basis={row.original.range_basis}
          hasLevel={typeof row.original.fuel_percentage === "number"}
        />
      ),
    },
    {
      id: "def",
      header: hinted(
        "DEF",
        `Diesel exhaust fluid level. An empty DEF tank puts the engine into reduced power. Red at ${LOW_DEF_PCT}% or under. Samsara only`,
      ),
      size: 110,
      minSize: 100,
      cell: ({ row }) => (
        <LevelCell pct={row.original.def_percentage} low={isLowDef(row.original.def_percentage)} />
      ),
    },
    {
      id: "lastFill",
      header: "Last fill",
      size: 230,
      minSize: 180,
      meta: skeleton,
      cell: ({ row }) => <LastFillCell fill={row.original.last_fill} />,
    },
    {
      id: "load",
      header: "Current load",
      size: 250,
      minSize: 180,
      meta: skeleton,
      cell: ({ row }) => {
        const load = row.original.current_load;
        if (!load) return emptyCell;
        return (
          <TwoLines
            main={<LinkedValue href={loadHref(load.uuid)}>{loadLabel(load) ?? "Load"}</LinkedValue>}
            sub={loadRoute(load)}
          />
        );
      },
    },
    {
      id: "location",
      header: "Location",
      size: 280,
      minSize: 180,
      meta: { ...skeleton, grow: true },
      cell: ({ row }) => {
        const location = row.original.location;
        if (!location?.address && !location?.last_update) return emptyCell;
        return (
          <TwoLines
            main={location.address ?? "Position without an address"}
            sub={location.last_update ? formatRelativeDayTime(location.last_update) : undefined}
          />
        );
      },
    },
    ...(showCompany
      ? [companyColumn<FuelEconomyRow>((row) => row.company, { enableSorting: false })]
      : []),
  ];
}
