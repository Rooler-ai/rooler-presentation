/**
 * Canonical status config for live-board (aligned with status-select in columns).
 *
 * Single source of truth for status color + human label — consumed by the
 * stats panel and anywhere else that needs to render a status badge/dot.
 */

export interface StatusConfigEntry {
  value: string;
  label: string;
  color: string;
}

export const STATUS_CONFIG: readonly StatusConfigEntry[] = [
  { value: "READY", label: "Ready", color: "#10b981" },
  { value: "RE_UPDATE", label: "Re Update", color: "#f59e0b" },
  { value: "HOLD_FOR_LOAD", label: "Hold For Load", color: "#6b7280" },
  { value: "REST", label: "Rest", color: "#ef4444" },
  { value: "HOME", label: "Home", color: "#ec4899" },
  { value: "VACATION", label: "Vacation", color: "#8b5cf6" },
  { value: "SHOP", label: "Shop", color: "#f59e0b" },
  { value: "DISPATCHED", label: "Dispatched", color: "#10b981" },
  { value: "ENROUTE", label: "Enroute", color: "#8b5cf6" },
  { value: "COVERED", label: "Covered", color: "#3b82f6" },
  { value: "RESERVED", label: "Reserved", color: "#06b6d4" },
] as const;

export const getStatusInfo = (status: string) => {
  const upper = status.toUpperCase();
  const hit = STATUS_CONFIG.find((s) => s.value === upper);
  if (hit) return { color: hit.color, label: hit.label };
  return {
    color: "#6b7280",
    label: status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " "),
  };
};
