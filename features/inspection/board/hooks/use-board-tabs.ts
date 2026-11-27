import { useMemo } from "react";

import type { SectionRouteTabCountTone } from "@/shared/ui/section-route-tabs";

import {
  defaultInspectionsTab,
  resolveInspectionsTab,
  type InspectionsBoardTab,
} from "../lib/board-tabs";
import { useInspectionsAttentionTotal, useInspectionsBoardSummary } from "./use-board-queries";

export interface InspectionsBoardTabItem {
  value: InspectionsBoardTab;
  label: string;
  count?: number;
  countTone?: SectionRouteTabCountTone;
}

/**
 * The page's two tabs with their counts — "Needs attention" (open cards, red
 * while any) and "Inspections" (the summary's total) — and the active one:
 * `?tab=` when valid, else Needs attention when it holds cards. `activeTab`
 * is `null` until the queue has loaded on a bare URL.
 */
export function useInspectionsBoardTabs(tabParam: string | null) {
  const attention = useInspectionsAttentionTotal();
  const summary = useInspectionsBoardSummary();
  const attentionCount = attention.data;
  const total = summary.data?.total;

  const tabs = useMemo<InspectionsBoardTabItem[]>(
    () => [
      {
        value: "attention",
        label: "Needs attention",
        count: attentionCount,
        countTone: attentionCount ? "red" : undefined,
      },
      { value: "inspections", label: "Inspections", count: total },
    ],
    [attentionCount, total],
  );

  const fallback = defaultInspectionsTab({
    attentionCount,
    settled: attention.isError || attention.fetchStatus === "idle",
  });

  return { tabs, activeTab: resolveInspectionsTab(tabParam, fallback) };
}
