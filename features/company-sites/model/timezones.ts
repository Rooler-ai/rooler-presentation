import { SITE_COMPANY_TIMEZONE } from "@/shared/schemas";

/**
 * US time zones a site can sit in (IANA names — the backend 422s anything
 * `zoneinfo` doesn't know). Grouped by the zone people say out loud, with the
 * place that tells the variants apart.
 */
export const US_SITE_TIMEZONES: ReadonlyArray<{ value: string; label: string }> = [
  { value: "America/New_York", label: "Eastern — New York" },
  { value: "America/Detroit", label: "Eastern — Detroit" },
  { value: "America/Indiana/Indianapolis", label: "Eastern — Indianapolis" },
  { value: "America/Kentucky/Louisville", label: "Eastern — Louisville" },
  { value: "America/Chicago", label: "Central — Chicago" },
  { value: "America/Indiana/Knox", label: "Central — Knox, Indiana" },
  { value: "America/Menominee", label: "Central — Menominee" },
  { value: "America/North_Dakota/Center", label: "Central — North Dakota" },
  { value: "America/Denver", label: "Mountain — Denver" },
  { value: "America/Boise", label: "Mountain — Boise" },
  { value: "America/Phoenix", label: "Mountain, no daylight saving — Phoenix" },
  { value: "America/Los_Angeles", label: "Pacific — Los Angeles" },
  { value: "America/Anchorage", label: "Alaska — Anchorage" },
  { value: "America/Adak", label: "Hawaii-Aleutian — Adak" },
  { value: "Pacific/Honolulu", label: "Hawaii — Honolulu" },
  { value: "America/Puerto_Rico", label: "Atlantic — Puerto Rico" },
];

export const COMPANY_TIMEZONE_LABEL = "Company's time zone";

/**
 * The select's options: "Company's time zone" first, then the US zones, plus
 * the site's own zone when it is something else (a value saved before, so the
 * select never shows blank and an untouched edit doesn't change it).
 */
export const siteTimezoneOptions = (
  current?: string | null,
): Array<{ value: string; label: string }> => {
  const options = [
    { value: SITE_COMPANY_TIMEZONE, label: COMPANY_TIMEZONE_LABEL },
    ...US_SITE_TIMEZONES,
  ];
  if (current && !options.some((option) => option.value === current)) {
    options.splice(1, 0, { value: current, label: current });
  }
  return options;
};

/** A site's zone for a table cell: its label, the raw name when unknown, else the company's. */
export const siteTimezoneLabel = (timezone?: string | null): string => {
  if (!timezone) return COMPANY_TIMEZONE_LABEL;
  return US_SITE_TIMEZONES.find((zone) => zone.value === timezone)?.label ?? timezone;
};
