import { ContractStatus, DriverPayBase } from "@/shared/api/generated/models";

/** Same status vocabulary as driver contracts — the two tabs must read alike. */
export const OWNER_CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  [ContractStatus.active]: "Active",
  [ContractStatus.pending]: "Pending",
  [ContractStatus.inactive]: "Inactive",
  [ContractStatus.terminated]: "Terminated",
  [ContractStatus.expired]: "Expired",
};

export const OWNER_CONTRACT_STATUS_ACCENTS: Record<ContractStatus, string> = {
  [ContractStatus.active]: "border-emerald-200 bg-emerald-50 text-emerald-700",
  [ContractStatus.pending]: "border-blue-200 bg-blue-50 text-blue-700",
  [ContractStatus.inactive]: "border-amber-200 bg-amber-50 text-amber-700",
  [ContractStatus.terminated]: "border-red-200 bg-red-50 text-red-800",
  [ContractStatus.expired]: "border-zinc-200 bg-zinc-50 text-zinc-600",
};

/** What a PERCENTAGE driver's cut is calculated on (CPM drivers unaffected). */
export const PAY_BASE_LABELS: Record<DriverPayBase, string> = {
  [DriverPayBase.load_gross]: "Load gross",
  [DriverPayBase.owner_share]: "Owner's share",
};
