import { capitalize } from "@/shared/lib/format";

/** Display formatting for the vehicle detail pages' telemetry and figures. */

const numberFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 524320 → "524,320". */
export const fmtInt = (value: number): string => numberFmt.format(value);

/** Minutes → "37m" / "1h 5m" (telematics `motion_duration` unit). */
export const fmtMinutes = (minutes: number): string => {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
};

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

/** Heading degrees → cardinal direction ("128" → "SE"). */
export const compassDirection = (degrees: number): string =>
  COMPASS[((Math.round(degrees / 45) % 8) + 8) % 8]!;

export const titleCaseWord = (value: string): string => capitalize(value);
