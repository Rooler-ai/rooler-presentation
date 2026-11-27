import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import type { SmsOutlook } from "@/shared/api/generated/models";
import { safetySmsOutlookSmsOutlook } from "@/shared/api/generated/safety-sms-outlook/safety-sms-outlook";
import { useDebouncedValue } from "@/shared/hooks";
import { httpStatusOf } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import { useScopeKey } from "@/shared/tenancy";

import {
  buildOutlookParams,
  CLEAN_INSPECTIONS_MAX,
  CLEAN_INSPECTIONS_MIN,
  clamp,
  NO_OVERRIDES,
  POWER_UNITS_MAX,
  POWER_UNITS_MIN,
  type OutlookOverrides,
} from "../lib/outlook-params";

/**
 * `GET /safety/sms/outlook` with the user's assumptions (handoff 09). The page
 * computes nothing: every change refetches. Stepper clicks show at once and
 * reach the server debounced (300 ms); the previous answer stays on screen
 * while the next one loads. A 422 on `assume_won` (a dispute closed since the
 * page loaded) drops the picked disputes and refetches the defaults.
 */
export function useSmsOutlook() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const canRead = useCan(PERMISSIONS.INSPECTION_READ);
  const canReadDisputes = useCan(PERMISSIONS.DATAQS_READ);

  const [overrides, setOverrides] = useState<OutlookOverrides>(NO_OVERRIDES);
  const debounced = useDebouncedValue(overrides, 300);
  const params = buildOutlookParams(debounced, undefined, canReadDisputes);

  const query = useQuery({
    queryKey: safetyKeys.sub(scopeKey, "sms_outlook", params),
    queryFn: () => safetySmsOutlookSmsOutlook(params),
    enabled: Boolean(scopeKey) && canRead,
    placeholderData: keepPreviousData,
  });

  // Impossible assumptions (a dispute no longer winnable) answer 422: say so
  // and drop them, leaving the rest of the overrides in place.
  const failedError = query.isError ? query.error : null;
  useEffect(() => {
    if (!failedError) return;
    if (httpStatusOf(failedError) !== 422 || !params.assume_won) return;
    showApiErrorToast(failedError, "Couldn't assume those disputes won");
    setOverrides((prev) => ({ ...prev, assumeWon: [] }));
    // Stale only: refetching now would re-run this failing key.
    void queryClient.invalidateQueries({
      queryKey: safetyKeys.smsOutlook(scopeKey),
      refetchType: "none",
    });
    // The params that produced this error are the ones to react to once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failedError]);

  // The last answer that loaded: a failed refetch keeps the page (and its
  // steppers) on screen instead of unmounting it.
  const lastGoodRef = useRef<SmsOutlook | undefined>(undefined);
  if (query.data) lastGoodRef.current = query.data;
  const data = query.data ?? lastGoodRef.current;
  const defaults = data?.defaults;
  const cleanDefault = defaults?.clean_inspections_per_month ?? 0;
  const powerDefault = defaults?.power_units ?? POWER_UNITS_MIN;
  const clean = overrides.cleanInspectionsPerMonth ?? cleanDefault;
  const powerUnits = overrides.powerUnits ?? powerDefault;

  // A value stepped back to the default is "unchanged" again: not sent.
  const setClean = (value: number) => {
    const next = clamp(value, CLEAN_INSPECTIONS_MIN, CLEAN_INSPECTIONS_MAX);
    setOverrides((prev) => ({
      ...prev,
      cleanInspectionsPerMonth: next === cleanDefault ? undefined : next,
    }));
  };
  const setPowerUnits = (value: number) => {
    const next = clamp(value, POWER_UNITS_MIN, POWER_UNITS_MAX);
    setOverrides((prev) => ({ ...prev, powerUnits: next === powerDefault ? undefined : next }));
  };
  const toggleDispute = (uuid: string, won: boolean) =>
    setOverrides((prev) => ({
      ...prev,
      assumeWon: won
        ? [...prev.assumeWon.filter((id) => id !== uuid), uuid]
        : prev.assumeWon.filter((id) => id !== uuid),
    }));
  const reset = () => setOverrides(NO_OVERRIDES);

  return {
    query,
    /** The response to draw: the current one, else the last that loaded. */
    data,
    /** The current parameters failed while an older answer is still shown. */
    failedRefetch: query.isError && !query.data && lastGoodRef.current !== undefined,
    canReadDisputes,
    clean,
    powerUnits,
    assumeWon: overrides.assumeWon,
    setClean,
    setPowerUnits,
    toggleDispute,
    reset,
    /** Debounce or fetch in flight: the numbers on screen are about to change. */
    isUpdating: overrides !== debounced || query.isPlaceholderData || query.isFetching,
  };
}
