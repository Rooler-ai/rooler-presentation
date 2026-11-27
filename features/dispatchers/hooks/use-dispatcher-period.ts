"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { parseMonthParam, periodFromMonth, type DispatcherPeriod } from "../model/period";

export const DISPATCHER_PERIOD_PARAM = "period";

/**
 * The month the dispatcher detail page reports, kept in `?period=YYYY-MM`.
 * URL-held, not component state: the header picker and the page's sections
 * each read it on their own, and the address stays shareable.
 */
export function useDispatcherPeriod(): {
  period: DispatcherPeriod;
  setMonth: (month: string) => void;
} {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const month = parseMonthParam(searchParams.get(DISPATCHER_PERIOD_PARAM));
  const period = useMemo(() => periodFromMonth(month), [month]);

  const setMonth = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(DISPATCHER_PERIOD_PARAM, next);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return { period, setMonth };
}
