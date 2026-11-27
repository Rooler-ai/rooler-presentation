import type { FuelPlanDecisionRead, FuelPlanRead } from "@/shared/api/generated/models";

import {
  formatCpg,
  formatGallons,
  formatMilesValue,
  formatMoneyExact,
  formatPositionAge,
  formatRouteMilepost,
} from "../load-details/formatters";
import { capitalize } from "@/shared/lib/format";

/** The plan's per-stop instruction (`fill` / `partial`) as the driver reads it. */
export const FUEL_ACTION_LABEL: Record<string, string> = {
  fill: "Fill",
  partial: "Partial",
};

export function fuelActionLabel(action: string): string {
  return FUEL_ACTION_LABEL[action] ?? capitalize(action);
}

/**
 * "Smiths Grove, KY · mile 0.9 · $4.459/gal · +10 mi detour" (or "80 mi before
 * pickup" for a stop on the drive to the route) — where the stop
 * is along the route and what it costs to reach. Shared by the plan's row and
 * its copied text so the two never word a stop differently.
 */
export function fuelStopLine(decision: FuelPlanDecisionRead): string {
  const { stop } = decision;
  const parts = [
    [stop.city, stop.state].filter(Boolean).join(", ") || "—",
    formatRouteMilepost(stop.route_miles),
    formatCpg(stop.cpg),
  ];
  if (decision.detour_round_trip_miles > 0) {
    parts.push(`+${formatMilesValue(decision.detour_round_trip_miles)} detour`);
  }
  return parts.join(" · ");
}

/**
 * The plan as plain text for the Fuel plan block's copy button — something a
 * dispatcher pastes into the driver's chat: where to stop, what to buy, and
 * the totals to check the receipt against.
 */
export function fuelPlanText(plan: FuelPlanRead, title: string): string {
  const decisions = plan.decisions ?? [];
  const lines = [
    title,
    `${plan.stops_count} stop${plan.stops_count === 1 ? "" : "s"} · ${formatGallons(
      plan.total_gallons,
    )} · ${formatMoneyExact(plan.total_cost)} · avg ${formatCpg(plan.avg_cpg)}`,
  ];
  decisions.forEach((decision, index) => {
    lines.push(
      "",
      `${index + 1}. ${decision.stop.station_name} — ${fuelActionLabel(decision.action)}`,
      `   ${fuelStopLine(decision)}`,
      `   Buy ${formatGallons(decision.gallons_to_buy)} · ${formatMoneyExact(decision.cost)}`,
    );
  });
  if (decisions.length === 0) {
    lines.push("", "No stop needed — the fuel in the tank covers the route.");
  }
  lines.push("", `Left on arrival: ${formatGallons(plan.fuel_at_destination)}`);
  return lines.join("\n");
}

/**
 * Where this plan actually started — which can differ from what was asked:
 * the backend falls back to the first stop when the truck has no recent
 * position (the warnings say why). Null for a response without `plan_from`.
 */
export function planStartLine(
  plan: Pick<FuelPlanRead, "plan_from" | "position_source" | "drive_to_route_miles">,
  eldPositionAt: string | null | undefined,
  nowMs: number,
): string | null {
  if (plan.plan_from === "first_stop") return "Planned from the first stop";
  if (plan.plan_from !== "current_location") return null;
  /* The age is known only for the ELD reading this page fetched; a phone fix
     is seconds old by nature, so the feed's name is enough there. */
  const feed =
    plan.position_source === "phone_gps"
      ? "phone GPS"
      : plan.position_source === "telematics"
        ? ["ELD", formatPositionAge(eldPositionAt ?? null, nowMs)].filter(Boolean).join(", ")
        : null;
  const drive =
    (plan.drive_to_route_miles ?? 0) > 0
      ? ` · ${formatMilesValue(plan.drive_to_route_miles)} drive to the route`
      : "";
  return `Planned from the truck's current location${feed ? ` (${feed})` : ""}${drive}`;
}
