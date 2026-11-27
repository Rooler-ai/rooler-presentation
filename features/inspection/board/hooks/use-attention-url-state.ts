"use client";

import { useCallback } from "react";

import { useUrlParam } from "@/shared/hooks";

import {
  ATTENTION_KIND_PARAM,
  ATTENTION_OVERDUE_PARAM,
  kindFilterFromParam,
  overdueFromParam,
  type AttentionKindFilter,
} from "../lib/attention-params";

/**
 * The "Needs attention" toolbar's state in the URL — `?kind=` (the pressed
 * chip; "Needs a person" is `driver_unknown`, where the old matches page
 * redirects) and `?overdue=1` — replaced in place, so Back leaves the page.
 * The panel's rules live in `?attention_filters=` via `useUrlFilterRules`;
 * the search box is local, as on the Inspections tab.
 */
export function useAttentionUrlState() {
  const [kindParam, setKindParam] = useUrlParam(ATTENTION_KIND_PARAM, { method: "replace" });
  const [overdueParam, setOverdueParam] = useUrlParam(ATTENTION_OVERDUE_PARAM, {
    method: "replace",
  });

  const setKind = useCallback(
    (next: AttentionKindFilter) => setKindParam(next === "all" ? null : next),
    [setKindParam],
  );
  const setOverdue = useCallback(
    (on: boolean) => setOverdueParam(on ? "1" : null),
    [setOverdueParam],
  );

  return {
    kind: kindFilterFromParam(kindParam),
    setKind,
    overdue: overdueFromParam(overdueParam),
    setOverdue,
  };
}
