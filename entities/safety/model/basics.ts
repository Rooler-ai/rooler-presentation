/**
 * FMCSA SMS BASICs as the Safety API keys them (`basic` on violations,
 * `basics[].key` on the SMS outlook), `none` = a code SMS doesn't score.
 * Order = the SMS outlook's card order (handoff 09).
 */
export const SAFETY_BASICS = ["UD", "CI", "HOS", "VM", "DF", "CS", "HM", "none"] as const;

export type SafetyBasic = (typeof SAFETY_BASICS)[number];

export const isSafetyBasic = (value: unknown): value is SafetyBasic =>
  typeof value === "string" && (SAFETY_BASICS as readonly string[]).includes(value);

export interface SafetyBasicMeta {
  /** The backend's name (`basic_name`, `basics[].name`) — prefer the server's string when it sends one. */
  name: string;
  /** The mockups' short label (chart legends, tight cells). */
  shortName: string;
  /** Solid fill for the BASIC's dot / bar / chart segment. */
  dotClass: string;
  /** Text in the BASIC's colour. */
  textClass: string;
}

/**
 * One fixed colour per BASIC on every Safety board. The violations spec makes CS
 * red and has no CI; the SMS outlook shows both, with CI red and CS neutral — the
 * outlook's mapping wins so the two never share a colour. HM has no mockup colour.
 */
export const SAFETY_BASIC_META: Record<SafetyBasic, SafetyBasicMeta> = {
  UD: {
    name: "Unsafe Driving",
    shortName: "Unsafe Driving",
    dotClass: "bg-accent-blue",
    textClass: "text-accent-blue",
  },
  CI: {
    name: "Crash Indicator",
    shortName: "Crash Indicator",
    dotClass: "bg-accent-red",
    textClass: "text-accent-red",
  },
  HOS: {
    name: "Hours-of-Service Compliance",
    shortName: "HOS Compliance",
    dotClass: "bg-accent-violet",
    textClass: "text-accent-violet",
  },
  VM: {
    name: "Vehicle Maintenance",
    shortName: "Vehicle Maintenance",
    dotClass: "bg-accent-orange",
    textClass: "text-accent-orange",
  },
  DF: {
    name: "Driver Fitness",
    shortName: "Driver Fitness",
    dotClass: "bg-accent-green",
    textClass: "text-accent-green",
  },
  CS: {
    name: "Controlled Substances/Alcohol",
    shortName: "Controlled Substances",
    dotClass: "bg-label-secondary",
    textClass: "text-label-secondary",
  },
  HM: {
    name: "Hazardous Materials Compliance",
    shortName: "Hazmat",
    dotClass: "bg-accent-yellow",
    textClass: "text-accent-yellow",
  },
  none: {
    name: "Not scored by SMS",
    shortName: "Not scored",
    dotClass: "bg-label-tertiary",
    textClass: "text-label-tertiary",
  },
};

/** Meta for a raw `basic` value; an unknown or missing key reads as not scored. */
export const safetyBasicMeta = (basic: string | null | undefined): SafetyBasicMeta =>
  isSafetyBasic(basic) ? SAFETY_BASIC_META[basic] : SAFETY_BASIC_META.none;
