export interface BrokerStatusConfig {
  /** Dot colour for `StatusBadge` — hex, matching the live board's palette. */
  color: string;
  label: string;
  /** Text colour of the `OutlineStatusBadge` pill (broker detail rail). */
  textClassName: string;
}

export const BROKER_STATUS_CONFIG: Record<string, BrokerStatusConfig> = {
  active: { color: "#10b981", label: "Active", textClassName: "text-accent-green" },
  inactive: { color: "#6b7280", label: "Inactive", textClassName: "text-label-secondary" },
  pending: { color: "#f59e0b", label: "Pending", textClassName: "text-accent-orange" },
  suspended: { color: "#ef4444", label: "Suspended", textClassName: "text-accent-red" },
  blacklisted: { color: "#991b1b", label: "Blacklisted", textClassName: "text-accent-red" },
};

export function getBrokerStatusColor(status: string): string {
  return BROKER_STATUS_CONFIG[status.toLowerCase()]?.color ?? "#6b7280";
}

export const BROKER_STATUS_OPTIONS = [
  "Active",
  "Inactive",
  "Pending",
  "Suspended",
  "Blacklisted",
] as const;
