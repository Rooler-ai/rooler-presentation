"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { httpStatusOf } from "@/shared/lib";
import {
  tripsApproveRerouteEndpoint,
  tripsApproveTripFuelPlan,
  tripsGetTripFuelPlans,
  tripsRejectRerouteEndpoint,
  tripsRejectTripFuelPlan,
} from "@/shared/api/generated/trips/trips";
import type { TripFuelPlanRead } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { loadsKeys } from "../api/query-keys";
import { isRerouteBundledPlan } from "../model/fuel-plan";

/**
 * The trip's live fuel plan and any re-plans waiting for a dispatcher
 * (`GET /trips/{uuid}/fuel-plan`).
 *
 * `active: null` means the trip is not fuel-planned at all; an active plan with
 * `stops_count: 0` is a real answer — enough fuel for the rest of the trip.
 * `proposed` is newest first and only ever non-empty in `suggest` mode.
 *
 * Replaces `GET /trips/{uuid}/fuel-stops` on the load detail page: that list
 * carried no envelope, so the plan header had to be read off row 0 and a
 * zero-stop plan was indistinguishable from no plan.
 */
export function useTripFuelPlanQuery(tripUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.tripFuelPlan(scopeKey, tripUuid ?? ""),
    queryFn: () => tripsGetTripFuelPlans(tripUuid as string),
    enabled: Boolean(tripUuid),
  });
}

type FuelPlanDecision = "approve" | "reject";

interface FuelPlanDecisionVars {
  tripUuid: string;
  plan: TripFuelPlanRead;
  /** The live plan's route — tells a fuel-only re-plan from one bundled with a reroute. */
  activeRouteUuid: string | null;
  decision: FuelPlanDecision;
}

/**
 * Approve or reject a proposed fuel re-plan.
 *
 * A plan proposed together with a reroute cannot be decided on its own: its
 * stops sit on a road the truck has not been sent down, and the fuel endpoint
 * answers 409. Approving the reroute approves its plan too, so for those the
 * decision goes to `route/reroute-approve` / `reroute-reject` with the plan's
 * `trip_route_uuid` — one button for both, as the backend asks.
 *
 * On success everything under the loads root is refetched: a reroute moves
 * the planned line and the trail's deviation states along with the fuel.
 */
export function useFuelPlanDecisionMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "fuel-plan-decision"],
    mutationFn: ({ tripUuid, plan, activeRouteUuid, decision }: FuelPlanDecisionVars) => {
      if (isRerouteBundledPlan(plan, activeRouteUuid)) {
        const body = { trip_route_uuid: plan.trip_route_uuid };
        return decision === "approve"
          ? tripsApproveRerouteEndpoint(tripUuid, body)
          : tripsRejectRerouteEndpoint(tripUuid, body);
      }
      const body = { fuel_plan_uuid: plan.fuel_plan_uuid };
      return decision === "approve"
        ? tripsApproveTripFuelPlan(tripUuid, body)
        : tripsRejectTripFuelPlan(tripUuid, body);
    },
    onSuccess: async (_result, { decision }) => {
      await queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success(decision === "approve" ? "Fuel plan approved" : "Fuel plan rejected");
    },
    onError: (error, { tripUuid }) => {
      /* 409 = the proposal is no longer one (superseded, or another dispatcher
         decided it). The list on screen is stale — refetch it so the card
         reflects what actually happened. */
      if (httpStatusOf(error) === 409) {
        void queryClient.invalidateQueries({
          queryKey: loadsKeys.tripFuelPlan(scopeKey, tripUuid),
        });
        showApiErrorToast(error, "This re-plan was already decided or replaced.");
        return;
      }
      showApiErrorToast(error, "Could not save the fuel plan decision.");
    },
  });
}
