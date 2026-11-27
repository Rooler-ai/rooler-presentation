export interface StatusEntry {
  label: string;
  color: string;
  apiValue: string;
  /** Tailwind text-* for StatusSelector (currentColor SVG dot). */
  selectorDotClassName: string;
}

export const TRAILER_STATUS_CONFIG: StatusEntry[] = [
  {
    label: "Available",
    color: "#10b981",
    apiValue: "available",
    selectorDotClassName: "text-emerald-600",
  },
  {
    label: "In Use",
    color: "#3b82f6",
    apiValue: "in_use",
    selectorDotClassName: "text-blue-600",
  },
  {
    label: "Maintenance",
    color: "#f59e0b",
    apiValue: "maintenance",
    selectorDotClassName: "text-amber-500",
  },
  {
    label: "Out Of Service",
    color: "#ef4444",
    apiValue: "out_of_service",
    selectorDotClassName: "text-red-500",
  },
  {
    label: "Unavailable",
    color: "#6b7280",
    apiValue: "unavailable",
    selectorDotClassName: "text-gray-500",
  },
];

export function getTrailerStatusColor(label: string): string {
  const entry = TRAILER_STATUS_CONFIG.find(
    (s) => s.label.toLowerCase() === label.toLowerCase()
  );
  return entry?.color ?? "#6b7280";
}

export function labelToApiStatus(label: string): string {
  return label.toLowerCase().replace(/ /g, "_");
}
