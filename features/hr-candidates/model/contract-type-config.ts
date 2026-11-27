import { ContractType } from "@/shared/api/generated/models";

/** Human labels for the backend `ContractType` enum. */
const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  [ContractType.company_cpm]: "Company — CPM",
  [ContractType.company_percentage]: "Company — Percentage",
  [ContractType.lease_operator]: "Lease Operator",
  [ContractType.lease_owner]: "Lease Owner",
  [ContractType.owner_operator]: "Owner Operator",
};

export const formatContractType = (type: ContractType | null | undefined): string =>
  type ? CONTRACT_TYPE_LABELS[type] : "—";
