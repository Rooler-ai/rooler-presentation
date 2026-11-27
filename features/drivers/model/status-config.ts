export interface DriverStatusEntry {
  value: string;
  label: string;
  color: string;
}

export const DRIVER_STATUS_CONFIG: readonly DriverStatusEntry[] = [
  { value: "ready", label: "Ready", color: "#10b981" },
  { value: "re_update", label: "Re-Update", color: "#3b82f6" },
  { value: "covered", label: "Covered", color: "#8b5cf6" },
  { value: "rest", label: "Rest", color: "#f59e0b" },
  { value: "home", label: "Home", color: "#ec4899" },
  { value: "vacation", label: "Vacation", color: "#06b6d4" },
  { value: "shop", label: "Shop", color: "#ef4444" },
  { value: "hold_for_load", label: "Hold for Load", color: "#6b7280" },
] as const;

export const EMPLOYMENT_STATUS_OPTIONS = [
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
  { value: "Pending", label: "Pending" },
] as const;

/** Badge look per employment status (keyed by lowercase value) — same outline
 *  style + dot colors as AP status badges: green / gray / orange. */
export const EMPLOYMENT_STATUS_BADGE: Record<
  string,
  { label: string; className: string; dotColor: string }
> = {
  active: {
    label: "Active",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dotColor: "#059669",
  },
  inactive: {
    label: "Inactive",
    className: "border-slate-200 bg-slate-50 text-slate-600",
    dotColor: "#64748b",
  },
  pending: {
    label: "Pending",
    className: "border-amber-200 bg-amber-50 text-amber-700",
    dotColor: "#d97706",
  },
};

export function getDriverStatusInfo(status: string): { color: string; label: string } {
  const hit = DRIVER_STATUS_CONFIG.find((s) => s.value === status.toLowerCase());
  if (hit) return { color: hit.color, label: hit.label };
  return {
    color: "#6b7280",
    label: status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " "),
  };
}
