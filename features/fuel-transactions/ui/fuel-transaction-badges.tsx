"use client";

import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";
import type { FuelTransactionRead } from "@/shared/api/generated/models";

import {
  FUEL_ATTRIBUTION_ACCENTS,
  FUEL_ATTRIBUTION_LABELS,
  FUEL_CHARGEBACK_ACCENTS,
  FUEL_CHARGEBACK_LABELS,
  fuelAttributionState,
  fuelChargebackState,
} from "../model/labels";

/**
 * Whether the purchase is pinned to a driver — the gate on charging it. A
 * purchase with no company reads "Unassigned" first: it has to be filed to a
 * company before a driver can be resolved.
 */
export function FuelAttributionBadge({ txn }: { txn: FuelTransactionRead }) {
  const key = fuelAttributionState(txn);
  return (
    <Badge variant="outline" className={cn(FUEL_ATTRIBUTION_ACCENTS[key])}>
      {FUEL_ATTRIBUTION_LABELS[key]}
    </Badge>
  );
}

export function FuelChargebackBadge({ txn }: { txn: FuelTransactionRead }) {
  const state = fuelChargebackState(txn);
  return (
    <Badge variant="outline" className={cn(FUEL_CHARGEBACK_ACCENTS[state])}>
      {FUEL_CHARGEBACK_LABELS[state]}
    </Badge>
  );
}
