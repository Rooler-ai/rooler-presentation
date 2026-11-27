/**
 * Display formatters of the P&L section. BAC-331: null is "no data" and
 * renders as "—" — never coerced to 0.
 */

const intFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 12345 → "12,345"; null → "—". */
export const formatInt = (value: number | null): string =>
  value === null ? "—" : intFormatter.format(value);

/** 12.34 → "12.3%"; null → "—". */
export const formatPct = (value: number | null): string =>
  value === null ? "—" : `${value.toFixed(1)}%`;

/** CENTS per mile (fuel/maintenance cpm splits): 12.34 → "12.3¢/mi"; null → "—". */
export const formatCentsPerMile = (value: number | null): string =>
  value === null ? "—" : `${value.toFixed(1)}¢/mi`;
