import { Briefcase, ClipboardCheck, HardHat, ShieldCheck, UserCog, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { OffboardingTaskOwner } from "./types";

export const TASK_KIND_VALUES = ["general", "yard_visit", "final_money", "escrow_return"] as const;
export type TaskKind = (typeof TASK_KIND_VALUES)[number];

export const TASK_KIND_INFO: Record<TaskKind, { label: string; helper: string }> = {
  general: { label: "General", helper: "Done when someone marks it done." },
  yard_visit: {
    label: "Yard visit",
    helper: "Scheduling it books a yard visit; it completes when the driver is checked in there.",
  },
  final_money: {
    label: "Final money",
    helper:
      "Filled with what the driver owes when the contract ends. Skipped when nothing is owed.",
  },
  escrow_return: {
    label: "Escrow return",
    helper:
      "Filled with the escrow to return when the contract ends. Skipped when nothing is held.",
  },
};

/** A read's free-form `kind` as one the editor knows; anything else counts as general. */
export const toTaskKind = (kind: string | null | undefined): TaskKind =>
  (TASK_KIND_VALUES as readonly (string | null | undefined)[]).includes(kind)
    ? (kind as TaskKind)
    : "general";

export interface TaskOwnerInfo {
  label: string;
  helper: string;
  icon: LucideIcon;
}

export const TASK_OWNER_INFO: Record<OffboardingTaskOwner, TaskOwnerInfo> = {
  [OffboardingTaskOwner.departing_driver]: {
    label: "Departing driver",
    helper: "Self-service for the driver on the way out",
    icon: UserRound,
  },
  [OffboardingTaskOwner.manager]: {
    label: "Manager",
    helper: "Whoever started the offboarding",
    icon: UserCog,
  },
  [OffboardingTaskOwner.safety]: {
    label: "Safety",
    helper: "Anyone with the Safety role",
    icon: ShieldCheck,
  },
  [OffboardingTaskOwner.dispatch]: {
    label: "Dispatch",
    helper: "Anyone with the Dispatch role",
    icon: ClipboardCheck,
  },
  [OffboardingTaskOwner.accounting]: {
    label: "Accounting",
    helper: "Anyone with the Accounting role",
    icon: Briefcase,
  },
  [OffboardingTaskOwner.custom]: {
    label: "Specific person",
    helper: "Pick a default assignee",
    icon: HardHat,
  },
};

export const TASK_OWNER_OPTIONS = Object.entries(TASK_OWNER_INFO).map(([value, info]) => ({
  value: value as OffboardingTaskOwner,
  label: info.label,
  helper: info.helper,
}));
