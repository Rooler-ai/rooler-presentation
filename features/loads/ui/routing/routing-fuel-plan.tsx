"use client";

import { cn } from "@/shared/lib/cn";
import { copyToClipboardWithToast, ScopedLink } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconAlertTriangle, IconCopy06, IconInfoCircle } from "@/shared/ui/icons";
import type { FuelPlanRead } from "@/shared/api/generated/models";

import {
  formatCpg,
  formatGallons,
  formatMilesValue,
  formatMoneyExact,
} from "../load-details/formatters";
import { fuelActionLabel, fuelPlanText, fuelStopLine, planStartLine } from "./fuel-plan-text";

/**
 * What the backend's two planning modes mean, in the dispatcher's terms. Mode
 * B is chosen automatically — it needs a truck with a tank capacity AND a fuel
 * reading (entered here, or the ELD's) — so the chip is the only place the page
 * says whether these gallons were measured or assumed.
 */
const MODE_COPY: Record<string, { label: string; detail: string }> = {
  A: {
    label: "Assumed tank",
    detail:
      "No truck profile or no fuel reading on this trip, so the plan starts from a full default tank (120 gal). The stops are right for the route; the first one's timing is a guess.",
  },
  B: {
    label: "Tank-aware",
    detail:
      "Planned against the truck's own tank capacity and its current fuel level, so the first stop is placed where this truck actually needs it.",
  },
};

/** The white bordered chip of Figma's "Status" (241:14310). */
function Chip({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex h-6 shrink-0 items-center rounded-[10px] border border-line bg-surface px-2 text-xs leading-4.5 font-medium",
        className,
      )}
    >
      {children}
    </span>
  );
}

function PlanStat({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col justify-center gap-0.5 px-3 py-2.5",
        !last && "border-r border-line",
      )}
    >
      <span className="truncate text-sm leading-5 font-medium text-label-tertiary">{label}</span>
      <span className="truncate text-sm leading-5 font-semibold text-label tabular-nums">
        {value}
      </span>
    </div>
  );
}

/**
 * Fuel stops are per company and the catalog starts empty — until the company
 * imports its stations the planner has nothing to plan through, which is not
 * the same as "this route needs no stop".
 */
function NoFuelStopsNote({ fuelStopsHref }: { fuelStopsHref?: string }) {
  return (
    <p className="bg-surface p-3 text-sm text-label-tertiary">
      No fuel stops yet — your company&apos;s fuel stops list is empty, so there is nothing to plan
      through.{" "}
      {fuelStopsHref ? (
        <>
          Import them on{" "}
          <ScopedLink href={fuelStopsHref} className="font-medium text-primary hover:underline">
            Fuel Stops
          </ScopedLink>
          .
        </>
      ) : (
        "Import them on Fuel Stops."
      )}
    </p>
  );
}

export interface RoutingFuelPlanProps {
  /** The selected route option's own plan — null when this option got none. */
  plan: FuelPlanRead | null;
  /** True while a re-price (provider / fuel input / toggle change) is in flight. */
  loading: boolean;
  /** The preview request itself failed — no plan is not "no stations" then. */
  failed: boolean;
  /** First line of the copied text, e.g. "Fuel plan — TR-052582-01, Route 2". */
  copyTitle: string;
  /** When the truck's ELD position was read — the age on the "planned from" line. */
  eldPositionAt?: string | null;
  /** The company has no fuel stops imported (`GET /fuel/networks` is empty). */
  noFuelStops?: boolean;
  /** The company's Fuel Stops page, linked from the no-fuel-stops note. */
  fuelStopsHref?: string;
}

/**
 * The fuel-stop plan of the route option on screen (Figma 5301:93320).
 *
 * Every figure belongs to **this** alternative — the plan is computed per
 * option against that option's own geometry and mileage, which is the whole
 * point of asking for it: a shorter route through pricier stations can cost
 * more than a longer one through cheaper ones. The Route N tabs carry the
 * comparison; nothing here is aggregated across options.
 */
export function RoutingFuelPlan({
  plan,
  loading,
  failed,
  copyTitle,
  eldPositionAt,
  noFuelStops = false,
  fuelStopsHref,
}: RoutingFuelPlanProps) {
  if (!plan) {
    if (noFuelStops && !loading && !failed) {
      return (
        <div className="overflow-hidden rounded-2xl border border-line">
          <NoFuelStopsNote fuelStopsHref={fuelStopsHref} />
        </div>
      );
    }
    return (
      <div className="rounded-2xl border border-line bg-surface-card p-3 text-sm text-label-tertiary">
        {loading
          ? "Pricing fuel for this route…"
          : failed
            ? "Couldn't price fuel — the route preview failed. Try another provider or fuel input."
            : "No fuel plan for this route option — the corridor search found no usable stations."}
      </div>
    );
  }

  const mode = MODE_COPY[plan.mode] ?? {
    label: `Mode ${plan.mode}`,
    detail: "Unrecognised planning mode — read the totals, not the assumption behind them.",
  };
  const decisions = plan.decisions ?? [];
  const warnings = plan.warnings ?? [];
  const startLine = planStartLine(plan, eldPositionAt, Date.now());
  /* Nothing said how much fuel is in the tank — not the dispatcher, not the
     ELD — so every stop below assumes it starts full. */
  const assumedFull = plan.fuel_source === "assumed_full";

  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-line transition-opacity",
        loading && "opacity-60",
      )}
    >
      <div className="flex items-center justify-between bg-surface-card p-3">
        <div className="flex items-center gap-2">
          <h3 className="text-lg leading-6 font-semibold text-label">Fuel plan</h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-default">
                <Chip className="text-label-secondary">{mode.label}</Chip>
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">{mode.detail}</TooltipContent>
          </Tooltip>
        </div>
        <button
          type="button"
          aria-label="Copy fuel plan"
          onClick={() => void copyToClipboardWithToast(fuelPlanText(plan, copyTitle), "Fuel plan")}
          className="flex size-7.5 items-center justify-center rounded-full border border-line bg-surface text-label hover:bg-surface-secondary"
        >
          <IconCopy06 className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-6 border-y border-line">
        <PlanStat label="Fuel cost" value={formatMoneyExact(plan.total_cost)} />
        <PlanStat label="Gallons" value={formatGallons(plan.total_gallons)} />
        <PlanStat label="Avg price" value={formatCpg(plan.avg_cpg)} />
        <PlanStat label="Stops" value={String(plan.stops_count)} />
        <PlanStat label="Detour" value={formatMilesValue(plan.total_detour_miles)} />
        <PlanStat label="Left on arrival" value={formatGallons(plan.fuel_at_destination)} last />
      </div>

      {startLine || assumedFull ? (
        <div className="flex flex-col gap-1 border-b border-line px-3 py-2">
          {startLine ? (
            <p className="text-xs leading-4.5 text-label-secondary">{startLine}</p>
          ) : null}
          {assumedFull ? (
            <p className="flex items-start gap-1.5 text-xs leading-4.5 text-accent-orange">
              <IconInfoCircle className="mt-px size-3.5 shrink-0" />
              <span>
                The truck&apos;s fuel level is unknown, so this plan assumes a full tank. Enter the
                Current Level in the Fuel plan filter for stops placed where it actually needs fuel.
              </span>
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Not in Figma, kept on purpose: a warning is usually a stretch of the
          route with no priced station — and now also why the plan fell back to
          the first stop — so hiding it would hide a fuel gap. */}
      {warnings.length > 0 ? (
        <ul className="flex flex-col gap-1 border-b border-line px-3 py-2">
          {warnings.map((warning) => (
            <li key={warning} className="flex items-start gap-1.5 text-xs text-accent-orange">
              <IconAlertTriangle className="mt-px size-3.5 shrink-0" />
              <span>{warning}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {decisions.length > 0 ? (
        <ul className="divide-y divide-line">
          {decisions.map((decision, index) => (
            <li
              key={`${decision.stop.station_name}-${decision.stop.route_miles}-${index}`}
              className="flex items-center justify-between gap-3 bg-surface p-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-7.5 shrink-0 items-center justify-center rounded-full border border-line bg-surface-secondary text-sm leading-5 font-semibold text-label">
                  {index + 1}
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-[13px] leading-4.5 font-medium text-label">
                      {decision.stop.station_name}
                    </span>
                    {/* `fill` vs `partial` is the plan's instruction to the
                        driver — a partial is deliberate (buy just enough to
                        reach a cheaper station), so it must not read as a
                        rounding. */}
                    <Chip
                      className={
                        decision.action === "fill" ? "text-accent-green" : "text-accent-orange"
                      }
                    >
                      {fuelActionLabel(decision.action)}
                    </Chip>
                  </div>
                  <span className="truncate text-sm leading-5 font-medium text-label-tertiary">
                    {fuelStopLine(decision)}
                  </span>
                </div>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex shrink-0 cursor-default flex-col items-end font-medium whitespace-nowrap">
                    <span className="text-sm leading-4.5 text-label tabular-nums">
                      {formatMoneyExact(decision.cost)}
                    </span>
                    <span className="text-xs leading-4 text-label-tertiary tabular-nums">
                      {formatGallons(decision.gallons_to_buy)}
                    </span>
                  </div>
                </TooltipTrigger>
                {/* The algorithm's own sentence for this stop — why here, why
                    this much. Kept out of the row so it can't push the price. */}
                <TooltipContent className="max-w-72">
                  {decision.reason} Tank after: {formatGallons(decision.fuel_after)}.
                </TooltipContent>
              </Tooltip>
            </li>
          ))}
        </ul>
      ) : noFuelStops ? (
        <NoFuelStopsNote fuelStopsHref={fuelStopsHref} />
      ) : (
        <p className="bg-surface p-3 text-sm text-label-tertiary">
          No stop needed — this route is drivable on the fuel already in the tank.
        </p>
      )}
    </section>
  );
}
