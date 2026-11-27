/**
 * The `safety.changed` kinds (area `citations`) that move this page (handoff
 * safety 14, "Realtime"): `conviction_notice.requested | signed`,
 * `license_action.reported | reinstated | reheld`, `cdl_disqualification.flagged |
 * decided | reinstated | hold_released | reheld`. Confirm and clear both arrive
 * as `decided`, so the signal never names the outcome — every one just
 * refetches (matched by prefix, so a new kind refetches too).
 */
const LICENSE_HOLD_KIND_PREFIXES = [
  "conviction_notice.",
  "license_action.",
  "cdl_disqualification.",
] as const;

export const isLicenseHoldSignal = (event: { kind?: string | null }): boolean => {
  const kind = event.kind ?? "";
  return LICENSE_HOLD_KIND_PREFIXES.some((prefix) => kind.startsWith(prefix));
};
