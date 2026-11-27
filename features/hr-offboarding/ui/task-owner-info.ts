import { Briefcase, ClipboardCheck, HardHat, ShieldCheck, UserCog, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { OffboardingTaskOwner } from "../model/types";

export interface TaskOwnerInfo {
  label: string;
  icon: LucideIcon;
}

/**
 * Duplicated from features/hr-offboarding-templates (FSD: features can't
 * cross-import). The data is tiny and won't drift in practice.
 */
export const TASK_OWNER_INFO: Record<OffboardingTaskOwner, TaskOwnerInfo> = {
  [OffboardingTaskOwner.departing_driver]: { label: "Departing driver", icon: UserRound },
  [OffboardingTaskOwner.manager]: { label: "Manager", icon: UserCog },
  [OffboardingTaskOwner.safety]: { label: "Safety", icon: ShieldCheck },
  [OffboardingTaskOwner.dispatch]: { label: "Dispatch", icon: ClipboardCheck },
  [OffboardingTaskOwner.accounting]: { label: "Accounting", icon: Briefcase },
  [OffboardingTaskOwner.custom]: { label: "Specific person", icon: HardHat },
};
