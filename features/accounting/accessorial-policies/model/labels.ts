import { DriverCut } from "@/shared/api/generated/models";
import type { AccessorialPolicyRead } from "@/shared/api/generated/models";

export const DRIVER_CUT_LABELS: Record<AccessorialPolicyRead["driver_cut"], string> = {
  [DriverCut.full_amount]: "Full amount",
  [DriverCut.contract_percentage]: "Contract percentage",
  [DriverCut.fixed_amount]: "Fixed amount",
  [DriverCut.none]: "None — company keeps it",
};
