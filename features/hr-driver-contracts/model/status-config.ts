import { ContractStatus } from "@/shared/api/generated/models";

export interface StatusBadgeConfig {
  label: string;
  /** Tailwind classes for an outline badge (border + bg + text). */
  className: string;
  /** Hex dot color for the AR-style status select (same palette as the badge). */
  dotColor: string;
}

/**
 * Driver contract status palette — mirrors the AR/AP status configs so the
 * status select reads the same across accounting. The backend accepts any
 * status via PATCH, so every value is offered as a select target.
 */
export const DRIVER_CONTRACT_STATUS_CONFIG: Record<ContractStatus, StatusBadgeConfig> = {
  [ContractStatus.active]: {
    label: "Active",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dotColor: "#059669",
  },
  [ContractStatus.pending]: {
    label: "Pending",
    className: "border-blue-200 bg-blue-50 text-blue-700",
    dotColor: "#2563eb",
  },
  [ContractStatus.inactive]: {
    label: "Inactive",
    className: "border-amber-200 bg-amber-50 text-amber-700",
    dotColor: "#d97706",
  },
  [ContractStatus.terminated]: {
    label: "Terminated",
    className: "border-red-200 bg-red-50 text-red-800",
    dotColor: "#dc2626",
  },
  [ContractStatus.expired]: {
    label: "Expired",
    className: "border-zinc-200 bg-zinc-50 text-zinc-600",
    dotColor: "#71717a",
  },
};

/** Status values in the order shown in the select. */
export const DRIVER_CONTRACT_STATUS_VALUES = [
  ContractStatus.active,
  ContractStatus.pending,
  ContractStatus.inactive,
  ContractStatus.terminated,
  ContractStatus.expired,
] as const;
