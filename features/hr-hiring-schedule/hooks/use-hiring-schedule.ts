"use client";

import { useCallback, useEffect, useMemo } from "react";
import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { hrHiringEventsListCompanyEvents } from "@/shared/api/generated/hr-hiring-events/hr-hiring-events";
import type {
  CompanyEventRead,
  HrHiringEventsListCompanyEventsParams,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { realtimeEventBus } from "@/shared/realtime/event-bus";

import { hrHiringScheduleKeys } from "../api/query-keys";
import { isScheduleEventState, isScheduleStepFilter, resolveScheduleRange } from "../lib/schedule";
import { SCHEDULE_PARAMS, type ScheduleRange, type ScheduleStepFilter } from "../model/schedule";
import { useScopeKey } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";

const PAGE_SIZE = 100;

export interface HiringScheduleFilters {
  range: ScheduleRange;
  step: ScheduleStepFilter;
  /** `null` = every state. */
  state: string | null;
}

/** The page's filters, kept in the URL (`?from&to&step&state`) so a link reopens the same view. */
export function useHiringScheduleFilters() {
  const searchParams = useSearchParams();
  const router = useScopedRouter();
  const pathname = usePathname();
  const search = searchParams.toString();

  const fromParam = searchParams.get(SCHEDULE_PARAMS.from);
  const toParam = searchParams.get(SCHEDULE_PARAMS.to);
  const stepParam = searchParams.get(SCHEDULE_PARAMS.step);
  const stateParam = searchParams.get(SCHEDULE_PARAMS.state);

  const filters = useMemo<HiringScheduleFilters>(
    () => ({
      range: resolveScheduleRange(fromParam, toParam),
      step: isScheduleStepFilter(stepParam) ? stepParam : "all",
      state: isScheduleEventState(stateParam) ? stateParam : null,
    }),
    [fromParam, toParam, stepParam, stateParam],
  );

  /** Several params in one navigation — two `useUrlParam` setters in a row would race. */
  const update = useCallback(
    (next: Partial<Record<keyof typeof SCHEDULE_PARAMS, string | null>>) => {
      const params = new URLSearchParams(search);
      for (const [key, value] of Object.entries(next)) {
        const param = SCHEDULE_PARAMS[key as keyof typeof SCHEDULE_PARAMS];
        if (value === null || value === undefined) params.delete(param);
        else params.set(param, value);
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [search, pathname, router],
  );

  return {
    filters,
    setRange: (range: ScheduleRange) => update({ from: range.from, to: range.to }),
    setStep: (step: ScheduleStepFilter) => update({ step: step === "all" ? null : step }),
    setState: (state: string | null) => update({ state }),
  };
}

/** Every case's orientations and road tests in the window, soonest first (`hiring_case:read`). */
export function useHiringScheduleQuery({ range, step, state }: HiringScheduleFilters) {
  const scopeKey = useScopeKey();
  const params: HrHiringEventsListCompanyEventsParams = {
    from: range.from,
    to: range.to,
    ...(step !== "all" ? { step_key: step } : {}),
    ...(state ? { state } : {}),
  };
  return useInfiniteListQuery({
    queryKey: hrHiringScheduleKeys.list(scopeKey, params),
    queryFn: (page) => hrHiringEventsListCompanyEvents({ ...params, page, limit: PAGE_SIZE }),
    mapPage: (p): CompanyEventRead[] => p.items ?? [],
    enabled: Boolean(scopeKey),
    placeholderData: keepPreviousData,
  });
}

const SETTLE_MS = 300;

/**
 * `hiring.changed` for an event (entity `interview`, guide 02b) or a bulk change
 * refetches the schedule — a teammate schedules, reschedules or records a result.
 */
export function useHiringScheduleRealtime(): void {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unbind = realtimeEventBus.onHiring("hiring.changed", (_qc, _companyId, signal) => {
      const relevant =
        signal.entity === "interview" ||
        signal.kind.startsWith("hiring_event.") ||
        signal.kind === "hiring.bulk_changed";
      if (!relevant) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient
          .invalidateQueries({ queryKey: hrHiringScheduleKeys.all(scopeKey) })
          .catch(logger.captureException);
      }, SETTLE_MS);
    });
    return () => {
      unbind();
      clearTimeout(timer);
    };
  }, [scopeKey, queryClient]);
}
