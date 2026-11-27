"use client";

import { useQuery } from "@tanstack/react-query";

import {
  driversGetDriver,
  driversListDriverVehicleHistory,
} from "@/shared/api/generated/drivers/drivers";
import type { DriverRead } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { claimDetailKeys } from "../../api/query-keys";
import { formatShortDate } from "../../lib/dates";
import { unitsOnDay, unitsPhrase, type DriverUnits } from "./claim-units";

export interface DriverUnitsSuggestion extends DriverUnits {
  driverName: string;
  /** "on": the driver's assignment on the incident day; "now": their current units (nothing on record for the day). */
  when: "on" | "now";
}

const driverName = (driver: DriverRead | null): string =>
  [driver?.user?.first_name, driver?.user?.last_name].filter(Boolean).join(" ").trim() ||
  "The driver";

/**
 * The truck and trailer a driver had on the incident day, to offer when the
 * claim's driver changes: their assignment history
 * (`GET /drivers/{uuid}/vehicle-history`) on that day, else the units they
 * hold now (`GET /drivers/{uuid}`), said so. Null while loading, without a
 * driver, or when neither has a unit.
 */
export function useDriverUnits(
  claimUuid: string,
  driverUuid: string | null,
  day: string,
): DriverUnitsSuggestion | null {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: [...claimDetailKeys.detail(scopeKey, claimUuid), "driver_units", driverUuid, day],
    queryFn: async (): Promise<DriverUnitsSuggestion | null> => {
      const [history, driver] = await Promise.allSettled([
        day
          ? driversListDriverVehicleHistory(driverUuid!, { sort: "pickup_date:desc", limit: 50 })
          : Promise.resolve(null),
        driversGetDriver(driverUuid!),
      ]);
      const detail = driver.status === "fulfilled" ? driver.value : null;
      const name = driverName(detail);
      const onDay =
        history.status === "fulfilled" && history.value
          ? unitsOnDay(history.value.items ?? [], day)
          : null;
      if (onDay && (onDay.truck || onDay.trailer))
        return { ...onDay, driverName: name, when: "on" };
      const truck = detail?.current_truck;
      const trailer = detail?.current_trailer;
      if (!truck && !trailer) return null;
      return {
        truck: truck ? { uuid: truck.uuid, number: truck.truck_number } : null,
        trailer: trailer ? { uuid: trailer.uuid, number: trailer.trailer_number } : null,
        driverName: name,
        when: "now",
      };
    },
    enabled: Boolean(driverUuid),
    retry: false,
    staleTime: 60_000,
  });
  return driverUuid ? (query.data ?? null) : null;
}

/**
 * "Kevin Walsh drove truck 225 on Nov 9", or — with nothing on record for
 * that day — "Kevin Walsh drives truck 225 now (nothing on record for Nov 9)".
 */
export const driverUnitsSentence = (
  suggestion: DriverUnitsSuggestion,
  units: DriverUnits,
  day: string,
): string => {
  const phrase = unitsPhrase(units);
  const date = formatShortDate(day);
  if (suggestion.when === "on")
    return `${suggestion.driverName} drove ${phrase}${date ? ` on ${date}` : ""}`;
  return `${suggestion.driverName} drives ${phrase} now${date ? ` (nothing on record for ${date})` : ""}`;
};

/** The hint line under the driver: the sentence, then an action ("Use it"). */
export function DriverUnitsHint({
  text,
  actionLabel,
  onAction,
}: {
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <p className="text-[13px]/5 font-medium text-label-secondary">
      {text} ·{" "}
      <button
        type="button"
        onClick={onAction}
        className="cursor-pointer text-primary underline-offset-4 outline-none hover:underline focus-visible:underline"
      >
        {actionLabel}
      </button>
    </p>
  );
}
