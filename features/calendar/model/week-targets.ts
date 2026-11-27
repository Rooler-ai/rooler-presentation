"use client";

import { useMemo } from "react";

import { useGrossBoardStore, type GrossBoardSettingsValues } from "@/entities/gross-board";
import { useTargetCompanyUuid } from "@/shared/tenancy";

/** What a driver's week is measured against: the weekly gross target and the target rate per mile. */
export interface WeekTargets {
  grossTarget: number;
  rpmTarget: number;
}

/** The board's figures while a company has never saved its gross-board settings. */
export const DEFAULT_WEEK_TARGETS: WeekTargets = { grossTarget: 10000, rpmTarget: 2 };

/** Why Reach / Balance show no figure — the title of the "—" cells. */
export const NO_TARGETS_HINT =
  "Targets are kept per company — select one company to see Reach and Balance.";

/**
 * The targets of the week views, or `null` when there are none to measure
 * against: the targets are kept PER COMPANY, so under several selected
 * companies with none chosen (`useTargetCompanyUuid()` → null) no company's
 * figure applies and the Reach / Balance cells say so instead of measuring
 * every driver against one company's — or a made-up — target. Under one
 * company, its saved settings, else the defaults. Pure core, for tests.
 */
export const weekTargets = (
  settings: GrossBoardSettingsValues | null | undefined,
  targetCompanyUuid: string | null,
): WeekTargets | null => {
  if (targetCompanyUuid === null) return null;
  return {
    grossTarget: settings?.gross_target ?? DEFAULT_WEEK_TARGETS.grossTarget,
    rpmTarget: settings?.rpm_target ?? DEFAULT_WEEK_TARGETS.rpmTarget,
  };
};

/** `weekTargets` of the loaded gross-board settings and the page's target company. */
export function useWeekTargets(): WeekTargets | null {
  const settings = useGrossBoardStore((s) => s.settings?.settings);
  const targetCompanyUuid = useTargetCompanyUuid();
  return useMemo(() => weekTargets(settings, targetCompanyUuid), [settings, targetCompanyUuid]);
}
