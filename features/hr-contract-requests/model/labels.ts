import {
  ContractRequestReadContractKind,
  ContractRequestReadKind,
  ContractRequestReadStatus,
  OwnerTermsDriverPayBase,
} from "@/shared/api/generated/models";

export const CONTRACT_REQUEST_KIND_LABELS: Record<ContractRequestReadKind, string> = {
  [ContractRequestReadKind.extension]: "Extension",
  [ContractRequestReadKind.termination]: "Termination",
  [ContractRequestReadKind.new_terms]: "New terms",
};

export const CONTRACT_KIND_LABELS: Record<ContractRequestReadContractKind, string> = {
  [ContractRequestReadContractKind.driver]: "Driver",
  [ContractRequestReadContractKind.owner]: "Owner",
};

/** The status Select's options, in the order a reviewer works through them. */
export const CONTRACT_REQUEST_STATUS_VALUES = [
  ContractRequestReadStatus.pending,
  ContractRequestReadStatus.approved,
  ContractRequestReadStatus.declined,
  ContractRequestReadStatus.withdrawn,
] as const;

/** Label + token text colour for the outline status pill. */
export const CONTRACT_REQUEST_STATUS_CONFIG: Record<
  ContractRequestReadStatus,
  { label: string; textClassName: string }
> = {
  [ContractRequestReadStatus.pending]: { label: "Pending", textClassName: "text-accent-orange" },
  [ContractRequestReadStatus.approved]: { label: "Approved", textClassName: "text-accent-green" },
  [ContractRequestReadStatus.declined]: { label: "Declined", textClassName: "text-accent-red" },
  [ContractRequestReadStatus.withdrawn]: {
    label: "Withdrawn",
    textClassName: "text-label-tertiary",
  },
};

/**
 * What an owner's PERCENTAGE driver is paid on. The owner-contracts slice has
 * the same map, but a feature can't import another feature.
 */
export const OWNER_PAY_BASE_LABELS: Record<NonNullable<OwnerTermsDriverPayBase>, string> = {
  [OwnerTermsDriverPayBase.load_gross]: "Load gross",
  [OwnerTermsDriverPayBase.owner_share]: "Owner's share",
};
