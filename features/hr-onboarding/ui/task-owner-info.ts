import { Briefcase, ClipboardCheck, HardHat, ShieldCheck, UserCog, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { OnboardingTaskOwner } from "../model/types";

export interface TaskOwnerInfo {
  label: string;
  icon: LucideIcon;
}

/**
 * Duplicated from features/hr-onboarding-templates (FSD: features can't
 * cross-import). The data is tiny and won't drift in practice.
 */
export const TASK_OWNER_INFO: Record<OnboardingTaskOwner, TaskOwnerInfo> = {
  [OnboardingTaskOwner.new_hire]: { label: "New hire", icon: UserRound },
  [OnboardingTaskOwner.hiring_manager]: { label: "Hiring manager", icon: UserCog },
  [OnboardingTaskOwner.safety]: { label: "Safety", icon: ShieldCheck },
  [OnboardingTaskOwner.dispatch]: { label: "Dispatch", icon: ClipboardCheck },
  [OnboardingTaskOwner.accounting]: { label: "Accounting", icon: Briefcase },
  [OnboardingTaskOwner.custom]: { label: "Specific person", icon: HardHat },
};
