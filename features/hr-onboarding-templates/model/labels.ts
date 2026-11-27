import { Briefcase, ClipboardCheck, HardHat, ShieldCheck, UserCog, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { ContractType, OnboardingTaskOwner } from "./types";

export interface TaskOwnerInfo {
  label: string;
  helper: string;
  icon: LucideIcon;
}

export const TASK_OWNER_INFO: Record<OnboardingTaskOwner, TaskOwnerInfo> = {
  [OnboardingTaskOwner.new_hire]: {
    label: "New hire",
    helper: "Self-service for the candidate / driver",
    icon: UserRound,
  },
  [OnboardingTaskOwner.hiring_manager]: {
    label: "Hiring manager",
    helper: "Process creator",
    icon: UserCog,
  },
  [OnboardingTaskOwner.safety]: {
    label: "Safety",
    helper: "Anyone with the Safety role",
    icon: ShieldCheck,
  },
  [OnboardingTaskOwner.dispatch]: {
    label: "Dispatch",
    helper: "Anyone with the Dispatch role",
    icon: ClipboardCheck,
  },
  [OnboardingTaskOwner.accounting]: {
    label: "Accounting",
    helper: "Anyone with the Accounting role",
    icon: Briefcase,
  },
  [OnboardingTaskOwner.custom]: {
    label: "Specific person",
    helper: "Pick a default assignee",
    icon: HardHat,
  },
};

export const TASK_OWNER_OPTIONS = Object.entries(TASK_OWNER_INFO).map(([value, info]) => ({
  value: value as OnboardingTaskOwner,
  label: info.label,
  helper: info.helper,
}));

export const CONTRACT_TYPE_LABEL: Record<ContractType, string> = {
  [ContractType.company_cpm]: "Company — CPM",
  [ContractType.company_percentage]: "Company — Percentage",
  [ContractType.lease_operator]: "Lease operator",
  [ContractType.lease_owner]: "Lease owner",
  [ContractType.owner_operator]: "Owner operator",
};

export const CONTRACT_TYPE_OPTIONS = Object.entries(CONTRACT_TYPE_LABEL).map(([value, label]) => ({
  value: value as ContractType,
  label,
}));
