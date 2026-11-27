"use client";

import { useEffect } from "react";

import { useBreadcrumbLabelsStore } from "@/shared/stores/breadcrumb-labels.store";

/**
 * Register a human-readable breadcrumb label for a dynamic path segment
 * (e.g. a uuid → "PR-000007") for as long as the component is mounted. Pass a
 * falsy `label` (still loading / unknown) to register nothing.
 */
export function useBreadcrumbLabel(
  segment: string | null | undefined,
  label: string | null | undefined,
) {
  const setLabel = useBreadcrumbLabelsStore((s) => s.setLabel);
  const clearLabel = useBreadcrumbLabelsStore((s) => s.clearLabel);

  useEffect(() => {
    if (!segment || !label) return;
    setLabel(segment, label);
    return () => clearLabel(segment);
  }, [segment, label, setLabel, clearLabel]);
}
