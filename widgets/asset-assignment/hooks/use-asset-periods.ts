"use client";

import { useDriverEmploymentsQuery } from "@/features/drivers";
import { useTrailerAssignmentsQuery } from "@/features/trailers";
import { useTruckAssignmentsQuery } from "@/features/trucks";
import { isNotFoundError } from "@/shared/lib/errors";
import type { CompanySummary, DriverEmploymentRead } from "@/shared/api/generated/models";

import type { AssetKind } from "../model/asset-kind";

export interface AssetPeriods {
  /** The open period's company — where the asset is now, when the user can access it. */
  currentCompany: CompanySummary | null;
  /** A driver's open stint (its terms seed the Transfer form). */
  currentEmployment: DriverEmploymentRead | null;
  /** At least one period at an accessible company — the History link has something to show. */
  hasHistory: boolean;
  isLoading: boolean;
  /** Neither visible nor ever at an accessible company. */
  isNotFound: boolean;
}

/**
 * The asset's company periods (filtered by ACCESS, not by the selection), read
 * for one kind — only that kind's query is enabled. Shared by the "moved"
 * state (which company to offer) and the Transfer dialog (the driver's
 * current terms).
 */
export function useAssetPeriods(kind: AssetKind, assetUuid: string, enabled = true): AssetPeriods {
  const truck = useTruckAssignmentsQuery(assetUuid, {}, { enabled: enabled && kind === "truck" });
  const trailer = useTrailerAssignmentsQuery(
    assetUuid,
    {},
    { enabled: enabled && kind === "trailer" },
  );
  const driver = useDriverEmploymentsQuery(
    assetUuid,
    {},
    { enabled: enabled && kind === "driver" },
  );
  const query = kind === "truck" ? truck : kind === "trailer" ? trailer : driver;

  return {
    currentCompany: query.current?.company ?? null,
    currentEmployment: kind === "driver" ? driver.current : null,
    hasHistory: query.rows.length > 0,
    isLoading: query.isLoading,
    isNotFound: isNotFoundError(query.error),
  };
}
