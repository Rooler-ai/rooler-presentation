"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconInfoCircle } from "@/shared/ui/icons";
import type { FuelPlanRead } from "@/shared/api/generated/models";

import type { RouteOptionRead } from "../../api/trip-route";
import { formatRpm } from "../../model/formatters";
import { formatMoneyExact } from "../load-details/formatters";

/**
 * One cell of the 2×3 grid. `info` is not decoration on the money cells:
 * tolls and margin are each true only under conditions the number itself
 * cannot state (which provider priced them, what was left out), and a figure
 * read without those is read wrong.
 */
function CalcCell({
  label,
  value,
  valueClassName,
  info,
  className,
}: {
  label: string;
  value: string;
  valueClassName?: string;
  info?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col justify-center gap-0.5 px-3 py-2", className)}>
      <span className="flex items-center gap-1 text-sm leading-5 font-medium text-label-tertiary">
        <span className="truncate">{label}</span>
        {info ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="shrink-0 cursor-default text-label-tertiary">
                <IconInfoCircle className="size-3.5" />
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">{info}</TooltipContent>
          </Tooltip>
        ) : null}
      </span>
      <span className={cn("truncate text-sm leading-5 font-semibold text-label", valueClassName)}>
        {value}
      </span>
    </div>
  );
}

/** A cost reads in parentheses and red, the way the rest of the money UI shows one. */
const cost = (value: number | null | undefined) =>
  value == null ? "—" : `(${formatMoneyExact(value)})`;

export interface RoutingCalculatorProps {
  /** `load.rate` — the same for every route option. */
  totalRevenue: number | null | undefined;
  route: RouteOptionRead | null;
  fuelPlan: FuelPlanRead | null;
  includeFuelPlan: boolean;
  avoidTolls: boolean;
  provider: string;
  /**
   * The figures are the previous answer, kept on screen while a re-price runs
   * (a margin priced with fuel, right after Fuel plan went off) — dimmed so
   * they do not read as the current one.
   */
  stale: boolean;
}

/**
 * The Calculator card (Figma 5298:93030). Every figure is the backend's, per
 * route option — revenue is the load's rate, the rest move with the Route N tab.
 * The card grows to the map card's height; its rows share it.
 */
export function RoutingCalculator({
  totalRevenue,
  route,
  fuelPlan,
  includeFuelPlan,
  avoidTolls,
  provider,
  stale,
}: RoutingCalculatorProps) {
  /* Tolls come back on the same provider call that fetched the miles — but
     priced very differently per provider, and the number cannot say which.
     HERE prices them for a truck; Google gets no truck profile at all, so on
     axle-priced turnpikes its figure is a floor, not the real cost. */
  const tollInfo =
    (avoidTolls
      ? "These options were asked for toll-free roads, so anything priced here is what the provider could not avoid. "
      : "") +
    (provider === "google"
      ? "Google prices tolls for a CAR — no truck profile is sent to it — so on axle-count-priced turnpikes this understates what the truck will pay. Read it as a floor; switch to HERE where the number has to be right."
      : provider === "here"
        ? "Truck-priced by HERE, using the same vehicle profile as the route itself. Blank means the provider returned no toll data for this route — not that the route is toll-free."
        : "Straight from the routing provider. Blank means it returned no toll data for this route — not that the route is toll-free.");

  const margin = route?.margin;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex h-17.5 shrink-0 items-center bg-surface-card p-3">
        <span className="text-lg leading-6 font-semibold text-label">Calculator</span>
      </div>
      <div
        className={cn(
          "grid flex-1 grid-cols-2 grid-rows-3 border-t border-line transition-opacity",
          stale && "opacity-60",
        )}
      >
        <CalcCell
          className="border-r border-b border-line"
          label="Total mile revenue"
          value={formatMoneyExact(totalRevenue)}
          valueClassName="text-accent-blue"
        />
        <CalcCell
          className="border-b border-line"
          label="Driver gross"
          value={route ? cost(route.driver_gross) : "—"}
          valueClassName={route?.driver_gross != null ? "text-accent-red" : undefined}
        />
        <CalcCell
          className="border-r border-b border-line"
          label="Tolls"
          value={cost(route?.toll_cost)}
          valueClassName={route?.toll_cost != null ? "text-accent-red" : undefined}
          info={tollInfo}
        />
        <CalcCell
          className="border-b border-line"
          label="Fuel"
          value={fuelPlan ? cost(fuelPlan.total_cost) : "—"}
          valueClassName={fuelPlan ? "text-accent-red" : undefined}
          info={
            includeFuelPlan
              ? "This route option's own fuel plan — the stations below, priced against this option's mileage."
              : "Turn on Fuel plan to price fuel. Until then it counts as $0 in the margin."
          }
        />
        <CalcCell
          className="border-r border-line"
          label="RPM"
          value={route ? formatRpm(route.rpm) : "—"}
        />
        <CalcCell
          label="Margin"
          value={formatMoneyExact(margin)}
          valueClassName={
            margin == null ? undefined : margin < 0 ? "text-accent-red" : "text-accent-green"
          }
          info={
            route && margin == null
              ? "No driver or active contract on this trip, so there is no labour cost to price against — a margin without one would not mean anything."
              : `Rate − driver gross − fuel − tolls, counting only what this preview computed${
                  includeFuelPlan ? "" : " (fuel is off, so it counts as $0)"
                }${route?.toll_cost == null ? " (the provider returned no toll figure)" : ""}. Treat it as a floor, not a full P&L.`
          }
        />
      </div>
    </div>
  );
}
