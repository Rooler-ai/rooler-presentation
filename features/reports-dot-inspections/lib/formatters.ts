/** `"Dallas, TX"`, degrading to the free-text `location` field, then "—". */
export const formatLocation = (
  city: string | null | undefined,
  state: string | null | undefined,
  location?: string | null,
): string => {
  const cityState = [city, state].filter(Boolean).join(", ");
  return cityState || location || "—";
};

export { formatDate, formatMoney } from "@/shared/lib/format";
