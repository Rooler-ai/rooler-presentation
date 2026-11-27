import { Ban, CircleCheck, PauseCircle, Search, type LucideIcon } from "lucide-react";

import type { TollDeviceStatus, TollProvider } from "@/shared/api/generated/models";

export const TOLL_DEVICE_PROVIDER_LABELS: Record<TollProvider, string> = {
  bestpass: "Bestpass",
  prepass: "PrePass",
};

export const TOLL_DEVICE_STATUS_LABELS: Record<TollDeviceStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  lost: "Lost",
  cancelled: "Cancelled",
};

export const TOLL_DEVICE_STATUS_VALUES = Object.keys(
  TOLL_DEVICE_STATUS_LABELS,
) as TollDeviceStatus[];

/**
 * Outline-pill accents per transponder lifecycle status — same four states as
 * fuel cards, same language (`FUEL_CARD_STATUS_ACCENTS`): the pill stays
 * white with a neutral border, only the label colour and trailing icon
 * change. Fed to the shared `OutlineStatusBadge`.
 */
export const TOLL_DEVICE_STATUS_ACCENTS: Record<
  TollDeviceStatus,
  { textClassName: string; icon: LucideIcon }
> = {
  active: { textClassName: "text-accent-green", icon: CircleCheck },
  suspended: { textClassName: "text-accent-orange", icon: PauseCircle },
  lost: { textClassName: "text-label", icon: Search },
  cancelled: { textClassName: "text-accent-red", icon: Ban },
};
