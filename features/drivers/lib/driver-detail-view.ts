import type { Option } from "@/shared/ui/components/multiselect";

export const DRIVER_STATUS_OPTIONS = [
  { value: "ready", label: "Ready", color: "text-emerald-600" },
  { value: "re_update", label: "Re-Update", color: "text-blue-500" },
  { value: "covered", label: "Covered", color: "text-violet-500" },
  { value: "rest", label: "Rest", color: "text-amber-500" },
  { value: "home", label: "Home", color: "text-pink-500" },
  { value: "vacation", label: "Vacation", color: "text-cyan-500" },
  { value: "shop", label: "Shop", color: "text-red-500" },
  { value: "hold_for_load", label: "Hold for Load", color: "text-gray-500" },
] as const;

export const EMPLOYMENT_STATUS_OPTIONS = [
  { value: "active", label: "Active", color: "text-emerald-600" },
  { value: "inactive", label: "Inactive", color: "text-gray-500" },
  { value: "pending", label: "Pending", color: "text-amber-500" },
] as const;

export const CONTRACT_TYPE_OPTIONS = [
  { value: "company_cpm", label: "Company CPM", color: "text-blue-600" },
  { value: "company_percentage", label: "Company Percentage", color: "text-indigo-600" },
  { value: "lease_operator", label: "Lease Operator", color: "text-purple-600" },
  { value: "lease_owner", label: "Lease Owner", color: "text-violet-600" },
  { value: "owner_operator", label: "Owner Operator", color: "text-emerald-600" },
] as const;

export const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

export const MARITAL_STATUS_OPTIONS = [
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "divorced", label: "Divorced" },
  { value: "widowed", label: "Widowed" },
  { value: "separated", label: "Separated" },
  { value: "domestic_partnership", label: "Domestic Partnership" },
  { value: "common_law", label: "Common Law" },
] as const;

/**
 * Where the driver's live position comes from. `auto` takes the freshest of the
 * ELD feed and the driver app; `telematics` / `phone` pin one with NO fallback,
 * and `off` drops the driver off the live map entirely — which is why the board
 * shows it rather than treating it as an invisible setting.
 */
export const TRACKING_SOURCE_OPTIONS = [
  { value: "auto", label: "Auto" },
  { value: "telematics", label: "Telematics" },
  { value: "phone", label: "Phone" },
  { value: "off", label: "Off" },
] as const;

export const YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

export const TRUE_FALSE_OPTIONS = [
  { value: "true", label: "True" },
  { value: "false", label: "False" },
] as const;

export function asOption(value: string, label: string): Option {
  return { value, label };
}

export { getApiErrorMessage } from "@/shared/lib";
