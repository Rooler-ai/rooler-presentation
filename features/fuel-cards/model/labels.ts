import { Ban, CircleCheck, PauseCircle, Search, type LucideIcon } from "lucide-react";

import type { FuelCardStatus } from "@/shared/api/generated/models";

export const FUEL_CARD_STATUS_LABELS: Record<FuelCardStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  lost: "Lost",
  cancelled: "Cancelled",
};

export const FUEL_CARD_STATUS_VALUES = Object.keys(FUEL_CARD_STATUS_LABELS) as FuelCardStatus[];

/**
 * Outline-pill accents per card lifecycle status (Figma 1113:72002): the pill
 * itself stays white with a neutral border — only the label colour and the
 * trailing icon change. Fed to the shared `OutlineStatusBadge`.
 */
export const FUEL_CARD_STATUS_ACCENTS: Record<
  FuelCardStatus,
  { textClassName: string; icon: LucideIcon }
> = {
  active: { textClassName: "text-accent-green", icon: CircleCheck },
  suspended: { textClassName: "text-accent-orange", icon: PauseCircle },
  lost: { textClassName: "text-label", icon: Search },
  cancelled: { textClassName: "text-accent-red", icon: Ban },
};
