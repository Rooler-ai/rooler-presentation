"use client";

import { FUEL_CARD_NETWORK_LABELS } from "@/entities/fuel";
import type { FuelCardNetwork } from "@/shared/api/generated/models";

const last4Of = (cardNumber: string, last4: string | null | undefined): string =>
  last4 && last4.trim() ? last4 : cardNumber.slice(-4);

export interface FuelCardChipProps {
  cardNumber: string;
  last4?: string | null;
  network: FuelCardNetwork;
}

/**
 * Card cell (Figma 1083:62726): masked number on top, the issuing network
 * beneath it in the secondary label colour — no network plate.
 */
export function FuelCardChip({ cardNumber, last4, network }: FuelCardChipProps) {
  return (
    <div className="flex min-w-0 flex-col justify-center">
      <span className="truncate text-sm font-medium text-label">
        •••• {last4Of(cardNumber, last4)}
      </span>
      <span className="truncate text-xs text-label-secondary">
        {FUEL_CARD_NETWORK_LABELS[network] ?? network}
      </span>
    </div>
  );
}
