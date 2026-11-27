"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWatch, type UseFormReturn } from "react-hook-form";

import { driversGetDriver } from "@/shared/api/generated/drivers/drivers";
import { isNotFoundError } from "@/shared/lib/errors";
import { isUuid } from "@/shared/lib/uuid";
import { useScopeKey } from "@/shared/tenancy";

import { crashKeys } from "../api/query-keys";

type UnitFields = { driver_uuid: string; truck_uuid: string; trailer_uuid: string };

/**
 * Report a crash: picking the driver fills the truck and trailer he holds now
 * (`current_truck` / `current_trailer` on his record, as the claim create form
 * does), only into a unit field that is still empty, once per picked driver.
 * The form's own `GET /drivers/{uuid}` read — a feature can't reuse
 * `features/drivers`' hook.
 */
export function useFillUnitsFromDriver<T extends UnitFields>(form: UseFormReturn<T>) {
  const { control, getValues, setValue } = form as unknown as UseFormReturn<UnitFields>;
  const scopeKey = useScopeKey();
  const driverUuid = useWatch({ control, name: "driver_uuid" }) || null;
  const { data: driver } = useQuery({
    queryKey: [...crashKeys.root(scopeKey), "report-driver", driverUuid ?? ""],
    queryFn: () => driversGetDriver(driverUuid!),
    enabled: isUuid(driverUuid),
    retry: (failureCount, error) => !isNotFoundError(error) && failureCount < 3,
  });
  const filledFor = useRef<string | null>(null);

  useEffect(() => {
    if (!driver || driver.uuid !== driverUuid || filledFor.current === driver.uuid) return;
    filledFor.current = driver.uuid;
    if (!getValues("truck_uuid") && driver.current_truck?.uuid) {
      setValue("truck_uuid", driver.current_truck.uuid, { shouldDirty: true });
    }
    if (!getValues("trailer_uuid") && driver.current_trailer?.uuid) {
      setValue("trailer_uuid", driver.current_trailer.uuid, { shouldDirty: true });
    }
  }, [driver, driverUuid, getValues, setValue]);
}
