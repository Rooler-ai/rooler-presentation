"use client";

import { z } from "zod";

import { AutoRerouteModeEnum } from "@/shared/api/generated/models";
import type { RoutingConfigRead, RoutingConfigUpsert } from "@/shared/api/generated/models";

/** Auto-reroute modes, in display order (least → most autonomous). */
export const AUTO_REROUTE_MODE_VALUES = [
  AutoRerouteModeEnum.off,
  AutoRerouteModeEnum.suggest,
  AutoRerouteModeEnum.auto,
] as const;

export const AUTO_REROUTE_MODE_LABELS: Record<AutoRerouteModeEnum, string> = {
  off: "Off",
  suggest: "Suggest",
  auto: "Auto",
};

/** What each mode does with a confirmed live-GPS deviation — shown under the picker. */
export const AUTO_REROUTE_MODE_HINTS: Record<AutoRerouteModeEnum, string> = {
  off: "Only alert dispatch about the deviation.",
  suggest: "Compute a new route and wait for dispatcher approval.",
  auto: "Compute a new route and activate it immediately.",
};

export const routingConfigFormSchema = z.object({
  advanced_truck_routing: z.boolean(),
  auto_reroute_mode: z.enum(AUTO_REROUTE_MODE_VALUES),
});

export type RoutingConfigFormValues = z.infer<typeof routingConfigFormSchema>;

/** `null` (never configured, GET 404) renders the backend defaults. */
export const routingConfigToFormValues = (
  config: RoutingConfigRead | null,
): RoutingConfigFormValues => ({
  advanced_truck_routing: config?.advanced_truck_routing ?? false,
  auto_reroute_mode: config?.auto_reroute_mode ?? AutoRerouteModeEnum.off,
});

export const routingConfigFormValuesToUpsert = (
  values: RoutingConfigFormValues,
): RoutingConfigUpsert => ({
  advanced_truck_routing: values.advanced_truck_routing,
  auto_reroute_mode: values.auto_reroute_mode,
});
