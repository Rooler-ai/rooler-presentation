/**
 * Backend sends experience as a decimal string (e.g. "5.0"). Show whole numbers
 * without the trailing ".0" ("5"), keep real fractions ("5.5"), and pass through
 * any non-numeric value unchanged.
 */
export const formatExperienceYears = (value: string | number | null | undefined): string | null => {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  // String(Number("5.0")) === "5", String(Number("5.50")) === "5.5".
  return String(n);
};
