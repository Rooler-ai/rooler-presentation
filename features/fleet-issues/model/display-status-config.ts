import { DisplayStatusEnum, type DisplayStatus } from "./types";

export interface DisplayStatusEntry {
  value: DisplayStatus;
  label: string;
  /** Hex dot color (shared status palette). */
  color: string;
}

/** Due-state chip — Upcoming / Due Soon / Expiry (API `display_status`). */
export const DISPLAY_STATUS_CONFIG: readonly DisplayStatusEntry[] = [
  { value: DisplayStatusEnum.upcoming, label: "Upcoming", color: "#2563eb" },
  { value: DisplayStatusEnum.due_soon, label: "Due Soon", color: "#d97706" },
  { value: DisplayStatusEnum.expiry, label: "Expiry", color: "#dc2626" },
] as const;

export const getDisplayStatusInfo = (
  value: DisplayStatus | null | undefined,
): DisplayStatusEntry | null =>
  value ? (DISPLAY_STATUS_CONFIG.find((s) => s.value === value) ?? null) : null;
