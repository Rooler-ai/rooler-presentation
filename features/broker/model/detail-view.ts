export const BROKER_DETAIL_STATUS_OPTIONS = [
  { value: "active", label: "Active", color: "text-emerald-600" },
  { value: "inactive", label: "Inactive", color: "text-gray-500" },
  { value: "pending", label: "Pending", color: "text-amber-500" },
  { value: "suspended", label: "Suspended", color: "text-orange-500" },
  { value: "blacklisted", label: "Blacklisted", color: "text-red-500" },
] as const;
