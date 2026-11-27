import { formatDateTime } from "@/shared/lib/format";

/**
 * A tender's `respond_by` can be legitimately null — a partner who never sent
 * a deadline gets a tender that stays open indefinitely. Render that honestly
 * rather than a zeroed countdown.
 */
export const formatRespondBy = (value: string | null | undefined): string =>
  value ? formatDateTime(value) : "No deadline given";

export const formatEdiTimestamp = (value: string | null | undefined): string =>
  value ? formatDateTime(value) : "—";
