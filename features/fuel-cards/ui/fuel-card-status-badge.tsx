"use client";

import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";
import type { FuelCardStatus } from "@/shared/api/generated/models";

import { FUEL_CARD_STATUS_ACCENTS, FUEL_CARD_STATUS_LABELS } from "../model/labels";

export function FuelCardStatusBadge({ status }: { status: FuelCardStatus }) {
  const accent = FUEL_CARD_STATUS_ACCENTS[status];
  const Icon = accent?.icon;
  return (
    <OutlineStatusBadge
      label={FUEL_CARD_STATUS_LABELS[status] ?? status}
      className={accent?.textClassName}
      icon={Icon}
    />
  );
}
