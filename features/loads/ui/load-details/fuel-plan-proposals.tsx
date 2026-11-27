"use client";

import { Fragment } from "react";

import { cn } from "@/shared/lib/cn";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconEye, IconEyeOff, IconFuel } from "@/shared/ui/icons";

import { useFuelPlanDecisionMutation } from "../../hooks";
import {
  fuelPlanReasonLabel,
  isMidTripPlan,
  isRerouteBundledPlan,
  type TripFuelPlanRead,
} from "../../model/fuel-plan";
import { formatGallons, formatMilesValue, formatMoneyExact } from "./formatters";
import { MAP_PLATE } from "./map-plate";

interface FuelPlanProposalsProps {
  tripUuid: string;
  /** `proposed[]` of `GET /trips/{uuid}/fuel-plan`, newest first. */
  proposals: TripFuelPlanRead[];
  /** The live plan's route version — tells a fuel-only re-plan from a reroute's. */
  activeRouteUuid: string | null;
  /** The proposal whose stops are drawn on the map, or null. */
  previewedUuid: string | null;
  onPreviewChange: (fuelPlanUuid: string | null) => void;
}

/**
 * Fuel re-plans waiting for a dispatcher (`suggest` mode), floated over the
 * trip map under the fuel pill — one plate per proposal, in the same white
 * plate as every other map control.
 *
 * Each plate reads like the fuel-stop card: a title, why the plan was made,
 * then the figures split by hairlines. Preview draws the proposal's stops on
 * the map beside the live ones, so the decision is made looking at where the
 * driver would fuel instead, not at a sentence. Approve / Reject sit behind
 * `trip:update`.
 *
 * A proposal that came with a reroute is decided through the reroute: one
 * Approve puts both the new route and its fuel stops live (the mutation picks
 * the endpoint), so its title says the route changes too.
 */
export function FuelPlanProposals({
  tripUuid,
  proposals,
  activeRouteUuid,
  previewedUuid,
  onPreviewChange,
}: FuelPlanProposalsProps) {
  const decide = useFuelPlanDecisionMutation();
  if (proposals.length === 0) return null;

  return (
    <>
      {proposals.map((plan) => {
        const bundled = isRerouteBundledPlan(plan, activeRouteUuid);
        const previewing = previewedUuid === plan.fuel_plan_uuid;
        const pendingDecision =
          decide.isPending && decide.variables?.plan.fuel_plan_uuid === plan.fuel_plan_uuid
            ? decide.variables.decision
            : null;
        const reason = fuelPlanReasonLabel(plan.reason);
        /* Cells drop out rather than render a dash, as on the fuel-stop card. */
        const cells = [
          plan.stops_count === 0
            ? "No stop needed"
            : `${plan.stops_count} ${plan.stops_count === 1 ? "stop" : "stops"}`,
          plan.stops_count > 0 ? formatGallons(plan.total_gallons) : null,
          plan.stops_count > 0 ? formatMoneyExact(plan.total_cost) : null,
          isMidTripPlan(plan)
            ? `from mile ${formatMilesValue(plan.start_route_miles).replace(" mi", "")}`
            : null,
        ].filter((cell): cell is string => cell != null);
        const decideAs = (decision: "approve" | "reject") =>
          decide.mutate(
            { tripUuid, plan, activeRouteUuid, decision },
            // The plan is gone from `proposed[]` either way — drop its pins.
            { onSuccess: () => previewing && onPreviewChange(null) },
          );

        return (
          <div
            key={plan.fuel_plan_uuid}
            className={cn(
              "pointer-events-auto flex w-[264px] flex-col gap-1.5 p-2",
              MAP_PLATE,
              previewing && "ring-2 ring-accent-orange/60",
            )}
          >
            <div className="flex items-start gap-1.5">
              <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full border border-dashed border-accent-orange text-accent-orange">
                <IconFuel className="size-2.5" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-xs leading-4 font-bold text-label">
                  {bundled ? "New route & fuel stops proposed" : "Fuel re-plan proposed"}
                </span>
                {reason ? (
                  <span className="text-xs leading-4 font-medium text-label-secondary">
                    {reason}
                  </span>
                ) : null}
              </div>
            </div>

            <span aria-hidden className="h-px w-full bg-line" />
            <span className="flex flex-wrap items-center gap-1.5 text-xs leading-4 font-medium text-label tabular-nums">
              {cells.map((cell, index) => (
                <Fragment key={cell}>
                  {index > 0 ? <span aria-hidden className="h-3 w-px shrink-0 bg-line" /> : null}
                  {cell}
                </Fragment>
              ))}
            </span>
            {bundled ? (
              <span className="text-xs leading-4 text-label-tertiary">
                Approving also sends the driver the new route.
              </span>
            ) : null}

            <div className="flex items-center gap-1.5 pt-0.5">
              {plan.stops_count > 0 ? (
                <button
                  type="button"
                  aria-pressed={previewing}
                  onClick={() => onPreviewChange(previewing ? null : plan.fuel_plan_uuid)}
                  className="mr-auto flex h-7 items-center gap-1 rounded-lg px-1.5 text-xs font-medium text-label-secondary hover:bg-surface-secondary"
                >
                  {previewing ? (
                    <IconEyeOff className="size-3.5" aria-hidden />
                  ) : (
                    <IconEye className="size-3.5" aria-hidden />
                  )}
                  {previewing ? "Hide" : "Preview"}
                </button>
              ) : (
                <span className="mr-auto" />
              )}
              <Can permission={PERMISSIONS.TRIP_UPDATE}>
                <button
                  type="button"
                  disabled={decide.isPending}
                  onClick={() => decideAs("reject")}
                  className="flex h-7 items-center justify-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-label hover:bg-surface-secondary disabled:opacity-50"
                >
                  {pendingDecision === "reject" ? <Spinner className="size-3.5" /> : null}
                  Reject
                </button>
                <button
                  type="button"
                  disabled={decide.isPending}
                  onClick={() => decideAs("approve")}
                  className="flex h-7 items-center justify-center gap-1 rounded-lg bg-primary px-2.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                >
                  {pendingDecision === "approve" ? <Spinner className="size-3.5" /> : null}
                  Approve
                </button>
              </Can>
            </div>
          </div>
        );
      })}
    </>
  );
}
