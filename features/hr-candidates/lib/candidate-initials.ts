/**
 * Two-letter avatar initials for a candidate. Prefers first/last name, falls
 * back to splitting the full name, and yields "?" when nothing is usable.
 */
export const candidateInitials = (full: string, first: string, last: string): string => {
  const a = first.trim()[0] ?? full.trim()[0] ?? "";
  const b = last.trim()[0] ?? full.trim().split(/\s+/)[1]?.[0] ?? "";
  return `${a}${b}`.toUpperCase() || "?";
};
