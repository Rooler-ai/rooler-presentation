import { getApiErrorDetail, httpStatusOf } from "@/shared/lib";

/**
 * The screening agencies a consent packet is refused for: before the packet
 * goes out the backend checks the company named both agencies the documents
 * print (the MVR authorization and the background-check disclosure) and
 * answers `409` with `detail.missing_agencies` (`driving_records`,
 * `background`). `null` for any other refusal.
 */
export function missingAgenciesOf(error: unknown): string[] | null {
  if (httpStatusOf(error) !== 409) return null;
  const raw = getApiErrorDetail(error)?.missing_agencies;
  if (!Array.isArray(raw)) return null;
  const roles = raw.filter((role): role is string => typeof role === "string" && role !== "");
  return roles.length > 0 ? roles : null;
}

/**
 * Where the agencies are set: the Screening agencies card on HR settings ›
 * Hiring rules (the section id is owned by hr-hiring-settings, which a feature
 * can't import).
 */
export function agencySettingsPath(): string {
  return "/company-settings/hiring-rules#hiring-screening-agencies";
}
